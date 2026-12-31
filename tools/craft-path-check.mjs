// «Общество отвечает на ваше дело» and the peaceful aims (docs/HERO.md, Фаза Б; src/engine/58-scenes-craft.js, 58-aim-craft.js):
// node tools/craft-path-check.mjs [жизней=4] [лет=3]
// 1. every scene has an honest reason, and without it does not come: smoke only where it reaches another family's living house
//    (22 steps, and up to 36 the more is smoked); the buyer only with real goods, from a living village that lacks them; the chief only after a real income and
//    never to a chief; a debt only of one with an empty larder; no raw stuff only when it lies within reach;
// 2. each answer moves what it says and nothing comes from nowhere: grain, food, logs, cloth, wool and goats are counted
//    over all people, stores and forests before and after; the loan is a word in the register; the levy, the pupil and the
//    wool given early are settled month by month;
// 3. lives with a shop keep the one budget: three stops a month, nine a year (trouble apart), and the facts hold there too;
// 4. the aims «Своё дело» and «Поднять деревню» say where he is and what is in the way, and «Место вождя» stays last;
// 5. at the fire they recall whom the shop fed and clothed, and the heir gets the neighbours' feeling, not only the walls;
// 6. all of it goes through a save, and a world without a hero has none of it;
// 7. «дело живёт» (58-scenes-craft-life): the order and its day, the helper, the pupil, the tavern's songs, the counted
//    income, the shop in a village he has left; and nobody comes twice with the same: the talk of the share, the loans, the
//    raw stuff go on from where they ended, and what is agreed for years is not asked about for years.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../dist/sim.cjs');
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), LIVES = nums[0] ?? 4, YEARS = nums[1] ?? 3;
const copy = S => M.restore(M.serialize(S)), hyp = (p, q) => Math.hypot(p.x - q.x, p.y - q.y), BAD = /undefined|NaN|null|\[object|[{}]|\?\||  | ,| \./;
let sent = 0; const send = (S, kind, args) => { const id = `c${++sent}`; assert.ok(M.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} не принято`); M.step(S); return S.intentResults[id]; };
// a hero with a working shop: he is given the grain to begin with, the rest is the world's own
function owner(seed, kind, day = 1080) {
  const S = M.newWorld(seed, {}); while (S.tick < day) M.step(S);
  for (const g of S.groups.filter(g => g.home && !g.dead && g.members.length >= 9 && g.wood >= 8 && !g.thin).sort((p, q) => q.members.length - p.members.length || p.id - q.id)) {
    const a = g.members.map(id => S._a.get(id)).filter(m => m.id !== g.leader && m.age >= 20 && m.age < 34 && !m.captive && !m.thrall && !m.bond && !m.car && !m.war).sort((p, q) => q.wealth - p.wealth || p.id - q.id)[0]; if (!a) continue;
    const W = copy(S); M.setHero(W, a.id); send(W, 'decide', { on: true }); const me = W._a.get(a.id); me.wealth = Math.max(me.wealth, 25);
    const r = M.businessCanFound(W).find(x => x.kind === kind); if (!r.cmd || !send(W, r.cmd.kind, r.cmd.args)?.result?.ok) continue;
    const b = W._g.get(g.id).builds.find(x => x.familyWork && x.owner.id === a.id); for (let d = 0; d < 200 && b.state === 'building'; d++) M.step(W);
    if (b.state === 'standing' && !W.hero.dead && me.group === g.id && W._g.get(me.group).leader !== me.id) return { S: W, a: me, g: W._g.get(g.id), b };
  }
  return null;
}
const at = (L, f) => { const S = copy(L.S), a = S._a.get(S.hero.id), g = S._g.get(a.group), b = g.builds.find(x => x.id === L.b.id); S.hero.asks = []; if (S.scenes) S.scenes.open = []; for (const m of g.members) delete S._a.get(m).visit; f && f(S, a, g, b); return { S, a, g, b }; };
// what there is in the whole world of each thing
function stock(S) {
  const G = S.groups, sum = f => G.reduce((s, g) => s + (f(g) || 0), 0), grain = S.agents.reduce((s, m) => s + m.wealth, 0) + sum(g => g.treasury);
  return { grain, wood: sum(g => g.wood) + S.wood.reduce((s, v) => s + v, 0), cloth: sum(g => g.cloth), wool: sum(g => g.wool), goats: sum(g => g.goats), salt: sum(g => g.salt), stone: sum(g => g.stone), tools: sum(g => g.tools), pots: sum(g => g.pots) };
}
// the same dawn with the answer and without it: only the answer's own changes are left (both worlds live the same night)
function answer(X, key, opt) {
  const x = M.heroAsks(X.S).asks.find(q => q.k === 'scene'), sc = M.heroScenes(X.S).open.find(q => q.key === key); assert.ok(x && sc, `${key}: карточки нет`);
  for (const t of [x.title, x.about, ...x.why, ...x.opts.flatMap(o => [o[1], o[2], ...(o[3] ? [...o[3].now, ...o[3].win, ...o[3].lose].map(q => q[0]) : [])])]) assert.ok(t && !BAD.test(t), `${key}: «${t}»`);
  assert.ok(x.opts.some(o => o[0] === opt), `${key}: ответа «${opt}» нет`);
  const r = M.answerNow(X.S, x.id, opt); assert.ok(r && r.ok, `${key}:${opt}: ${r && r.why}`); assert.ok(r.said && !BAD.test(r.said), `${key}:${opt}: «${r.said}»`); return r;
}
const same = (p, q, w, free = []) => { for (const k in p) if (!free.includes(k)) assert.ok(Math.abs(p[k] - q[k]) < 1e-6, `${w}: ${k} не сошлось: ${p[k]} → ${q[k]}`); };
const tried = {}; let answers = 0;
// every answer of a scene on a copy of its own; what must hold after each
function play(L, key, stage, after, free = [], what = {}) {
  const probe = at(L, stage), sc = M.craftTry(probe.S, key); assert.ok(sc, `${key}: повод есть, а сцены нет (${JSON.stringify({ ...what, wood: probe.g.wood, cell: probe.g.woodCell, fresh: probe.g.freshFood, grain: probe.g.grain, n: probe.g.members.length })})`); const ids = M.heroAsks(probe.S).asks.find(q => q.k === 'scene').opts.map(o => o[0]);
  for (const o of ids) {
    const X = at(L, stage); const q = M.craftTry(X.S, key), was = stock(X.S), before = { all: was, w: X.a.wealth, t: X.g.treasury, trust: Object.fromEntries(X.S.agents.map(m => [m.id, m.trust[X.a.id] || 0])) };
    answer(X, key, o); same(was, stock(X.S), `${key}:${o}`, free); after && after(o, X, before, q); answers++; copy(X.S);
  }
  tried[key] = ids; return sc;
}
const none = (L, key, why, stage) => assert.equal(M.craftTry(at(L, stage).S, key), null, `${key}: пришла без повода (${why})`);

/* 1–2. the scenes */
const seeds = [...Array(12)].map((_, i) => 5000 + 7919 * (i + 1)), make = kind => { for (const s of seeds) { const L = owner(s, kind); if (L) return L; } assert.fail(`ни на одном острове не поставить: ${kind}`); };
const K = make('smokehouse'), T = make('loom');
const other = (S, a, g) => g.members.map(id => S._a.get(id)).filter(m => m !== a && m.age >= 18 && m.age < 60 && m.id !== g.leader && m.id !== a.spouse && m.mother !== a.id && m.father !== a.id && !m.captive && !m.thrall && !m.war && !m.car && !m.bond && !m.visit && m.id !== a.mother && m.id !== a.father);
const run = (S, b) => { b.processed = Math.max(b.processed, 5); b.kept = Math.max(b.kept || 0, 20); S.hero.craft.w[b.id] = { p: b.processed, t: S.tick }; };
const far = (S, a, g, b) => { run(S, b); for (const h of g.houses) if (hyp(h, b) < 23) h.x = b.x + 40; };
const smoke = d => (S, a, g, b) => { far(S, a, g, b); const h = g.houses.find(h => !h.ruined && h.owner) || g.houses.find(h => !h.ruined); h.owner = other(S, a, g)[0].id; h.x = b.x + d; h.y = b.y; };
none(K, 'craft.smoke', 'изб рядом нет', far); none(K, 'craft.smoke', 'изба в 23 шагах', smoke(23)); none(K, 'craft.smoke', 'изба своя', (S, a, g, b) => { smoke(15)(S, a, g, b); g.houses.find(h => hyp(h, b) < 22).owner = a.id; });
none(K, 'craft.smoke', 'коптильня не дымит', (S, a, g, b) => { smoke(15)(S, a, g, b); S.hero.craft.w[b.id].t = S.tick - 90; }); none(T, 'craft.smoke', 'это ткацкая', smoke(15));
play(K, 'craft.smoke', smoke(15), (o, X, was, sc) => { const N = sc.cast.N, d = (X.S._a.get(N).trust[X.a.id] || 0) - was.trust[N]; assert.ok(o === 'a' ? d > 0 : o === 'c' ? d < 0 : true, `дым: доверие после «${o}» ${d}`); if (o === 'a') assert.ok(Math.abs(was.w - X.a.wealth - 1.5) < 1e-6); if (o === 'c') assert.equal(X.S._a.get(N).bonds[X.a.id][0], 'rival'); });

// the buyer: everybody is fed and clothed but one neighbour, who has timber to spare
const calm = cloth => (S, a, g, b) => {
  run(S, b); b.made = Math.max(b.made || 0, 20);
  for (const q of S.groups) if (q.home && !q.dead) { q.treasury = q.members.length * 14; q.grain = q.treasury * 0.6; q.freshFood = 0; q.curedFood = 0; q.cloth = q.members.length * 1.5; q.thin = 0; for (const h in S.hostility) S.hostility[h] = 0; }
  if (cloth) g.cloth += 10; else { g.curedFood = 12; g.treasury += 12; }
};
const lack = (cloth, own) => (S, a, g, b) => { calm(cloth)(S, a, g, b); const L = S.groups.filter(q => q !== g && q.home && !q.dead && q.members.length >= 4); for (const q of L) { if (cloth) q.cloth = 0; else q.treasury = q.grain = q.members.length; q.wood = 200; for (const id of q.members) S._a.get(id).wealth = Math.max(4, S._a.get(id).wealth); } if (own) { if (cloth) for (const id of g.members) void id, g.cloth = 6; else { g.treasury = g.members.length + 12; g.grain = g.members.length; } } };
for (const [L, cloth] of [[K, 0], [T, 1]]) {
  none(L, 'craft.buyer', 'соседям всего хватает', calm(cloth)); none(L, 'craft.buyer', 'товара нет', (S, a, g, b) => { lack(cloth)(S, a, g, b); if (cloth) g.cloth = 0; else g.curedFood = 0; }); none(L, 'craft.buyer', 'дело ничего не сделало', (S, a, g, b) => { lack(cloth)(S, a, g, b); b.made = b.kept = 0; });
  none(L, 'craft.buyer', 'вражда', (S, a, g, b) => { lack(cloth)(S, a, g, b); for (const q of S.groups) S.hostility[M.key(g.id, q.id)] = 1; }); none(L, 'craft.buyer', 'соседям нечем платить', (S, a, g, b) => { lack(cloth)(S, a, g, b); for (const q of S.groups) if (q !== g) { q.wood = q.stone = q.salt = q.pots = 0; q.tools = q.ironTools = 0; q.treasury = Math.min(q.treasury, q.members.length * 5); } });
  for (const own of [0, 1]) play(L, 'craft.buyer', lack(cloth, own), (o, X, was, sc) => {
    const c = sc.c, q = X.S._g.get(c.q); assert.ok(q !== X.g && hyp(q.home, X.g.home) <= 460 && !q.dead); if (o === 'c') return assert.equal(X.a.wealth, was.w);
    assert.ok(X.a.wealth > was.w, 'хозяин ничего не получил'); assert.equal(X.S.hero.craft.sales, 1);
    const L = X.S._a.get(X.g.leader); if (own && o === 'a') assert.ok((L.trust[X.a.id] || 0) < was.trust[L.id], 'вождь не заметил, что своим не хватает'); if (o === 'b') assert.ok((L.trust[X.a.id] || 0) > was.trust[L.id] || was.trust[L.id] === 1);
  });
}

const rich = (S, a, g, b) => { run(S, b); b.earned = 10; S.hero.craft.told = 0; S.oaths = (S.oaths || []).filter(o => o.by !== a.id); const M1 = S.scenes ? S.scenes.mem : (S.scenes = { id: 0, last: -1e9, open: [], done: [], mem: {} }).mem; for (const k in M1) if (k.startsWith('share:')) delete M1[k]; const L = S._a.get(g.leader); delete L.visit; L.trust[a.id] = -0.3; g.treasury = g.members.length; g.grain = g.treasury * 0.8; };
const shareDay = L => { for (let i = 0; i < 40; i++) { const f = (S, a, g, b) => { S.tick += 90 * i; rich(S, a, g, b); S.hero.craft.w[b.id].t = S.tick; }; if (M.craftTry(at(L, f).S, 'craft.share')) return f; } assert.fail('вождь так и не пришёл за долей'); }, SH = shareDay(K);
none(K, 'craft.share', 'дохода нет', (S, a, g, b) => { SH(S, a, g, b); b.earned = 1; }); none(K, 'craft.share', 'герой сам вождь', (S, a, g, b) => { SH(S, a, g, b); g.leader = a.id; }); none(K, 'craft.share', 'доля уже платится', (S, a, g, b) => { SH(S, a, g, b); S.hero.craft.levy = { g: g.id, L: g.leader, until: S.tick + 99, e: 0, paid: 0 }; });
play(K, 'craft.share', SH, (o, X, was, sc) => {
  const L = sc.cast.L, d = (X.S._a.get(L).trust[X.a.id] || 0) - was.trust[L]; assert.ok(o === 'c' ? d < 0 : d > 0, `доля:${o}: доверие вождя ${d}`);
  if (o === 'b') assert.ok(X.S.oaths.some(q => q.k === 'vow' && q.by === X.a.id && q.st === 'open' && q.what.v === sc.c.v), 'слово об амбаре не записано');
  if (o === 'a') { const Y = X.S.hero.craft.levy; assert.ok(Y); while (X.S.tick % 30 !== 6) X.S.tick++; X.S.tick++; X.b.earned = Y.e + 5; X.a.wealth = 20; const t = X.g.treasury; M.craftDay(X.S); assert.ok(Math.abs(X.g.treasury - t - 1) < 1e-6 && Math.abs(X.a.wealth - 19) < 1e-6, 'пятая часть дохода не дошла до амбара'); X.S.tick = Y.until + 30 - (Y.until % 30) + 7; M.craftDay(X.S); assert.ok(!X.S.hero.craft.levy, 'доля не кончилась в срок'); }
});

const poor = n => (S, a, g, b) => { run(S, b); a.wealth = 20; for (const m of other(S, a, g)) { m.wealth = 9; m.trust[a.id] = Math.max(0, m.trust[a.id] || 0); } S.oaths = []; if (n) other(S, a, g)[0].wealth = 0.5; };
none(K, 'craft.debt', 'все сыты', poor(0)); none(K, 'craft.debt', 'самому нечего дать', (S, a, g, b) => { poor(1)(S, a, g, b); a.wealth = 2; });
play(K, 'craft.debt', poor(1), (o, X, was, sc) => {
  const D = X.S._a.get(sc.cast.D); assert.ok(was.trust[D.id] > -0.2);
  if (o === 'a') { const q = X.S.oaths.find(q => q.by === D.id && q.to === X.a.id && q.k === 'grain'); assert.ok(q && q.st === 'open' && q.what.v === sc.c.v && Math.abs(D.wealth - 0.5 - sc.c.v) < 1e-6, 'долг не записан'); }
  if (o === 'b') { while (X.S.tick % 30 !== 7) X.S.tick++; const w = X.a.wealth, d = D.wealth; M.craftDay(X.S); assert.ok(X.a.wealth < w && Math.abs(w - X.a.wealth - (D.wealth - d)) < 1e-9, 'подмастерью не заплачено'); X.S.tick += 360; X.S.hero.craft.w[X.b.id].t = X.S.tick; M.craftDay(X.S); assert.ok(!X.S.hero.craft.pupil && D.bonds[X.a.id][0] === 'friend', 'год подмастерья не кончился дружбой'); }
});

// nothing to work with: timber in the forest, a goat in the yard, wool on the sheep
const idle = f => (S, a, g, b) => { run(S, b); S.hero.craft.w[b.id].t = S.tick - 60; a.wealth = 12; g.thin = 0; g.treasury = g.members.length * 8; g.grain = g.treasury * 0.8; g.freshFood = 0; g.curedFood = 0; g.wood = 9; for (const m of other(S, a, g)) { m.trust[a.id] = 0.2; if (m.job === 'fish') m.job = 'gather'; m.herd = 0; } g.herdC = 0; g.goats = 0; f(S, a, g, b); };
const RAW = {
  wood: [K, idle((S, a, g) => { g.wood = 1; g.freshFood = 4; const top = Math.max(...S.forest); g.woodCell = [...S.forest].findIndex((v, c) => v === top && S.wood[c] >= 5); })], fish: [K, idle((S, a, g) => { const m = other(S, a, g)[0]; m.job = 'fish'; m.wealth = 8; })],
  goat: [K, idle((S, a, g) => { const m = other(S, a, g)[0]; m.herd = 3; g.herdC = 2; g.goats = 5; })], wool: [T, idle((S, a, g) => { g.wool = 0; (g.livestock || (g.livestock = {})).sheep = 5; while (M.seasonOf(S.tick, S.climate) === 2) S.tick += 30; S.hero.craft.w[Object.keys(S.hero.craft.w)[0]].t = S.tick - 60; })]
};
none(K, 'craft.raw', 'дело работает', (S, a, g, b) => { RAW.wood[1](S, a, g, b); S.hero.craft.w[b.id].t = S.tick - 5; }); none(K, 'craft.raw', 'сырья нет ни у кого', idle(() => {})); none(K, 'craft.raw', 'леса рядом нет', (S, a, g, b) => { RAW.wood[1](S, a, g, b); g.woodCell = null; }); none(T, 'craft.raw', 'овец нет', idle((S, a, g) => { g.wool = 0; g.livestock = {}; }));
for (const k in RAW) play(RAW[k][0], 'craft.raw', (S, a, g, b) => { RAW[k][1](S, a, g, b); }, (o, X, was, sc) => {
  assert.equal(sc.c.k, k); // a goat is four measures of meat, and there is one goat less
  if (k === 'goat') { const now = stock(X.S), d = 5 + (X.S.groups.reduce((s, g) => s + (g === X.g ? 0 : g.goats || 0), 0)) - now.goats; assert.ok(Math.abs(d) < 1e-9 || Math.abs(d - 1) < 1e-9, `коз убыло ${d}`); assert.ok(Math.abs(now.grain - was.all.grain - 4 * d) < 1e-6, 'коза не сошлась с мясом'); }
}, k === 'wool' ? ['wool'] : k === 'goat' ? ['goats', 'grain'] : [], { k });
// (wool is taken from the summer's: weighed by itself)
{
  const X = at(T, RAW.wool[1]); M.craftTry(X.S, 'craft.raw'); answer(X, 'craft.raw', 'a'); const F = X.S.hero.craft.fleece, v = F.v; assert.ok(v > 0 && Math.abs(X.g.wool - v) < 1e-9); X.g.shearYear = F.y + 1; X.g.wool = 3; M.craftDay(X.S); assert.ok(Math.abs(X.g.wool - 3 + v) < 1e-9 && !X.S.hero.craft.fleece, 'летний настриг не убавился на то, что взяли раньше');
}

/* 1b. what grows out of a shop that has worked for years; every answer is tried, the stores are counted */
{
  const V = make('tavern'), H = S => S.hero.craft, key2 = (p, q) => M.key(p, q);
  // stages that hang on a person (not his kin, not the chief): the first of the neighbours with whom the scene comes
  const who = (L, k, f, why) => { for (let i = 0; i < 14; i++) { const st = (S, a, g, b) => { const o = other(S, a, g); f(S, a, g, b, o[i % o.length], o); }; if (M.craftTry(at(L, st).S, k)) return st; } assert.fail(k + ': не пришла (' + why + ')'); };
  const book = (S, b, v) => { const k = M.seasonKey ? M.seasonKey(S) : b.familyBook.current.key; b.familyBook.current.key = k; b.familyBook.current.processed = v; };
  // smoke: the more is smoked, the further it goes; a raised pipe ends it; the refused neighbour comes back with a fence
  const vol = (d, v) => (S, a, g, b) => { smoke(d)(S, a, g, b); for (const h of g.houses) if (hyp(h, b) < 45 && Math.abs(hyp(h, b) - d) > 0.01) h.x = b.x + 60; book(S, b, v); };
  assert.ok(M.craftTry(at(K, vol(30, 20)).S, 'craft.smoke'), 'коптят много, а дым за 30 шагов не доходит'); none(K, 'craft.smoke', 'коптят мало, изба в 30 шагах', vol(30, 4)); none(K, 'craft.smoke', 'изба в 37 шагах', vol(37, 90)); none(K, 'craft.smoke', 'трубу подняли', (S, a, g, b) => { vol(20, 20)(S, a, g, b); b.flue = 1; });
  const fence = (S, a, g, b) => { vol(15, 20)(S, a, g, b); const N = g.houses.find(h => hyp(h, b) < 16).owner; H(S).smoke = { [N]: S.tick - 700 }; (S.scenes ||= { id: 0, last: -1e9, open: [], done: [], mem: {} }).mem['smoke:' + b.id + ':' + N] = 1; S._a.get(N).trust[a.id] = -0.1; (S._a.get(N).bonds ||= {})[a.id] = ['rival', S.tick, 'дым', 0.4]; };
  { const sc = play(K, 'craft.smoke', fence, (o, X, was, q) => { if (o === 'a') assert.ok(X.b.flue && ((X.S._a.get(q.cast.N).bonds || {})[X.a.id] || [])[0] !== 'rival', 'труба поднята, а ссора осталась'); }, ['grain']); assert.equal(sc.c.again, 1, 'сосед пришёл как в первый раз'); }
  // the share: seven ways the talk may stand, and the rest of what has been settled
  for (const st of ['new', 'vow', 'broke', 'no', 'levy', 'set']) {
    const f = (S, a, g, b) => { SH(S, a, g, b); a.wealth = 20; H(S).deal = { k: st === 'new' ? 'set' : st === 'broke' ? 'vow' : st, t: S.tick - 3000, L: st === 'new' ? 0 : g.leader, b: 0 }; a.oathsBroken = st === 'broke' ? 1 : 0; };
    const sc = play(K, 'craft.share', f, (o, X) => { const D = H(X.S); assert.ok(D.levy || D.deal.t === X.S.tick || D.deal.t === X.S.tick - 1, 'доля:' + st + ':' + o + ': уговор не записан'); }); assert.equal(sc.c.st, st, 'доля: разговор начат сначала');
    const X = at(K, f); H(X.S).deal.t = X.S.tick - (st === 'levy' ? 5 : 300); assert.equal(M.craftTry(X.S, 'craft.share'), null, 'доля:' + st + ': вождь не дал передышки');
  }
  // the third loan is a custom: decided once
  const third = (S, a, g, b) => { poor(1)(S, a, g, b); H(S).asked = { n: 2, t: S.tick - 1000 }; };
  play(K, 'craft.debt', third, (o, X) => { assert.ok(H(X.S).rule, 'долг:' + o + ': правило не записано'); const Y = copy(X.S); Y.tick += 1500; Y.hero.asks = []; for (const m of Y.agents) if (m.id !== Y.hero.id) m.wealth = 0.2; assert.equal(M.craftTry(Y, 'craft.debt'), null, 'решили раз и навсегда, а просят опять'); });
  { const X = at(K, third); M.craftTry(X.S, 'craft.debt'); answer(X, 'craft.debt', 'a'); while (M.seasonOf(X.S.tick, X.S.climate) !== 3 || X.S.tick % 30 !== 17) X.S.tick++; X.a.wealth = 20; for (const m of other(X.S, X.a, X.g)) m.wealth = 0.5; const w = stock(X.S); M.craftDay(X.S); same(w, stock(X.S), 'мешок у двери'); assert.ok(Math.abs(X.a.wealth - 19) < 1e-6, 'мешок у двери никому не помог'); }
  // nothing to work with, the second time: a bargain for a year, and then it is quiet
  for (const k of ['wood', 'fish']) {
    const f = (S, a, g, b) => { RAW[k][1](S, a, g, b); H(S).raw = { [k]: { n: 1, t: S.tick - 700 } }; }, sc = play(K, 'craft.raw', f, (o, X) => { if (o !== 'd') return; assert.ok(H(X.S).sup, 'уговор на год не записан'); X.g.wood = k === 'wood' ? 1 : 9; X.g.freshFood = 0; X.g.grain = X.g.treasury = X.g.members.length * 6; X.a.wealth = 9; X.S._a.get(H(X.S).sup.R).wealth = 9; while (X.S.tick % 30 !== 7) X.S.tick++; const w = stock(X.S); M.craftDay(X.S); same(w, stock(X.S), 'уговор на год: ' + k); assert.ok(H(X.S).sup.n === 1 && (k === 'wood' ? X.g.wood > 3 : X.g.freshFood > 1.9), 'уговор есть, а ' + k + ' не везут'); }, [], { k }); assert.equal(sc.c.year, 1);
    const X = at(K, f); H(X.S).raw[k].t = X.S.tick - 200; assert.equal(M.craftTry(X.S, 'craft.raw'), null, 'та же нехватка через полгода');
  }
  // the tavern sings: a full table and a bed close to it
  const sing = (d, cups) => (S, a, g, b) => { far(S, a, g, b); const h = g.houses.find(h => !h.ruined && h.owner) || g.houses.find(h => !h.ruined); h.owner = other(S, a, g)[0].id; h.x = b.x + d; h.y = b.y; b.lastBatch = { t: S.tick - 3, worker: a.id, processed: cups * 0.07, earned: 1, traded: 0 }; a.wealth = 9; };
  none(V, 'craft.noise', 'в корчме пусто', sing(15, 2)); none(V, 'craft.noise', 'изба далеко', sing(30, 9)); play(V, 'craft.noise', sing(15, 6), null, ['grain']);
  // the order: only after a real sale, of what the shop makes; the day it falls due
  const buyer = (S, g) => S.groups.filter(q => q !== g && q.home && !q.dead && q.members.length >= 4).sort((p, q) => hyp(p.home, g.home) - hyp(q.home, g.home))[0];
  const sold = cloth => (S, a, g, b) => { calm(cloth)(S, a, g, b); const q = buyer(S, g); for (const id of q.members) S._a.get(id).wealth = 8; b.lastTrade = { t: S.tick - 20, to: q.id, amount: 2.4, kind: cloth ? 'cloth' : 'fish', worker: a.id }; b.lastBatch = { t: S.tick - 5, worker: a.id, processed: 2, earned: 0.2, traded: 0 }; b.inventory = 6; };
  for (const [L, cloth] of [[K, 0], [T, 1]]) {
    none(L, 'craft.order', 'никто ничего не покупал', (S, a, g, b) => { sold(cloth)(S, a, g, b); delete b.lastTrade; }); none(L, 'craft.order', 'покупали давно', (S, a, g, b) => { sold(cloth)(S, a, g, b); b.lastTrade.t = S.tick - 400; }); none(L, 'craft.order', 'вражда', (S, a, g, b) => { sold(cloth)(S, a, g, b); for (const q of S.groups) S.hostility[key2(g.id, q.id)] = 1; });
    play(L, 'craft.order', sold(cloth), (o, X, was, sc) => { const O = H(X.S).order; assert.equal(!!O, o !== 'c'); if (O) assert.ok(O.n >= 2 && O.n <= 5 && (o === 'b' ? O.dep === 0 : Math.abs(X.a.wealth - was.w - sc.c.dep) < 1e-6)); const Y = copy(X.S); Y.tick += 600; Y.hero.asks = []; delete H(Y).order; Y._g.get(X.g.id).builds.find(b => b.id === X.b.id).lastTrade.t = Y.tick; assert.equal(M.craftTry(Y, 'craft.order'), null, 'заказывают каждый год одно и то же'); });
    const due = (have, late) => (S, a, g, b) => { sold(cloth)(S, a, g, b); a.wealth = 9; const q = buyer(S, g), B = q.members.map(id => S._a.get(id)).find(m => m.age >= 18 && !m.captive && !m.thrall && !m.car && !m.war && !m.away && !m.visit); H(S).order = { q: q.id, g: g.id, bid: b.id, n: 3, dep: 1, B: B.id, cloth, due: S.tick, late }; b.inventory = have; if (cloth) g.cloth = Math.max(g.cloth, have); else { g.curedFood = Math.max(g.curedFood, have); } };
    none(L, 'craft.due', 'срок не настал', (S, a, g, b) => { due(6, 0)(S, a, g, b); H(S).order.due = S.tick + 9; });
    for (const [have, late] of [[6, 0], [1.5, 0], [0, 0], [0, 1]]) play(L, 'craft.due', due(have, late), (o, X, was, sc) => {
      const c = sc.c, D = H(X.S).order; if (have === 6 && o !== 'c') { assert.ok(!D && X.a.wealth > was.w && X.b.lastTrade.t >= X.S.tick - 1 && Math.abs(X.b.inventory - (6 - (o === 'b' ? 3.5 : 3))) < 1e-6, 'заказ отдан, а в книгах этого нет'); assert.ok((X.S.hostility[key2(c.g, c.q)] || 0) <= 1e-9); }
      else if (have < 3 && o === 'c' && !late) assert.ok(D && D.late && D.due > X.S.tick, 'отсрочка не записана'); else assert.ok(!D, 'заказ остался висеть: ' + o); if (!have && o === 'a') assert.ok(Math.abs(was.w - X.a.wealth - 1) < 1e-6, 'задаток не вернули');
    });
  }
  // the helper: his terms, then whose shop it is; a pupil whose year is over
  const hand = (pay, n, days) => who(K, 'craft.hand', (S, a, g, b, m) => { run(S, b); a.wealth = 9; b.earned = 12; S.hero.shops = [{ bid: b.id, g: g.id, kind: b.kind, who: m.id, pay, since: S.tick - days, nextPay: S.tick + 9 }]; m.job = 'craft'; m.trust[a.id] = 0; H(S).hand = n ? { [m.id]: { n, t: S.tick - 1300 } } : {}; }, pay + n);
  for (const [pay, n, days, k] of [['wage', 0, 400, 'wage'], ['share', 0, 800, 'due'], ['share', 1, 1500, 'name']]) { const sc = play(K, 'craft.hand', hand(pay, n, days), (o, X, was, q) => { const h = X.S.hero.shops.find(h => h.who === q.c.M); if (k === 'wage' && o === 'a') assert.equal(h.pay, 'share', 'плата не сменилась'); if (o !== 'c') assert.ok(h, 'помощник пропал'); }); assert.equal(sc.c.k, k); }
  none(K, 'craft.hand', 'он только начал', (S, a, g, b) => { hand('wage', 0, 400)(S, a, g, b); S.hero.shops[0].since = S.tick - 60; }); none(K, 'craft.hand', 'помощника нет', (S, a, g, b) => { run(S, b); S.hero.shops = []; });
  const grown = who(K, 'craft.grown', (S, a, g, b, m) => { run(S, b); a.wealth = 9; S.hero.shops = []; H(S).grown = { id: m.id, bid: b.id, g: g.id, t: S.tick - 1 }; }, 'год вышел'); play(K, 'craft.grown', grown, (o, X, was, sc) => { assert.ok(!H(X.S).grown); if (o === 'a') assert.ok(X.S.hero.shops.some(h => h.who === sc.c.D && h.pay === 'share'), 'дело доверили, а в книге пусто'); });
  // what the shop has earned, counted aloud — each once in a life
  const kidOf = (S, a, g) => { const o = other(S, a, g), p = o[1], q = o.at(-1); q.age = 14; q.spouse = null; q.mother = p.sex === 'f' ? p.id : 0; q.father = p.sex === 'f' ? 0 : p.id; p.trust[a.id] = 0.3; p.wealth = 6; };
  const learn = e => (S, a, g, b) => { run(S, b); b.earned = e; kidOf(S, a, g); a.wealth = 12; }; none(K, 'craft.learn', 'дело ещё мало принесло', learn(3)); play(K, 'craft.learn', learn(12), (o, X, was, sc) => { const q = X.S._a.get(sc.c.K); assert.equal(H(X.S).mile, 1); if (o !== 'c') assert.ok((q.xp || {}).craft > 0, 'учили, а не научили'); });
  const feast = e => (S, a, g, b) => { run(S, b); b.earned = e; H(S).mile = 1; a.wealth = 12; g.thin = 0; }; none(K, 'craft.feast', 'считать нечего', feast(10)); play(K, 'craft.feast', feast(40), (o, X) => assert.equal(H(X.S).mile, 2), ['grain']); none(K, 'craft.feast', 'уже считали', (S, a, g, b) => { feast(40)(S, a, g, b); H(S).mile = 2; });
  // his shop in a village where he does not live, and nobody works there
  const left = (S, a, g, b) => { run(S, b); a.wealth = 6; b.lastBatch = { t: S.tick - 400, worker: a.id, processed: 1, earned: 0, traded: 0 }; b.absentee = true; S.hero.shops = []; g.thin = 0; S.hero.since = S.tick - 500; for (const m of other(S, a, g)) { m.wealth = 8; m.trust[a.id] = 0.2; } const q = buyer(S, g); g.members.splice(g.members.indexOf(a.id), 1); a.group = q.id; q.members.push(a.id); a.house = null; for (const h in S.hostility) S.hostility[h] = 0; };
  play(K, 'craft.far', left, (o, X, was, sc) => { const h = (X.S.hero.shops || []).find(h => h.bid === X.b.id), b = X.S._g.get(sc.c.g).builds.find(b => b.id === sc.c.bid); if (o === 'a') assert.equal(h && h.who, sc.c.W, 'дело доверили, а помощника нет'); if (o === 'b') { assert.equal(b.owner.id, sc.c.W, 'дело продано, а хозяин прежний'); assert.ok(X.a.wealth > was.w); } });
  none(K, 'craft.far', 'там работают', (S, a, g, b) => { left(S, a, g, b); b.lastBatch.t = S.tick - 10; }); none(K, 'craft.far', 'живёт там же', (S, a, g, b) => { run(S, b); b.lastBatch = { t: S.tick - 400 }; S.hero.since = S.tick - 500; });
}

/* 3. lives with a shop */
let cards = 0, worstM = 0, worstY = 0; const met = {};
for (let i = 0, n = 0; n < LIVES && i < 12; i++) {
  const L = owner(9000 + 7919 * i, ['smokehouse', 'tavern', 'loom'][n % 3]); if (!L) continue; n++; const { S } = L, t0 = S.tick, halts = []; let seen = 0;
  while (S.tick < t0 + YEARS * 360 && !S.hero.dead) {
    const a = S._a.get(S.hero.id), g = S._g.get(a.group);
    for (const sc of M.heroScenes(S).open) if (sc.id > seen && sc.key.startsWith('craft.')) {
      seen = sc.id; cards++; met[sc.key] = (met[sc.key] || 0) + 1; const c = S.scenes.open.find(q => q.id === sc.id).c, b = (c.g && S._g.get(c.g) || g).builds.find(q => q.id === c.bid), w = `остров ${S.seed} д${S.tick} ${sc.key}`;
      assert.ok(b && b.owner.id === a.id && ['standing', 'worn'].includes(b.state), `${w}: дела нет`);
      if (sc.key === 'craft.smoke') assert.ok(g.houses.some(h => h.owner === c.N && !h.ruined && hyp(h, b) < 22 + Math.min(14, 0.5 * Math.max(b.familyBook.current.processed, (b.familyBook.previous || { processed: 0 }).processed)) + 1e-6), `${w}: дым никому не мешает`);
      if (sc.key === 'craft.noise') assert.ok(b.kind === 'tavern' && b.lastBatch.processed >= 0.27, `${w}: в корчме пусто`);
      if (sc.key === 'craft.order') assert.ok(b.lastTrade && b.lastTrade.to === c.q && S.tick - b.lastTrade.t < 201, `${w}: заказ без покупки`);
      if (sc.key === 'craft.hand') assert.ok((S.hero.shops || []).some(h => h.who === c.M && h.bid === c.bid), `${w}: помощника нет`);
      if (sc.key === 'craft.buyer') { const q = S._g.get(c.q), e = M.economyView(S, q)[c.cloth ? 'cloth' : 'food'].status; assert.ok(!q.dead && ['short', 'tight'].includes(e) && (c.cloth ? b.made : b.kept) >= c.x, `${w}: повод выдуман (${e})`); }
      if (sc.key === 'craft.share') assert.ok(g.leader === c.L && c.L !== a.id && b.earned >= 1, `${w}: доли не с чего`);
      if (sc.key === 'craft.debt') assert.ok(S._a.get(c.D).wealth < 2, `${w}: в долг просит сытый`);
    }
    const x = M.heroAsks(S).asks[0]; if (x) send(S, 'answer', { ask: x.id, opt: x.opts[(S.tick + x.id) % x.opts.length][0] }); else M.step(S);
    const H = S.hero, G = new Set(H.graves || []); for (const t of H.halts || []) if (t > t0 && !G.has(t) && !halts.includes(t)) halts.push(t);
  }
  halts.sort((p, q) => p - q); for (const t of halts) { worstM = Math.max(worstM, halts.filter(q => q >= t && q - t < 30).length); worstY = Math.max(worstY, halts.filter(q => q >= t && q - t < 360).length); }
}
assert.ok(worstM <= 3, `в тесный месяц ${worstM} остановок`); assert.ok(worstY <= 9, `в тесный год ${worstY} остановок`); assert.ok(cards >= LIVES, `на свои дела деревня откликнулась всего ${cards} раз`);

/* 4. the aims */
{
  const own = (S, a, g) => { let h = g.houses.find(h => h.owner === a.id && !h.ruined); if (!h) { h = g.houses.find(h => !h.ruined); h.owner = a.id; } a.house = h.id; };
  const X = at(K, (S, a, g, b) => { run(S, b); own(S, a, g); S.hero.aim = null; }), before = M.serialize(X.S), A = M.heroAim(X.S, 'craft'); assert.equal(before, M.serialize(X.S), 'взгляд на «Моё дело» изменил мир');
  assert.equal(A.key, 'craft'); assert.match(A.goal, /Шаг 3|Шаг 4|кормит/); assert.ok(!BAD.test(JSON.stringify([A.goal, A.block, A.note || '']))); const keys = A.open.map(o => o.key); assert.ok(!keys.includes('builder'), '«Поднять деревню» без почина'); if (keys.includes('power')) assert.equal(keys.at(-1), 'power', 'место вождя навязывают');
  const N = at(K, (S, a, g, b) => { own(S, a, g); g.builds = g.builds.filter(x => x !== b); a.wealth = 0.5; S.hero.logs = 0; }), P = M.heroAim(N.S, 'craft'); assert.match(P.goal, /Шаг 1/); assert.match(P.block, /у вас|запасе/);
  const Q = at(K, (S, a, g, b) => { own(S, a, g); g.builds = g.builds.filter(x => x !== b); a.wealth = 40; g.wood = 60; }), R = M.heroAim(Q.S, 'craft'); assert.match(R.goal, /Шаг 2/); assert.equal(R.acts[0].cmd, 'shop');
  const G = at(K, (S, a, g, b) => { run(S, b); own(S, a, g); g.leader = g.leader; S.hero.prop = { n: 1, rest: {}, list: [], stands: [{ k: 'smokehouse', g: g.id, t: S.tick, bid: b.id }] }; }), B = M.heroAim(G.S, 'builder'); assert.equal(B.key, 'builder'); assert.match(B.note, /По вашему почину/); assert.ok(B.block && !BAD.test(JSON.stringify([B.goal, B.block, B.note])));
  const C = at(K, (S, a, g) => { own(S, a, g); g.leader = a.id; }); assert.ok(!M.heroAim(C.S, null).open.some(o => o.key === 'craft' || o.key === 'builder'), 'вождю мирные цели жителя ни к чему');
}

/* 5. the fire and the heir */
{
  const die = (L, f) => { const X = at(L, (S, a, g, b) => { run(S, b); b.made = 12; b.earned = 9; for (const m of other(S, a, g)) m.trust[a.id] = 0.4; f && f(S, a, g, b); }); X.a.life = X.a.age; for (let d = 0; d < 3 && !X.S.hero.dead; d++) M.step(X.S); assert.ok(X.S.hero.dead); return X; };
  for (const [L, k] of [[K, 'smokehouse'], [T, 'loom']]) { const X = die(L), l = X.S.hero.fire.lines.find(q => q.k === `craft.${k}`); assert.ok(l && l.text.length <= 110 && l.tag && !BAD.test(l.text), `у костра не вспомнили: ${k}`); }
  const Y = die(K, (S, a, g, b) => { b.kept = b.processed = 0; b.earned = 0; }); assert.ok(!Y.S.hero.fire.lines.some(q => q.k.startsWith('craft.')), 'у костра хвалят дело, которое ничего не дало');
  // the heir: a grown child in the same village
  let kid = 0, friend = 0; const X = die(K, (S, a, g, b) => { const l = other(S, a, g).filter(m => m.age < a.age + 40), k = l[0]; k[a.sex === 'f' ? 'mother' : 'father'] = a.id; k.age = 17; k.spouse = null; kid = k.id; friend = l[1].id; S._a.get(friend).trust[a.id] = 0.8; S._a.get(friend).trust[k.id] = 0; S.hero.craft.folk = [friend]; S.hero.prop = { n: 1, rest: {}, list: [], stands: [{ k: 'smokehouse', g: g.id, t: S.tick, bid: b.id }] }; });
  const S = X.S, t0 = S._a.get(friend).trust[kid] || 0; M.setHero(S, kid, 'heir'); const H = S.hero; assert.ok((S._a.get(friend).trust[kid] || 0) > t0 + 0.2, 'доверие к отцу до сына не дошло'); assert.ok(H.craft && H.craft.legacy && H.craft.legacy.k === 'smokehouse', 'память о деле не перешла'); assert.equal(H.prop.dad.length, 1); assert.ok(!(H.prop.stands || []).length, 'чужой почин приписан наследнику');
  H.decide = 1; const Z = copy(S); Z.tick += 20; const sc = M.craftTry(Z, 'heir.craft'); assert.ok(sc && sc.cast.W === friend, 'к наследнику никто не пришёл'); answer({ S: Z }, 'heir.craft', 'a'); assert.ok(M.heroAim(Z, 'builder').note.includes('От родителей'));
  // …and one who has gone to live elsewhere: in another village, or by his own fire without any. Somebody brings the key
  for (const lone of [0, 1]) for (const run1 of [0, 1]) {
    let son = 0, man = 0; const Q = die(K, (S, a, g, b) => { const o = other(S, a, g), k = o[0], q = S.groups.filter(q => q !== g && q.home && !q.dead && q.members.length >= 4).sort((p, r) => hyp(p.home, g.home) - hyp(r.home, g.home))[0]; k[a.sex === 'f' ? 'mother' : 'father'] = a.id; k.age = 19; k.spouse = null; k.house = null; son = k.id; g.members.splice(g.members.indexOf(k.id), 1); k.group = lone ? null : q.id; if (!lone) q.members.push(k.id); man = o[1].id; o[1].trust[k.id] = 0.3; S.hero.craft.folk = [man]; S.hero.craft.deal = { k: 'set', t: S.tick, L: g.leader, b: 0 }; S.hero.shops = run1 ? [{ bid: b.id, g: g.id, kind: b.kind, who: man, pay: 'share', since: S.tick - 500, nextPay: S.tick + 30 }] : []; for (const h in S.hostility) S.hostility[h] = 0; });
    const S2 = Q.S; M.setHero(S2, son, 'heir'); const H2 = S2.hero, w = `наследник ${lone ? 'без деревни' : 'в другой деревне'}${run1 ? ', дело ведёт помощник' : ''}`; H2.decide = 1; assert.ok(H2.craft && H2.craft.legacy, `${w}: память о деле не перешла`); assert.equal(H2.craft.deal.k, 'set', `${w}: уговор о доле забыт`);
    for (const o of ['a', 'b', 'c']) { const Y = copy(S2); Y.tick += 20; const q = M.craftTry(Y, 'heir.craft'); assert.ok(q && q.c.off && Y._g.get(q.c.g).builds.some(b => b.id === q.c.bid), `${w}: к нему никто не пришёл`); if (run1) assert.equal(q.cast.W, man, `${w}: пришёл не помощник`); const ids = M.heroAsks(Y).asks.find(x => x.k === 'scene').opts.map(x => x[0]); if (!ids.includes(o)) continue; const was = stock(Y); answer({ S: Y }, 'heir.craft', o); same(was, stock(Y), `${w}:${o}`); if (o === 'a') assert.ok(Y.hero.shops.some(h => h.bid === q.c.bid), `${w}: дело без рук`); }
  }
}

/* 6. no hero — nothing */
{ const S = M.newWorld(5000, {}); for (let d = 0; d < 400; d++) M.step(S); assert.ok(!M.serialize(S).includes('"craft":{"w"')); }
console.log(`craft-path: ответов ${answers} в сценах ${Object.keys(tried).length}, запасы сошлись; жизней с делом ${LIVES}: карточек ${cards} (${Object.entries(met).map(([k, n]) => `${k.slice(6)} ${n}`).join(', ')}), тесный месяц ${worstM}, тесный год ${worstY}; костёр и наследник помнят`);
