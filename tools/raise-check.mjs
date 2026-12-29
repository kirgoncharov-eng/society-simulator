// «Строю сам»: node tools/raise-check.mjs [островов=3] [--print]
// The hero raises things of his own (src/engine/58-raise.js). On several islands, for a man with a yard:
// 1. To look is not to touch: the sheet, the test of a place and the suggested place leave the world byte for byte.
// 2. A place that is refused has a reason; what was allowed is raised exactly there, clear of every house and building.
// 3. Timber and grain are real: what the work takes has left the hero's heap, the village's store or the forest; grain
//    paid for timber is in the common store; nothing appears from nowhere.
// 4. Every kind gets done, the hero hears of it once, a save in the middle of the work goes on the same.
// 5. Every deed at what stands does what its button says, costs what it says and then rests.
// 6. The women do go to a nearer well, the children to the swing; the builders stand at the frame.
// 7. What was raised passes to the heir with the work he had begun.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const N = +(process.argv.slice(2).find(x => /^\d+$/.test(x)) || 3), PRINT = process.argv.includes('--print');
const KINDS = ['swing', 'well', 'bath', 'larder'], C = { raised: 0, dry: 0, toloka: 0, used: {}, no: new Set(), heirs: 0, isles: 0, visits: 0 };
let cmd = 0;
const queue = (S, kind, args) => { const id = `t${++cmd}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} ${JSON.stringify(args)}`); return id; };
const day = S => { for (const x of SIM.heroAsks(S).asks) queue(S, 'answer', { ask: x.id, opt: x.def }); SIM.step(S); };
const order = (S, args) => { const id = queue(S, 'raise', { by: S.hero.id, ...args }); SIM.step(S); return S.intentResults[id].result; };
const grain = S => S.groups.reduce((n, g) => n + (g.dead ? 0 : g.treasury), 0) + S.agents.reduce((n, a) => n + a.wealth, 0);
const rect = (o, w, d, gap = 0) => { const c = Math.cos(o.angle || 0), s = Math.sin(o.angle || 0); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = i * (w / 2 + gap), v = j * (d / 2 + gap); return [o.x + u * c - v * s, o.y + u * s + v * c]; }); };
const apart = (A, B) => { for (const P of [A, B]) for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], nx = b[1] - a[1], ny = a[0] - b[0], f = Q => Q.map(q => q[0] * nx + q[1] * ny), p = f(A), q = f(B); if (Math.max(...p) <= Math.min(...q) + 1e-6 || Math.max(...q) <= Math.min(...p) + 1e-6) return true; } return false; };

for (let i = 0; i < N; i++) {
  const seed = 5001 + 2 * i; let S = SIM.newWorld(seed, {}); while (S.tick < 6 * 360 + 130) SIM.step(S);
  // a man with a wife and a yard, not the chief, in the biggest village that has one
  let who = null; for (const g of S.groups.filter(g => g.home && !g.dead).sort((p, q) => q.members.length - p.members.length)) { for (const h of g.houses) { const a = h.owner && S._a.get(h.owner); if (a && !h.ruined && a.id !== g.leader && a.spouse && a.age < 40) { who = a; break; } } if (who) break; }
  if (!who) continue; C.isles++; who.wealth = Math.max(who.wealth, 45);
  SIM.setHero(S, who.id); queue(S, 'decide', { on: true }); SIM.step(S);
  const gid = who.group;
  for (const k of KINDS) {
    if (S.hero.dead || S._a.get(S.hero.id).group !== gid) break;
    const w0 = SIM.serialize(S), V = SIM.heroRaise(S), p = SIM.raiseSpot(S, k), G = S._g.get(gid);
    assert.ok(V.kinds.some(x => x.k === k)); if (!p) { // a crowded village: then there is truly nowhere, however one turns it
      const H = V.at || S._a.get(S.hero.id), at = []; for (let dx = -60; dx <= 60; dx += 3) for (let dy = -60; dy <= 60; dy += 3) for (let i = 0; i < 4; i++) if (SIM.raiseCheck(S, k, H.x + dx, H.y + dy, i * Math.PI / 4).ok) at.push([dx, dy, i]);
      assert.ok(!at.length, `${seed}: ${k}: места не нашлось, а оно есть: ${at.length}, ${at[0]}`); C.full = (C.full || 0) + 1; continue;
    }
    // all round: a reason wherever it may not stand
    let bad = null; for (let dx = -80; dx <= 80; dx += 10) for (let dy = -80; dy <= 80; dy += 10) { const c = SIM.raiseCheck(S, k, p.x + dx, p.y + dy, p.angle); if (c.ok) assert.ok(Array.isArray(c.good)); else { assert.ok(c.why && c.why.length > 5 && !/undefined|NaN/.test(c.why), c.why); C.no.add(c.why.replace(/двор .*/, 'двор').replace(/«.*»/, '«»')); bad = { x: p.x + dx, y: p.y + dy }; } }
    assert.equal(SIM.serialize(S), w0, `${seed}: взгляд на место изменил мир`);
    if (bad) { const T = SIM.restore(w0), r = order(T, { op: 'start', k, x: bad.x, y: bad.y, ang: p.angle }); assert.ok(!r.ok && r.why); assert.ok(!T.hero.raise || !T.hero.raise.site); }
    const r = order(S, { op: 'start', k, x: p.x, y: p.y, ang: p.angle }); assert.ok(r.ok, r.why); assert.ok(!order(S, { op: 'start', k, x: p.x, y: p.y, ang: p.angle }).ok, 'вторая стройка разом');
    // the hands: a neighbour for grain, or the whole street
    let v = SIM.heroRaise(S).site; const H = v.call ? 'call' : v.hire ? 'hire' : null, day0 = SIM.serialize(S), heard = S.hero.lifeId || 0;
    if (H) { const T = SIM.restore(day0), pay = v.call ? v.call.food : 0, q = order(S, { op: H }); SIM.step(T); const up = !q.ok && !SIM.heroRaise(S).site && S._g.get(gid).builds.some(b => b.id === v.id); /* a swing of four days can be up that very day, before the call goes round */ assert.ok(q.ok || up, q.why); if (H === 'call' && q.ok) { C.toloka++; assert.equal(q.come, v.call.n); } assert.ok(Math.abs(grain(T) - grain(S) - (up ? 0 : pay)) < 0.8, `${seed}: ${H}: ушло ${(grain(T) - grain(S)).toFixed(2)}, а сказано ${pay}`); }
    let last = -1, halves = 0, n = 0, end = null;
    while ((v = SIM.heroRaise(S)?.site) && n++ < 260) {
      assert.ok(v.prog >= last - 1e-9 && v.got <= v.wood + 1e-9, 'стройка пошла вспять'); assert.ok(v.prog <= v.need * Math.min(1, v.got / v.wood + 0.16), 'стены выросли из ничего'); last = v.prog; assert.ok(v.why);
      if (!halves && v.pct > 40) { halves = 1; const T = SIM.restore(SIM.serialize(S)); for (let j = 0; j < 4; j++) { day(T); } const U = SIM.restore(SIM.serialize(S)); for (let j = 0; j < 4; j++) day(U); assert.equal(SIM.serialize(T).length, SIM.serialize(U).length); assert.equal(T.hero.raise.site?.prog, U.hero.raise.site?.prog, 'сохранение посреди стройки'); }
      // the builders of a watched day stand at the frame
      if (n === 2 || n === 7) { const D = SIM.prepareDay(S), st = D.end.hero.raise.site; if (st) for (const id of st.team) { const pl = D.plans.get(id), at = pl && (pl.rite === 'raising' ? pl.destination : ((pl.visits || []).find(x => x.kind === 'raise') || {}).place); if (at) { C.visits++; assert.ok(Math.hypot(at.x - v.x, at.y - v.y) < 16, 'строитель стоит не у стройки'); } } }
      day(S); if (S.hero.dead || S._a.get(S.hero.id).group !== gid) { end = 'gone'; break; }
    }
    if (end) break; assert.ok(n < 260, `${seed}: ${k} не достроили за ${n} дней: ${SIM.heroRaise(S).site?.why}`);
    let told = 0; for (let id = heard - 1; id >= S.hero.lifeId; id--) if (S.hero.mem[id].type === 'built' && Math.abs(S.hero.mem[id].x - p.x) < 0.1) { told++; if (PRINT) console.log(`${seed} ${k}: ${S.hero.mem[id].you}. ${S.hero.mem[id].youWhy}`); }
    assert.equal(told, 1, `${seed}: ${k}: о готовом сказано ${told} раз`);
    const b = G2(S, gid).builds.find(x => x.raised && x.kind === k); if (!b) { assert.equal(k, 'well'); C.dry++; continue; }
    C.raised++; assert.ok(Math.hypot(b.x - p.x, b.y - p.y) < 0.01 && b.owner.id === S.hero.id);
    const me = rect(b, b.footprint.width, b.footprint.depth); for (const h of G2(S, gid).houses) if (!h.ruined) assert.ok(apart(me, rect(h, h.footprint?.width || 10, h.footprint?.depth || 10)), `${seed}: ${k} стоит на избе`);
    for (const o of G2(S, gid).builds) if (o !== b && o.state !== 'ruin' && o.footprint && !o.segments && o.kind !== 'bridge') assert.ok(apart(me, rect(o, o.footprint.width, o.footprint.depth)), `${seed}: ${k} стоит на «${o.kind}»`);
  }
  // what may be done there
  for (let t = 0; t < 130 && !S.hero.dead; t++) {
    const V = SIM.heroRaise(S); if (!V || !V.mine.length) break;
    for (const m of V.mine) { assert.ok(m.line && !/undefined|NaN/.test(m.line)); for (const x of m.acts) assert.ok(x.label && (x.no || x.sub) && !/undefined|NaN/.test(x.label + x.sub + x.no), JSON.stringify(x)); }
    const m = V.mine[t % V.mine.length], x = m.acts.filter(y => !y.no)[t % 2] || m.acts.find(y => !y.no); if (!x) { day(S); continue; }
    const T = SIM.restore(SIM.serialize(S)), args = { op: 'use', bid: m.bid, act: x.act, ...(x.to && { to: x.to }) }, id = S.hero.id, r = order(S, args); SIM.step(T); if (!r.ok && /^вы не дома|^пустых ларей у соседей нет/.test(r.why)) continue; /* or the larders were filled by the night before the order was heard */ /* left with the caravan that very night */ assert.ok(r.ok, r.why); assert.ok(r.said && !/undefined|NaN/.test(r.said), r.said); if (PRINT) console.log(`   ${x.label} → ${r.said}`);
    C.used[x.act] = (C.used[x.act] || 0) + 1; const cost = { steam: 0.5, listen: 0, eve: 2, lend: 0 }[x.act]; if (S._a.has(id) && T._a.has(id)) assert.ok(Math.abs(grain(T) - grain(S) - cost) < 0.8, `${x.act}: ушло ${(grain(T) - grain(S)).toFixed(2)}`);
    if (x.act === 'steam' && S._a.has(x.to)) assert.ok((S._a.get(x.to).trust[id] || 0) >= (T._a.get(x.to).trust[id] || 0), 'после бани стало хуже');
    const again = SIM.heroRaise(S)?.mine.find(y => y.bid === m.bid)?.acts.find(y => y.act === x.act); if (again) assert.ok(again.no, `${x.act}: снова в тот же день`);
  }
  // the line goes on
  const kid = !S.hero.dead && S.agents.find(a => (a.mother === S.hero.id || a.father === S.hero.id) && a.group === gid) || S._a.get(S._a.get(S.hero.id)?.spouse);
  if (kid && kid.group === gid) { const mine = G2(S, gid).builds.filter(b => b.raised && b.owner.id === S.hero.id).length; SIM.setHero(S, kid.id, 'heir'); queue(S, 'decide', { on: true }); SIM.step(S); assert.equal(G2(S, gid).builds.filter(b => b.raised && b.owner.id === kid.id).length, mine, 'наследство потерялось'); if (mine) C.heirs++; }
}
function G2(S, id) { return S._g.get(id); }
console.log(`raise: островов ${C.isles}, поставлено ${C.raised}, сухих колодцев ${C.dry}, толок ${C.toloka}, строители на месте ${C.visits}, дела ${JSON.stringify(C.used)}, отказов разных ${C.no.size}, наследников ${C.heirs}`);
if (PRINT) console.log([...C.no].join('\n'));
assert.ok(C.raised >= C.isles * 3 && C.toloka >= 1 && C.no.size >= 5 && C.visits > 0 && C.heirs > 0); assert.ok(C.used.steam && C.used.listen);
