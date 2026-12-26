// «За морем» (58-sea, 58-scenes-sea): node tools/sea-check.mjs [островов=4] [плаваний=2] [--print]
// 1. Until the page opens the sea, the world is the same to the last letter; opening it changes nothing but the sea's own book.
// 2. The boat is built from the player's words: the fire, the boat, the crew, the way over. No help, no crew, no grain: said in words.
// 3. The other island is a world of its own: it is the same whether one looks at it twice or crosses twice; at home the days go
//    on while he is away; nobody is in two places, nobody and nothing appears from the air; who sails home with him lives there.
// 4. Every scene of the sea opens, every answer is carried out, the texts are clean. A saved voyage goes on as the unsaved one.
// 5. The page and the worker exchange the world without the pages of other islands (serializeDay + isleTexts): the same days.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const num = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), N = num[0] || 4, TRIPS = num[1] || 2, PRINT = process.argv.includes('--print');
const clean = (s, w) => { assert.ok(s && !/undefined|NaN|null|\[object|[{}<>|]|  |«»|\.\.|\?\.| ,|\d\.\d/.test(s), `${w}: «${s}»`); return s; };
const copy = S => SIM.restore(SIM.serialize(S)); let cmd = 0;
const send = (S, kind, args) => { const id = `n${++cmd}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind}: команда не принята`); return id; };
const order = (S, args) => { const id = send(S, 'sea', { by: S.hero.id, ...args }); SIM.step(S); return S.intentResults[id].result; };
const open = S => { const sc = S.scenes && S.scenes.open.find(s => /^(sea|voy|isle)\./.test(s.key)); return sc && { sc, x: SIM.heroAsks(S).asks.find(q => q.id === sc.ask) }; };
const quiet = (S, skip) => { for (const x of SIM.heroAsks(S).asks) if (x.id !== skip) send(S, 'answer', { ask: x.id, opt: x.def, keep: true }); };
const text = (x, w) => { for (const t of [x.title, x.about, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) clean(t, w); for (const o of x.opts) for (const l of o[3] ? [...o[3].now, ...(o[3].win || []), ...(o[3].lose || [])] : []) clean(l[0], w); };
// two worlds must be one to the last letter; if not, say where they part
const same = (A, B, w) => { const a = SIM.serialize(A), b = SIM.serialize(B); if (a === b) return; const at = (p, q, path) => { if (JSON.stringify(p) === JSON.stringify(q)) return ''; if (p && q && typeof p === 'object' && typeof q === 'object') for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) { const r = at(p[k], q[k], `${path}.${k}`); if (r) return r; } return `${path}: ${JSON.stringify(p)?.slice(0, 90)} ≠ ${JSON.stringify(q)?.slice(0, 90)}`; }; assert.fail(`${w} — ${at(JSON.parse(a), JSON.parse(b), '') || 'другой порядок'}`); };
const seen = {}, places = {}, went = {}; let answers = 0, given = 0, trips = 0, met = 0, came = 0, back = 0, paid = 0, isles = 0;
// goods and grain of all living people and houses' stores
const alive = S => S.agents.map(a => a.id).sort((p, q) => p - q), whole = S => { for (const g of S.groups) for (const id of g.members) assert.ok(S._a.has(id), `в деревне ${g.id} записан несуществующий ${id}`); assert.equal(new Set(S.agents.map(a => a.id)).size, S.agents.length, 'двое с одним номером'); for (const a of S.agents) if (a.group) assert.ok(S._g.get(a.group).members.includes(a.id), `${a.name} не в своей деревне`); };

function hero(seed) {
  const S = SIM.newWorld(seed, {}); while (S.tick < 360 * 2 + 200) SIM.step(S);
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 36 && S._g.get(a.group).leader !== a.id).sort((p, q) => S._g.get(q.group).members.length - S._g.get(p.group).members.length || p.id - q.id)[0];
  if (!h) return null; SIM.setHero(S, h.id); send(S, 'decide', { on: true }); SIM.step(S); return S;
}
// a scene stands open: every answer is tried on a copy, then one of them is taken
function scene(S, q, turn, w) {
  const { sc, x } = q, at = `${w}/${sc.key}`; assert.ok(x, `${at}: сцена без вопроса`); text(x, at); seen[sc.key] = (seen[sc.key] || 0) + 1; if (PRINT && seen[sc.key] === 1) console.log(`\n[${sc.key}] ${x.title}\n  ${x.why.join('\n  ')}\n${x.opts.map(o => `   ${o[0]}. ${o[1]} — ${o[2]}`).join('\n')}`);
  for (const [opt] of x.opts) { const C = copy(S), id = send(C, 'answer', { ask: x.id, opt }); SIM.step(C); const r = C.intentResults[id].result; assert.ok(r.ok, `${at}:${opt}: ${r.why || r.said}`); clean(r.said, `${at}:${opt}`); answers++; whole(C); if (PRINT && seen[sc.key] === 1) console.log(`   => ${opt}. ${r.said}`); }
  const o = x.opts[turn % x.opts.length][0], id = send(S, 'answer', { ask: x.id, opt: o }); SIM.step(S); return S.intentResults[id].result;
}
for (let seed = 5000; isles < N && seed < 9000; seed += 77) {
  const S0 = hero(seed); if (!S0) continue; let S = S0; const me = S.hero.id, w0 = `остров ${seed}`; isles++;
  { // 1: the same world with the book of the sea and without it
    const A = copy(S), B = copy(S); assert.ok(order(B, { op: 'open' }).ok, `${w0}: море не открылось`); SIM.step(A); assert.ok(B.sea && B.sea.isles.length, 'острова нет'); assert.ok(!A.sea, 'море открылось само');
    for (let d = 0; d < 45; d++) { quiet(A); quiet(B, (open(B) || {}).x && open(B).x.id); if (open(B)) break; SIM.step(A); SIM.step(B); }
    if (!open(B) && !B.sea.boat) { const X = JSON.parse(SIM.serialize(B)), Y = JSON.parse(SIM.serialize(A)); delete X.sea; for (const Z of [X, Y]) { delete Z.intentResults; delete Z.dayIntents; delete Z.scenes; if (Z.hero) for (const k of Object.keys(Z.hero)) if (!Y.hero || JSON.stringify(X.hero[k]) !== JSON.stringify(Y.hero[k])) delete Z.hero[k]; } assert.equal(JSON.stringify(X.agents), JSON.stringify(Y.agents), `${w0}: от открытого моря изменились люди`); assert.equal(X.rng, Y.rng, `${w0}: от открытого моря сдвинулся жребий мира`); }
    S = B; for (const q of SIM.heroAsks(S).asks) send(S, 'answer', { ask: q.id, opt: q.def, keep: true }); SIM.step(S);
  }
  if (!S.hero || S.hero.dead) { isles--; continue; }
  assert.match(clean(order(copy(S), { op: 'sail', v: 0 }).why || '', w0), /\S/); // no boat, no way
  SIM.seaStage(S, 'fire'); { const q = open(S); assert.ok(q && q.sc.key === 'sea.fire', `${w0}: огня не видно`); scene(S, q, 0, w0); assert.equal(S.sea.st, 'build', `${w0}: лодку не начали`); }
  { let d = 0; const p0 = S.sea.boat.p; while (S.sea.st === 'build' && d++ < 260) { quiet(S); SIM.step(S); if (!S.hero || S.hero.dead) break; } if (!S.hero || S.hero.dead) { isles--; continue; } assert.equal(S.sea.st, 'ready', `${w0}: лодка не построена за ${d} дней`); assert.ok(S.sea.boat.p > p0 && d > 12, `${w0}: лодка сделалась сама за ${d} дней`); }
  for (let trip = 0; trip < TRIPS && S.hero && !S.hero.dead; trip++) {
    const w = `${w0}, плавание ${trip + 1}`; let a = S._a.get(me); // a good day to leave: not in winter, the boat caulked
    for (let d = 0; d < 400 && S.hero && !S.hero.dead && (SIM.seaView(S).no && !/пар|од(ин|на|но|ной)|рук/.test(SIM.seaView(S).no) || SIM.seaView(S).wait); d++) { quiet(S); SIM.step(S); } if (!S.hero || S.hero.dead) break; a = S._a.get(me); a.wealth = Math.max(a.wealth, 26);
    const mates = SIM.seaMates(S, a); for (const m of mates) clean(m.why, w); for (const m of mates.filter(q => q.ok).slice(0, 3)) { const r = order(S, { op: 'crew', id: m.id }); if (r.ok && m.pay) paid++; }
    if (!SIM.seaView(S).crew.length) { const r = order(copy(S), { op: 'sail', v: 5 }); assert.ok(!r.ok, `${w}: уплыл один`); clean(r.why, w); break; }
    if (trip) { S.sea.isles[0].need = { v: 6, t: S.tick, until: S.tick + 100 }; given++; } // a word given to those who came for bread (58-sea-sails)
    const idle = copy(S), r = order(S, { op: 'sail', v: 12 }); SIM.step(idle); if (!r.ok) { clean(r.why, w); break; } trips++; const crew = S.sea.trip.crew.slice(); // (one of them may have left the village that very day)
    { const v = idle._a.get(me).wealth - S._a.get(me).wealth; assert.ok(v > 10.5 && v < 13.5 && Math.abs(S.sea.trip.grain - 12) < 0.01, `${w}: из дома ушло ${v.toFixed(1)} зерна, в лодке ${S.sea.trip.grain}`); }
    let turn = trip + isles, days = 0;
    while (S.hero && !S.hero.dead && S.sea.st !== 'landing' && days++ < 16) { const q = open(S); for (const id of [me, ...crew]) if (S._a.has(id)) assert.ok(S._a.get(id).sea, `${w}: ${S._a.get(id).name} и в море, и дома`); quiet(S, q && q.x && q.x.id); if (q) scene(S, q, turn++, w); else SIM.step(S); if (S.sea.st === 'ready' || S.sea.st === 'calm') break; }
    if (S.sea.st !== 'landing') { if (!S.hero || S.hero.dead) break; assert.fail(`${w}: не доплыли, ${S.sea.st}`); }
    // the crossing: twice the same; the home left behind is kept whole
    const A = SIM.seaCross(copy(S)), B = SIM.seaCross(copy(S)); assert.ok(A, `${w}: берега нет`); same(A, B, `${w}: два раза тот же берег разный`); const home = S, left = alive(home), T = SIM.seaCross(S); S = T; met++; whole(S); assert.ok(S.sea.guest && S.seed !== home.seed && S.hero.guest, `${w}: это тот же остров`);
    assert.ok(S.guests.length && S.guests.every(m => !S._a.has(m.id) || m.id < 0 || m.id === S.hero.id), `${w}: гость носит номер здешнего`);
    same(copy(S), S, `${w}: гостевой мир не сохраняется дословно`);
    let g0 = 0, stay = 0; while (S.sea.st !== 'leaving' && stay++ < 80) {
      const q = open(S); if (q) { scene(S, q, turn++, w); continue; } const V = SIM.seaView(S); clean(V.name, w); for (const p of V.places) { clean(p.text, w); places[p.k] = (places[p.k] || 0) + 1; assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `${w}: у места ${p.k} нет места`); }
      const p = V.left > 0 && [...V.places].sort((p, q) => (went[p.k] || 0) - (went[q.k] || 0))[0]; if (p) went[p.k] = (went[p.k] || 0) + 1; if (p) { g0++; if (g0 === 1) { const no = order(copy(S), { op: 'go', k: 'нет' }); assert.ok(!no.ok); clean(no.why, w); } const r = order(S, { op: 'go', k: p.k }); assert.ok(r.ok, `${w}: ${p.k}: ${r.why}`); assert.ok(open(S), `${w}: ${p.k}: никто не встретил`); } else assert.ok(order(S, { op: 'home' }).ok, `${w}: не отпускают`);
      if (stay === 5) { // the day of the worker: the world without the pages of other islands, the pages apart
        const X = copy(S); quiet(X); const R = SIM.restore(SIM.serializeDay(X)); SIM.isleKeep(SIM.isleTexts(X, new Set())); SIM.step(R); SIM.step(X); same(R, X, `${w}: у рабочего потока другой день`); }
    }
    assert.equal(S.sea.st, 'leaving', `${w}: не отплыл`); const folk = S.sea.folk.length, H1 = SIM.seaReturn(copy(S)), H = SIM.seaReturn(S); same(H1, H, `${w}: два раза одна дорога домой разная`); S = H; whole(S); assert.ok(!S.sea.guest && S.seed === seed && S.hero.id === me, `${w}: вернулся не туда`); assert.ok(alive(S).length > left.length * 0.6, `${w}: дома никого`);
    days = 0; while (S.hero && !S.hero.dead && S.sea.st === 'back' && days++ < 16) { const q = open(S); quiet(S, q && q.x && q.x.id); if (q) scene(S, q, turn++, w); else SIM.step(S); }
    if (!S.hero || S.hero.dead) break; { const q = open(S); assert.ok(q && q.sc.key === 'sea.home', `${w}: дома никто не встретил (${S.sea.st}, ${q && q.sc.key})`); const Q = scene(S, q, turn++, w); assert.ok(Q.ok); }
    back++; for (const id of [me, ...crew]) if (S._a.has(id)) assert.ok(!S._a.get(id).sea, `${w}: ${S._a.get(id).name} всё ещё в море`); const news = SIM.seaView(S).after; if (news) for (const n of news.news || []) clean(n.text, w);
    came += S.sea.after.came.length; assert.ok(S.sea.after.came.length <= folk, `${w}: приплыло больше, чем село`); for (const id of S.sea.after.came) { const m = S._a.get(id); if (m) assert.equal(m.group, S._a.get(me).group, `${w}: ${m.name} не поселился`); }
    { quiet(S); const X = copy(S); SIM.step(X); SIM.step(S); same(X, S, `${w}: после сохранения всё пошло иначе`); }
  }
}
if (given > 2) assert.ok(seen['isle.need'], 'обещанного хлеба никто не спросил');
assert.ok(met >= Math.ceil(isles * 0.6), `доплыли только ${met} раз с ${isles} островов`); assert.ok(back >= 1, 'никто не вернулся');
for (const k of ['sea.fire', 'isle.shore', 'isle.bye', 'sea.home']) assert.ok(seen[k], `сцены ${k} не было`); assert.ok(Object.keys(seen).filter(k => k.startsWith('isle.')).length >= 6, `на острове почти не к кому пойти: ${Object.keys(seen)}`);
console.log(`«За морем»: ${isles} островов, ${trips} отплытий, ${met} высадок, ${back} возвращений, с собой приплыли ${came}, за плату гребли ${paid}; ${answers} ответов проверено. Сцены: ${Object.entries(seen).map(([k, n]) => `${k} ${n}`).join(', ')}. Места: ${Object.keys(places).join(', ')}`);
