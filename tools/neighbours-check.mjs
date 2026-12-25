// «Соседи» (58-neighbours, 58-scenes-neighbours): node tools/neighbours-check.mjs [островов=3] [лет=8] [--print]
// 1. Every occasion opens by the command, every answer is carried out and does what it promises: grain goes from hand to
//    hand and none appears; who went to the building really builds there, and the house rises faster than without him;
//    while he is with one neighbour he can not go to another.
// 2. Years later it comes back, by name and for the right deed: the one he sat with sits with him; a sack in a hungry
//    year; an axe at his own frame; two enemies who have heard of the peace; the heir is told what his father did.
// 3. A friend to whom he did not come takes offence, one who did not wait for him does not; a foe can be reconciled.
// 4. In ordinary lives there are occasions every year, the texts are clean, and one who never goes is not asked more
//    often than before because of it. Reading the view changes nothing.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const num = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), N = num[0] || 3, YEARS = num[1] || 8, PRINT = process.argv.includes('--print');
const clean = (s, w) => { assert.ok(s && !/undefined|NaN|null|\[object|[{}<>|]|  |«»|\.\.|\?\.| ,/.test(s), `${w}: «${s}»`); return s; };
const copy = S => SIM.restore(SIM.serialize(S)); let cmd = 0;
const send = (S, kind, args) => { const id = `n${++cmd}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind}: команда не принята`); return id; };
const order = (S, kind, args) => { const id = send(S, kind, args); SIM.step(S); return S.intentResults[id].result; };
const open = S => { const sc = S.scenes && S.scenes.open.find(s => /^near\./.test(s.key)); return sc && { sc, x: SIM.heroAsks(S).asks.find(q => q.id === sc.ask) }; };
const text = (x, w) => { for (const t of [x.title, x.about, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) clean(t, w); for (const o of x.opts) for (const l of o[3] ? [...o[3].now, ...o[3].win, ...o[3].lose] : []) clean(l[0], w); };
// the rest of the village's questions are answered by default, so that they do not stand in the way
const quiet = (S, skip) => { for (const x of SIM.heroAsks(S).asks) if (x.id !== skip) send(S, 'answer', { ask: x.id, opt: x.def, keep: true }); };
const run = (S, days, stop) => { for (let d = 0; d < days && S.hero && !S.hero.dead; d++) { const q = open(S); if (stop && stop(S, q)) return true; quiet(S, stop && q && q.x && q.x.id); SIM.step(S); } return false; };
const seen = {}, count = k => { seen[k] = (seen[k] || 0) + 1; };

// a hero of a village where a house can be raised, in summer, with grain and timber of his own
function hero(seed) {
  const S = SIM.newWorld(seed, {}); while (S.tick < 520) SIM.step(S);
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 36 && S._g.get(a.group).leader !== a.id).sort((p, q) => S._g.get(q.group).members.length - S._g.get(p.group).members.length || p.id - q.id)[0];
  SIM.setHero(S, h.id); send(S, 'decide', { on: true }); SIM.step(S); return S;
}
const calm = S => { const a = S._a.get(S.hero.id); S.hero.asks = []; if (S.scenes) S.scenes.open = []; a.wealth = 14; S.hero.logs = 4; (a.xp ||= {}).build = 0.5; };
let played = 0, faster = 0, sites = 0; const isles = [];
for (let seed = 5000; isles.length < N && seed < 9000; seed += 77) {
  const S = hero(seed), a = S._a.get(S.hero.id), g = S._g.get(a.group); if (g.members.length < 12) continue;
  let fit = false; for (let d = 0; d < 700 && !fit && S._a.has(a.id); d++) { quiet(S); SIM.step(S); fit = g.site && g.site.kind === 'house' && g.site.prog < g.site.need * 0.3 && S.tick % 360 > 120 && S.tick % 360 < 260 && a.group === g.id && SIM.heroNear(S) && !SIM.tableOn(S) && !a.war; }
  if (!fit || !S._a.has(a.id)) continue; isles.push(S);
  for (const k of ['grief', 'build', 'court']) for (const foe of k === 'grief' ? [0, 1] : [0]) {
    const B = copy(S); calm(B); const o = SIM.nearStage(B, k); if (!o) continue; const m = B._a.get(o.w), w = `${seed}/${k}`;
    if (foe) { m.bonds ||= {}; m.bonds[a.id] = ['enemy', B.tick, 0.8, 'старая ссора']; } else m.trust[a.id] = 0.3;
    const V = SIM.heroNear(B).open[0]; assert.ok(V && V.id === o.id, `${w}: повода не видно`); clean(V.text, w); assert.equal(V.no, '', `${w}: идти нельзя: ${V.no}`);
    const mark = SIM.serialize(B); SIM.heroNear(B); SIM.heroChances(B); assert.equal(SIM.serialize(B), mark, 'чтение поводов изменило мир');
    assert.ok(SIM.heroChances(B).some(r => r.k === 'near'), `${w}: в «На уме» повода нет`);
    const r = order(B, 'near', { by: a.id, id: o.id }); assert.ok(r.ok, `${w}: ${r.why}`); const Q = open(B); assert.ok(Q && Q.sc.key === `near.${k}`, `${w}: сцена не открылась`); text(Q.x, w); assert.ok(Q.x.opts.length >= 3 && Q.x.opts.length <= 5, `${w}: ответов ${Q.x.opts.length}`);
    assert.equal(!!Q.x.opts.find(p => p[0] === 'd'), k === 'grief' ? !!foe : !!Q.x.opts.find(p => p[0] === 'd')); if (PRINT) console.log(`\n${Q.x.title}\n  ${Q.x.why.join('\n  ')}\n${Q.x.opts.map(p => `   > ${p[1]} — ${p[2]}`).join('\n')}`);
    const again = order(copy(B), 'near', { by: a.id, id: o.id }); assert.ok(!again.ok, `${w}: дважды в одну дверь`);
    const idle = copy(B); order(idle, 'answer', { ask: Q.x.id, opt: Q.x.def });
    for (const [opt, label] of Q.x.opts) {
      const C = copy(B), rr = order(C, 'answer', { ask: Q.x.id, opt }), at = `${w}:${opt}`; assert.ok(rr.ok, `${at}: ${rr.why || rr.said}`); clean(rr.said, at); played++; count(`${k}.${opt}`);
      const c = C._a.get(a.id), D = id => C._a.get(id).wealth - idle._a.get(id).wealth, loss = -D(a.id), sc = C.scenes.done.find(s => s.id === Q.sc.id), M = C.hero.near;
      const cost = { 'grief.b': 2.5, 'build.c': 2, 'court.a': 2, 'court.b': 2 }[`${k}.${opt}`] || 0; assert.ok(Math.abs(loss - cost) < 0.15, `${at} («${label}»): ушло ${loss.toFixed(2)} зерна вместо ${cost}`);
      if (['grief.b', 'court.b'].includes(`${k}.${opt}`)) assert.ok(Math.abs(D(o.w) - cost) < 0.15, `${at}: до соседа дошло ${D(o.w).toFixed(2)}`);
      if (k === 'build' && opt === 'b') { assert.ok(Math.abs(C.hero.logs - 1) < 0.01, 'брёвна не отданы'); assert.ok(C._g.get(g.id).wood - idle._g.get(g.id).wood >= 2.9, 'брёвна не дошли до стройки'); }
      if (sc.roll && sc.roll.win && (opt === 'd' && k === 'grief')) assert.ok(!(C._a.get(o.w).bonds || {})[a.id] || C._a.get(o.w).bonds[a.id][0] !== 'enemy', `${at}: помирились только на словах`);
      if (sc.roll && sc.roll.win && opt === 'a' && k === 'court') { assert.ok(M.mem[o.w] && M.mem[o.v] && M.peace, `${at}: мира не запомнили`); }
      const kept = { 'grief.a': 'sit', 'grief.b': 'loaf', 'build.a': 'built', 'build.b': 'logs', 'build.c': 'feed', 'court.b': 'paid', 'court.c': 'stood' }[`${k}.${opt}`]; if (kept) assert.equal((M.mem[o.w] || {}).did, kept, `${at}: добро не запомнили`);
      if (opt === 'a' && k !== 'court') { // he is busy there: he can not be in two places
        assert.ok(M.busy, `${at}: герой никуда не ушёл`); const days = M.busy.until - C.tick; assert.equal(days, k === 'build' ? 10 : 3, `${at}: занят ${days}`);
        const E = copy(C), e = SIM.nearStage(E, 'court'); E.hero.near.busy = M.busy; if (e) { const no = SIM.heroNear(E).open[0].no; assert.match(clean(no, at), /^вы ещё \d+ (день|дня|дней) (на срубе|в доме) у /); assert.ok(!order(E, 'near', { by: a.id, id: e.id }).ok, 'герой сразу в двух местах'); }
        if (k === 'build') { sites++; const st = C._g.get(g.id).site, I = copy(idle); let was = 0, d = 0; for (; d < 14 && C.hero.near.busy; d++) { quiet(C); quiet(I); SIM.step(C); SIM.step(I); if (C._a.get(a.id) && C._a.get(a.id).job === 'build') was++; }
          const p = W => { const s = W._g.get(g.id).site; return s && s.id === st.id ? s.prog + s.delivered.wood : 1e3; }; if (p(C) > p(I) + 0.5 || p(C) === 1e3) faster++; assert.ok(was >= Math.min(d, 9) - 2 || p(C) === 1e3, `${at}: на срубе он только ${was} дней из ${d}`); assert.ok(!C.hero.near.busy, `${at}: со стройки не отпустили`); }
      }
      if (opt === 'c' && k === 'grief' || opt === 'e') assert.ok(!M.busy, `${at}: занял героя`);
    }
  }
  // what comes back
  const back = (did, set, key, days) => {
    const C = copy(S); calm(C); const o = SIM.nearStage(C, 'grief'); if (!o) return null; const m = C._a.get(o.w), c = C._a.get(a.id), M = C.hero.near; if (key === 'near.hands' && C._g.get(g.id).leader === m.id) return null; M.open = []; // a chief does not go to another's frame
    M.mem = { [o.w]: { did, what: did === 'peace' ? 'Борисом' : 'умер муж', t: C.tick - 700 } }; m.trust[a.id] = 0.4; m.wealth = 12; if (m.bonds) delete m.bonds[a.id]; set(C, c, m, M); if (C.scenes) C.scenes.last = -1e9;
    const got = run(C, days, (Z, q) => { if (key === 'near.bread') Z._a.get(a.id).wealth = Math.min(1, Z._a.get(a.id).wealth); if (m.energy < 0.5) m.energy = 0.7; return q && q.sc.key === key; }); if (!got && key === 'near.hands' && !(C._g.get(g.id).site || {}).forH) return null; // the house was up before he came
    assert.ok(got, `${seed}: ${key} не случилось`);
    const Q = open(C); text(Q.x, key); assert.equal(Q.sc.cast.w, o.w, `${key}: пришёл не тот`); count(key); if (PRINT) console.log(`\n${Q.x.title}\n  ${Q.x.why.join('\n  ')}`);
    const idle = copy(C); SIM.step(idle); const R = {};
    for (const [opt] of Q.x.opts) { const E = copy(C), r = order(E, 'answer', { ask: Q.x.id, opt }); assert.ok(r.ok, `${key}:${opt}: ${r.why || r.said}`); clean(r.said, `${key}:${opt}`); played++; R[opt] = { E, d: id => E._a.get(id).wealth - idle._a.get(id).wealth, idle }; }
    return { Q, R, w: o.w };
  };
  for (const did of ['sit', 'dig', 'loaf', 'built', 'logs', 'paid', 'peace', 'stood']) { const q = back(did, C => SIM.nearStage(C, 'loss'), 'near.sit', 18); if (!q) break; assert.ok(q.Q.x.why.some(t => /^\d|^год|^недавно/.test(t) && /вы (сидели|копали|принесли|ставили|отдали|вернули|помирили|вступились)/.test(t)), `не сказано за что: ${q.Q.x.why.join('; ')}`); assert.ok(q.Q.x.why.some(t => /ваша мать/.test(t))); assert.ok(q.R.a.E.hero.near.mem[q.w].paid, 'вернул, а числится в долгу'); }
  { const q = back('built', () => {}, 'near.bread', 60); if (q) { const v = q.Q.sc.c.v; for (const o of ['a', 'b']) { assert.ok(Math.abs(q.R[o].d(a.id) - v) < 0.2 && Math.abs(q.R[o].d(q.w) + v) < 0.2, `мешок: пришло ${q.R[o].d(a.id).toFixed(2)}, ушло ${q.R[o].d(q.w).toFixed(2)} из ${v}`); } assert.ok(!q.R.b.E.hero.near.mem[q.w].paid && q.R.b.E.oaths.some(o => o.by === a.id && o.to === q.w && o.st === 'open'), 'взято в долг, а слова нет'); assert.ok(Math.abs(q.R.c.d(a.id)) < 0.1); } }
  { const q = back('logs', (C, c) => { const s = C._g.get(g.id).site; s.forH = c.spouse && c.sex === 'f' && C._a.get(c.spouse) && C._a.get(c.spouse).group === g.id ? c.spouse : c.id; s.prog = 1; }, 'near.hands', 40); if (q) { const E = q.R.a.E; assert.ok(E.hero.near.hand); let was = 0; for (let d = 0; d < 6; d++) { quiet(E); SIM.step(E); if (E._a.get(q.w) && E._a.get(q.w).job === 'build') was++; } assert.ok(was >= 4 || !E.hero.near.hand, `с топором пришёл, а на срубе ${was} дней`); } }
  { const q = back('built', (C, c, m, M) => { M.mem[m.id].t = C.tick - 20; const G = C._g.get(g.id), h = G.houses.find(x => x.owner && !x.ruined); if (G.site && G.site.forH === m.id) G.site.forH = null; h.owner = m.id; }, 'near.hearth', 12); if (q) { const R = q.R.a; assert.ok(R.E._a.get(a.id).status > R.idle._a.get(a.id).status + 0.3, 'почёта не прибавилось'); assert.ok(!R.E.hero.near.mem[q.w].paid, 'новоселье — ещё не возврат'); } }
  { const q = back('sit', (C, c, m, M) => { M.mem[m.id].t = C.tick - 340; }, 'near.year', 12); if (q) assert.ok(Math.abs(q.R.a.d(a.id) + 1) < 0.15 && Math.abs(q.R.a.d(q.w) - 1) < 0.15, 'хлеб на поминки не дошёл'); }
  { // two enemies come to the one who has made peace
    const C = copy(S); calm(C); const o = SIM.nearStage(C, 'court'), G = C._g.get(g.id); C.hero.near.open = []; if (o) { const V = G.members.map(id => C._a.get(id)).filter(m => m.age >= 18 && m.id !== a.id && m.id !== G.leader && !SIM.kin(m, C._a.get(a.id))); if (V.length > 1) { (V[0].bonds ||= {})[V[1].id] = ['enemy', C.tick, 1, 'не поделили межу']; C.hero.near.peace = { t: C.tick - 200, n: 1, w: 'Борис' }; for (const m of V.slice(2)) for (const id in m.bonds || {}) if (m.bonds[id][0] === 'enemy' || m.bonds[id][0] === 'rival') delete m.bonds[id];
      if (run(C, 120, (Z, q) => q && q.sc.key === 'near.judge')) { const Q = open(C); text(Q.x, 'near.judge'); count('near.judge'); for (const [opt] of Q.x.opts) { const E = copy(C), r = order(E, 'answer', { ask: Q.x.id, opt }); assert.ok(r.ok); clean(r.said, `judge:${opt}`); played++; const sc = E.scenes.done.find(s => s.id === Q.sc.id), b = (E._a.get(V[0].id).bonds || {})[V[1].id]; assert.equal(!!(b && b[0] === 'enemy'), !(sc.roll && sc.roll.win), `judge:${opt}: сказано одно, а между ними другое`); } } } }
  }
  for (const friend of [1, 0]) { // he did not come
    const C = copy(S); calm(C); const o = SIM.nearStage(C, 'grief'); if (!o) continue; const m = C._a.get(o.w); m.bonds ||= {}; delete m.bonds[a.id]; m.trust[a.id] = 0.1; if (friend) m.bonds[a.id] = ['friend', C.tick, 0.8, 'вместе росли'];
    run(C, 18, (Z, q) => false); if (!C._a.has(o.w) || C.hero.dead) continue; const miss = C.hero.near.miss.some(q => q.w === o.w); assert.equal(miss, !!friend, friend ? 'друг ждал зря и не обиделся' : 'обиделся тот, кто не ждал'); if (!friend) continue; count('miss'); const q0 = C.hero.near.miss.find(q => q.w === o.w); (C.scenes ||= { id: 0, last: -1e9, open: [], done: [], mem: {} }).mem[`p:near.reproach:${o.w}:${q0.t}`] = 1; // the die: this time he says it
    if (run(C, 80, (Z, q) => q && q.sc.key === 'near.reproach')) { const Q = open(C); text(Q.x, 'near.reproach'); count('near.reproach'); for (const [opt] of Q.x.opts) { const E = copy(C), r = order(E, 'answer', { ask: Q.x.id, opt }); assert.ok(r.ok); clean(r.said, `reproach:${opt}`); played++; } } }
  { // the heir
    const C = copy(S), o = SIM.nearStage(C, 'grief'); if (o) { C.hero.near.open = []; C.hero.near.mem = { [o.w]: { did: 'built', what: 'ставит избу', t: C.tick - 700 } }; const k = C.agents.find(q => q.group === g.id && q.age >= 16 && q.age < 30 && q.id !== a.id && q.id !== o.w); if (k) { k.father = a.sex === 'm' ? a.id : k.father; k.mother = a.sex === 'f' ? a.id : k.mother; SIM.setHero(C, k.id, 'heir'); const q = SIM.heroNear(C).mem.find(x => x.id === o.w); assert.ok(q, 'наследнику ничего не досталось'); assert.match(clean(q.said, 'наследник'), a.sex === 'f' ? /^ваша мать ставила избу вместе с / : /^ваш отец ставил избу вместе с /); count('heir'); } } }
}
assert.equal(isles.length, N, `островов со стройкой только ${isles.length}`); for (const k of ['grief.a', 'grief.b', 'grief.c', 'grief.d', 'build.a', 'build.b', 'build.c', 'build.d', 'build.e', 'court.a', 'court.b', 'court.c', 'court.d', 'court.e', 'near.sit', 'near.bread', 'near.hands', 'near.hearth', 'near.year', 'near.judge', 'near.reproach', 'miss', 'heir']) assert.ok(seen[k], `не проверено: ${k}`);
assert.ok(faster >= sites, `с героем изба встаёт быстрее только ${faster} раз из ${sites}`);

// ordinary lives: one who goes everywhere and one who never does
const T = { y: 0, occ: 0, went: 0, back: 0 }, stops = [0, 0];
for (let i = 0; i < N; i++) for (const goes of [1, 0]) {
  const S = hero(6000 + 77 * i), id = S.hero.id, t0 = S.tick, had = new Set(); let turn = i;
  while (S.tick < t0 + YEARS * 360 && !S.hero.dead && S.hero.id === id) {
    const V = SIM.heroNear(S), A = SIM.heroAsks(S).asks; for (const o of V ? V.open : []) if (!had.has(o.id)) { had.add(o.id); clean(o.text, `жизнь ${i}`); T.occ += goes; }
    if (goes && V && !A.length) { const o = V.open.find(q => !q.no); if (o) { send(S, 'near', { by: id, id: o.id }); T.went++; } }
    for (const x of A) { const q = S.scenes && S.scenes.open.find(s => s.ask === x.id), near = q && /^near\./.test(q.key); if (near) { text(x, q.key); if (!/^near\.(grief|build|court)$/.test(q.key)) T.back += goes; if (!goes) assert.equal(q.key, 'near.reproach', 'никуда не ходил, а ему вернули'); } send(S, 'answer', { ask: x.id, opt: near ? x.opts[turn++ % x.opts.length][0] : x.def, keep: true }); stops[goes]++; }
    SIM.step(S);
  }
  if (goes) T.y += (S.tick - t0) / 360;
}
assert.ok(T.occ >= T.y * 0.4, `поводов мало: ${T.occ} за ${T.y.toFixed(0)} лет`); assert.ok(T.back >= 1 || T.y < 20, 'за все эти годы никто ничего не вернул');
console.log(`neighbours: ${isles.length} островов, сыграно ответов ${played}; с героем изба встала быстрее ${faster} из ${sites}`);
console.log(`neighbours: ${T.y.toFixed(0)} лет обычной жизни: поводов ${T.occ}, сходил ${T.went}, вернулось ${T.back}`);
console.log('neighbours-check: ok');
