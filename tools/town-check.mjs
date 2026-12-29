// «Строю сам», вождь: node tools/town-check.mjs [островов=3] [--print]
// The hero is a chief and orders everything his village may raise (src/engine/58-town-raise.js and the files after it).
// 1. To look is not to touch: the sheet, the test of a place and the suggested place leave the world byte for byte.
// 2. Every refusal has a reason; what was allowed is raised exactly there and stands on no house and no other building.
// 3. Nothing comes from nowhere: a deed costs the common store what its button says; cloth is made of wool, smoked fish of
//    fresh; what the market brings in, a neighbour has given.
// 4. Every deed does something its button promised, is told in whole words, and then rests.
// 5. The village asks for two things at most, each with its reason; a holy place of another faith is not shown, nor a
//    prayer house where all pray alike.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const N = +(process.argv.slice(2).find(x => /^\d+$/.test(x)) || 3), PRINT = process.argv.includes('--print');
const BASES = { 'культ Реки': 'holyriver', 'культ Горы': 'holyhill', 'культ Леса': 'holywood', 'культ Огня': 'holyfire', 'культ Предков': 'holykin' }, HOLY = Object.values(BASES);
const C = { isles: 0, raised: {}, used: {}, no: new Set(), asked: new Set(), lost: 0, fell: 0, visits: {} }; let cmd = 0;
const bad = t => /undefined|NaN|\[object|null/.test(t);
const queue = (S, kind, args) => { const id = `t${++cmd}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} ${JSON.stringify(args)}`); return id; };
const day = S => { for (const x of SIM.heroAsks(S).asks) queue(S, 'answer', { ask: x.id, opt: x.def }); SIM.step(S); };
const order = (S, args) => { const id = queue(S, 'raise', { by: S.hero.id, common: true, ...args }); SIM.step(S); return S.intentResults[id].result; };
const sum = (S, f) => S.groups.reduce((n, g) => n + (g.dead ? 0 : f(g)), 0), grain = S => sum(S, g => g.treasury) + S.agents.reduce((n, a) => n + a.wealth, 0);
const rect = (o, w, d) => { const c = Math.cos(o.angle || 0), s = Math.sin(o.angle || 0); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = i * w / 2, v = j * d / 2; return [o.x + u * c - v * s, o.y + u * s + v * c]; }); };
const apart = (A, B) => { for (const P of [A, B]) for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], nx = b[1] - a[1], ny = a[0] - b[0], f = Q => Q.map(q => q[0] * nx + q[1] * ny), p = f(A), q = f(B); if (Math.max(...p) <= Math.min(...q) + 1e-6 || Math.max(...q) <= Math.min(...p) + 1e-6) return true; } return false; };

for (let i = 0; i < N; i++) {
  const seed = 5001 + 2 * i, S = SIM.newWorld(seed, {}); while (S.tick < 6 * 360 + 130) SIM.step(S);
  const g0 = S.groups.filter(g => g.home && !g.dead && S._a.has(g.leader) && S._a.get(g.leader).age < 50).sort((p, q) => q.members.length - p.members.length)[0]; if (!g0) continue; C.isles++;
  SIM.setHero(S, g0.leader); queue(S, 'decide', { on: true }); SIM.step(S); const me = S.hero.id, G = () => S._g.get(g0.id), mine = () => !S.hero.dead && S._a.get(me)?.group === g0.id && G().leader === me && !!SIM.heroRaise(S)?.common;
  if (!mine()) continue;
  // every faith has a holy place of its own and never another's; those who pray otherwise are seen only where they live
  const f = S.faiths[G().faith]; if (f) { const was = f.base; for (const b in BASES) { f.base = b; const seen = SIM.heroRaise(S).common.kinds.map(x => x.k).filter(k => HOLY.includes(k)); assert.deepEqual(seen, [BASES[b]], `${b}: ${seen}`); } f.base = Object.keys(BASES)[i % 5] || was;
    S.faiths.other ||= { name: 'вера Зари', base: 'культ Огня', hue: 40, zeal: 'warm', stance: 'open', mode: 'rites' }; const few = G().members.filter(id => id !== me && S._a.get(id).age > 18).slice(0, 3); for (const id of few) S._a.get(id).faith = G().faith; assert.ok(!SIM.heroRaise(S).common.kinds.some(x => x.k === 'otherhouse') || G().members.some(id => S._a.get(id).faith !== G().faith)); for (const id of few) S._a.get(id).faith = 'other'; assert.ok(SIM.heroRaise(S).common.kinds.some(x => x.k === 'otherhouse')); }
  if (i % 2) G().cult.pride = 'honor';
  const w0 = SIM.serialize(S), V = SIM.heroRaise(S), kinds = V.common.kinds.map(x => x.k);
  for (const x of V.common.kinds) { assert.ok(x.word && x.give && x.sect && x.cost, x.k); assert.ok(!bad(`${x.word}${x.give}${x.no}${x.cost}${x.votes}${x.ask}`), JSON.stringify(x)); if (x.no) C.no.add(x.no); if (x.ask) C.asked.add(x.k); }
  assert.ok(V.common.kinds.filter(x => x.ask).length <= 2, 'деревня просит слишком много сразу');
  for (const k of kinds) { const p = SIM.raiseSpot(S, k, true); for (let r = 20; r < 150; r += 26) for (let t = 0; t < 6; t++) { const c = SIM.raiseCheck(S, k, G().home.x + Math.cos(t) * r, G().home.y + Math.sin(t) * r, 0.3 * t, true); if (c.ok) assert.ok(!bad([...c.good, ...c.bad].join())); else { assert.ok(c.why && c.why.length > 5 && !bad(c.why), c.why); C.no.add(c.why.replace(/двор .*/, 'двор').replace(/«.*»/, '«»')); } } if (p) assert.ok(SIM.raiseCheck(S, k, p.x, p.y, p.angle, true).ok); }
  assert.equal(SIM.serialize(S), w0, `${seed}: взгляд на стройку изменил мир`);
  // what he has laid out on the map the council and «Моё дело» do not replace with another building; without it they offer theirs
  { const T = SIM.restore(w0), g = T._g.get(g0.id), kinds = () => SIM.chiefCan(T, T._a.get(me), g).filter(x => /^Затеять/.test(x.label)).map(x => x.k); g.wood = 0; const free = kinds(), k = ['thing', 'market', 'bath', 'tower', 'granary'].find(k => !free.includes(k) && SIM.heroRaise(T).common.kinds.some(x => x.k === k && !x.no) && SIM.raiseSpot(T, k, true));
    if (k) { const p = SIM.raiseSpot(T, k, true), r = order(T, { op: 'start', k, x: p.x, y: p.y, ang: p.angle }); if (r.ok && T.hero.build && !T.hero.build.begun) { C.held = (C.held || 0) + 1; const t0 = T.tick; assert.deepEqual(kinds(), [], `${seed}: «Моё дело» предлагает снять заложенное на карте`);
      for (let d = 0; d < 400 && T.hero.build && !T.hero.build.begun && T.hero.build.k === k && g.leader === me; d++) { g.wood = 0; for (const x of SIM.heroAsks(T).asks) { if (x.k === 'season' && x.t <= t0) { const o = x.opts.find(o => /^build/.test(o[0])); if (o) { C.old = (C.old || 0) + 1; queue(T, 'answer', { ask: x.id, opt: o[0] }); SIM.step(T); assert.ok(!T.hero.build || T.hero.build.k === k, `${seed}: старая карточка совета сняла заложенное на карте`); continue; } } else if (x.k === 'season') { C.council = (C.council || 0) + 1; assert.ok(!x.opts.some(o => /^build/.test(o[0]) && !/прежнее слово/.test(o[2])), `${seed}: совет сезона предлагает снять заложенное на карте`); } queue(T, 'answer', { ask: x.id, opt: x.def }); } SIM.step(T); }
      if (T.hero.build && !T.hero.build.begun) { assert.equal(T.hero.build.k, k); assert.ok(T.hero.build.at, `${seed}: место на карте пропало`); assert.ok(order(T, { op: 'stop' }).ok, `${seed}: своё слово не взять назад`); } } } }
  // everything, one after another
  for (const k of kinds) {
    if (!mine()) break; const g = G(); g.wood = Math.max(g.wood, 45); g.stone = Math.max(g.stone || 0, 14); g.wool = Math.max(g.wool || 0, 4); g.treasury = Math.max(g.treasury, g.members.length * 5);
    if (S.hero.build || !SIM.heroRaise(S).common.kinds.some(x => x.k === k && !x.no)) continue; const p = SIM.raiseSpot(S, k, true); if (!p) continue;
    const c = SIM.raiseCheck(S, k, p.x, p.y, p.angle, true), n0 = g.builds.length, r = order(S, { op: 'start', k, x: p.x, y: p.y, ang: p.angle }); assert.ok(r.ok, `${k}: ${r.why}`); assert.ok(r.said && !bad(r.said), r.said); if (r.tone === 0) continue;
    let n = 0, o; while (mine() && (o = SIM.heroRaise(S).common.order) && n++ < 330) { assert.ok(!bad(o.why), o.why); G().wood = Math.max(G().wood, 20); day(S); } if (!mine()) break;
    const b = G().builds.slice(n0).find(x => x.kind === k); if (!b || c.line) { C.raised[k] = (C.raised[k] || 0) + (b ? 1 : 0); if (!b) C.lost++; continue; }
    if (Math.hypot(b.x - p.x, b.y - p.y) > 0.01) { C.lost++; continue; } if (c.fell) C.fell++; C.raised[k] = (C.raised[k] || 0) + 1;
    const A = rect(b, b.footprint.width, b.footprint.depth); for (const h of G().houses) if (!h.ruined && h.built <= b.built) assert.ok(apart(A, rect(h, h.footprint?.width || 10, h.footprint?.depth || 10)), `${seed}: ${k} стоит на избе`);
    for (const q of G().builds) if (q !== b && q.state !== 'ruin' && q.footprint && !q.segments && q.kind !== 'bridge') assert.ok(apart(A, rect(q, q.footprint.width, q.footprint.depth)), `${seed}: ${k} стоит на «${q.kind}»`);
  }
  // a year and a half among it all
  for (let t = 0; t < 150 && mine(); t++) {
    const st = SIM.heroRaise(S).common.stands, all = st.flatMap(m => m.acts.map(x => ({ m, x }))); for (const m of st) assert.ok(typeof m.line === 'string' && !bad(m.line), `${m.k}: ${m.line}`); for (const { x } of all) { assert.ok(x.label && (x.no || x.sub) && !bad(x.label + x.sub + x.no), JSON.stringify(x)); if (x.no) C.no.add(x.no.replace(/\d+/g, 'N')); }
    if (t % 25 === 3) { const D = SIM.prepareDay(S); for (const pl of D.plans.values()) for (const v of pl.visits || []) C.visits[v.kind] = (C.visits[v.kind] || 0) + 1; }
    const free = all.filter(q => !q.x.no), q = free.sort((a, b) => (C.used[a.x.act] || 0) - (C.used[b.x.act] || 0))[0]; if (!q) { for (let j = 0; j < 4; j++) day(S); continue; }
    const T = SIM.restore(SIM.serialize(S)), r = order(S, { op: 'use', bid: q.m.bid, act: q.x.act, ...(q.x.to && { to: q.x.to }) }); SIM.step(T); if (!r.ok && q.x.to) { assert.ok(/не дома|не живёт|занят|некого/.test(r.why), r.why); C.gone = (C.gone || 0) + 1; continue; } if (!r.ok && /пустых ларей в деревне нет/.test(r.why)) { C.gone = (C.gone || 0) + 1; continue; } /* filled by the night before the order was heard */ assert.ok(r.ok, `${q.m.k}, ${q.x.label}: ${r.why}`); assert.ok(r.said && !bad(r.said), r.said); if (PRINT) console.log(`   ${q.m.word}: ${q.x.label} → ${r.said}`);
    C.used[q.x.act] = (C.used[q.x.act] || 0) + 1; if (!S._a.has(me)) break;
    const cost = +((/([\d,]+) мер[ау]? (?:каши|из общего)|([\d,]+) меры? из общего/.exec(q.x.sub) || [])[1] || 0), named = { bowl: 1, open: 0, fair: 4, gift: 3, judge: 2, fight: 2, settle: 0, sorry: 0, name: 0, guard: 0, stand: 0, dress: 0, cloth: 0 }, want = q.x.act in named ? named[q.x.act] : q.x.act === 'table' ? +/([\d,]+) мер/.exec(q.x.sub)[1].replace(',', '.') : null;
    if (want !== null) assert.ok(Math.abs(grain(T) - grain(S) - want) < 1.2, `${q.x.act}: ушло ${(grain(T) - grain(S)).toFixed(2)}, а сказано ${want}`);
    const again = mine() && SIM.heroRaise(S).common.stands.find(m => m.bid === q.m.bid)?.acts.find(y => y.act === q.x.act && y.to === q.x.to); if (again) assert.ok(again.no, `${q.x.act}: снова в тот же день`);
  }
  // the workings, each against a twin without it: what one heap gained another lost
  if (mine()) for (const k of ['smokehouse', 'loom']) {
    const g = G(), b = g.builds.find(x => x.kind === k && x.state !== 'ruin'); if (!b) continue; const W = SIM.restore(SIM.serialize(S)), U = SIM.restore(SIM.serialize(S)), w = W._g.get(g.id), u = U._g.get(g.id);
    for (const q of [w, u]) { q.freshFood = Math.min(q.treasury, 20); q.grain = Math.min(q.grain || 0, q.treasury - q.freshFood); q.wool = 6; q.wood = Math.max(q.wood, 20); } u.builds = u.builds.filter(x => x.id !== b.id); let done = 0;
    for (let j = 0; j < 31 && !done; j++) { const f = w.freshFood, c = w.curedFood || 0, wool = w.wool, cl = w.cloth || 0, uw = u.wool, uc = u.cloth || 0; SIM.step(W); SIM.step(U); if (W.tick % 30 !== 12 && W.tick % 30 !== 11) continue; if (k === 'smokehouse' && (w.curedFood || 0) > c + 1) { assert.ok(w.freshFood < f); done = 1; } if (k === 'loom' && w.wool < wool - 0.2) { const made = (w.cloth || 0) - cl - ((u.cloth || 0) - uc), took = (wool - w.wool) - (uw - u.wool); assert.ok(Math.abs(made - 2 * took) < 0.4, `ткань: из ${took.toFixed(2)} шерсти вышло ${made.toFixed(2)}`); done = 1; } }
    if (done) C[k] = (C[k] || 0) + 1;
  }
}
assert.ok(C.held && (C.council || C.old), 'стройка вождя перед советом не проверена'); console.log(`town: заложено на карте ${C.held}, советов при этом ${C.council}, старых карточек ${C.old || 0}; островов ${C.isles}; поставлено ${JSON.stringify(C.raised)}, в лесу ${C.fell}, не вышло ${C.lost}; дела ${JSON.stringify(C.used)}; просили ${[...C.asked].join(', ')}; визиты ${JSON.stringify(Object.fromEntries(['fair', 'crowd', 'barn', 'smoke', 'hall', 'holy', 'games', 'spin'].filter(k => C.visits[k]).map(k => [k, C.visits[k]])))}; не застали ${C.gone || 0}; отказов разных ${C.no.size}; прокопчено ${C.smokehouse || 0}, соткано ${C.loom || 0}`);
if (PRINT) console.log([...C.no].join('\n'));
assert.ok(C.isles && Object.keys(C.raised).length >= 14, 'мало что построено'); for (const k of ['bowl', 'table', 'fair', 'gift', 'judge', 'fight', 'guard']) assert.ok(C.used[k], `дело ${k} ни разу не вышло`); assert.ok(C.asked.size && C.no.size > 8);
