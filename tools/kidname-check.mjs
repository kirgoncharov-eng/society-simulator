// «Имя ребёнка» (docs/HERO.md): node tools/kidname-check.mjs [миров=4] [лет=17]
// A parent of small children decides for himself on N islands; the lives are played with the answers the game would take.
// 1. Every small child of his has a name from the first day, nobody of the village and no brother or sister bears it;
//    without a hero, or with one who only looks, no child of the world has a name.
// 2. A birth offers other names; the choice is taken once, within two months, only from those offered; a name let to a
//    friend makes him closer, and nothing else in the world moves: the world's own chance goes on as with the first name.
// 3. The illness, the page of the hero's memory and the grown man are called by that name; at fifteen he is told of once.
import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const NW = +(process.argv[2] || 4), NY = +(process.argv[3] || 17), SEEDS = [5000, 9001, 12919, 20838, 28757, 3141, 4242, 8888];
const C = { births: 0, friend: 0, dead: 0, own: 0, grown: 0, ill: 0 };
// NW islands at least, and one more each time there was too little to judge by (a life may bring few children)
const enough = () => C.births >= 5 && C.friend >= 2 && C.own >= 1 && C.grown >= 2 && C.ill >= 3;
const mine = (S, id) => S.kids.filter(k => k.mo === id || k.fa === id);
for (const [n0, seed] of SEEDS.entries()) {
  if (n0 >= NW && enough()) break;
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 400; d++) SIM.step(S);
  assert.ok(S.kids.every(k => !k.name), `${seed}: без героя у детей мира нет имён`);
  const n = new Map(); for (const k of S.kids) for (const p of [k.mo, k.fa]) if (p) n.set(p, (n.get(p) || 0) + 1);
  const c = [...n.entries()].map(([id, v]) => [S._a.get(id), v]).filter(([a]) => a && a.group && S._g.get(a.group)?.home && a.age < 32).sort((p, q) => q[1] - p[1] || p[0].id - q[0].id)[0]; if (!c) continue;
  const a = c[0], id = a.id; let i = 0; SIM.setHero(S, id); SIM.step(S); SIM.step(S);
  assert.ok(S.kids.every(k => !k.name), `${seed}: герой, который только смотрит, имён не даёт`);
  const q = (W, kind, args) => { const x = 'n' + ++i; assert.ok(SIM.queueDayIntent(W, { id: x, day: W.tick, revision: 1, kind, args }), `${kind} не принят`); return x; };
  q(S, 'decide', { on: true }); SIM.step(S); SIM.step(S);
  const seen = new Set(), pages = new Set(Object.keys(S.hero.mem || {})), called = new Map(), told = new Set();
  while (S.tick < 400 + 360 * NY && !S.hero.dead && S.hero.id === id) {
    for (const x of SIM.heroAsks(S).asks) if (!seen.has(x.id)) {
      seen.add(x.id);
      if (x.k === 'kid') { C.ill++; const k = S.kids.find(k => k.ill && k.ill.n === x.ill); assert.ok(x.title.includes(` ${k.name},`), `${seed}: хворь без имени: ${x.title}`); }
      q(S, 'answer', { ask: x.id, opt: x.k === 'kid' ? x.opts[0][0] : x.def });
    }
    SIM.step(S); if (S.hero.dead) break;
    const K = mine(S, id), g = S._g.get(S._a.get(id)?.group);
    for (const k of K) { assert.ok(k.name, `${seed}, день ${S.tick}: ребёнок героя без имени`); if (!called.has(k)) called.set(k, k.name); }
    assert.equal(new Set(K.map(k => k.name)).size, K.length, `${seed}: два ребёнка с одним именем`);
    for (const p of Object.keys(S.hero.mem || {})) {
      if (+p >= 0 || pages.has(p)) continue; pages.add(p); const e = S.hero.mem[p];
      if (e.type === 'grown') { const o = S._a.get(e.who[0]); assert.ok(e.you.includes(o.name) && e.text.includes(o.name) && !told.has(o.id), `${seed}: ${e.you}`); told.add(o.id); C.grown++; }
      if (!e.born) continue;
      const k = S.kids.find(k => k.t === e.born[0] && k.mo === e.born[1]), N = SIM.kidNames(S, k); C.births++;
      assert.equal(N[0].nm, k.name); assert.ok(N.length >= 2, `${seed}: выбрать не из чего`); assert.equal(new Set(N.map(x => x.nm)).size, N.length, `${seed}: ${N.map(x => x.nm)}`);
      assert.ok(e.text.endsWith(` ${k.name}`) && e.you && !e.you.includes(S._a.get(id).name), `${seed}: ${e.text} / ${e.you}`);
      for (const x of N.slice(1)) if (!x.for && g) assert.ok(!g.members.some(m => S._a.get(m)?.name === x.nm), `${seed}: «${x.nm}» уже есть в деревне`);
      const x = N[1 + C.births % (N.length - 1)], by = x.by && S._a.get(x.by), t0 = by ? by.trust[id] || 0 : 0, args = nm => ({ by: id, t: k.t, mo: k.mo, nm });
      // the same world where the first name stays
      const T = SIM.restore(SIM.serialize(S)), U = SIM.restore(SIM.serialize(S)), own = N.find(x => !x.by && !x.for && x !== N[0]);
      const bad = q(T, 'name', args('Чужой')), take = own && q(U, 'name', args(own.nm)); for (let d = 0; d < 40; d++) { SIM.step(T); SIM.step(U); }
      assert.equal(T.intentResults[bad].result.ok, false, 'имя не из предложенных принято');
      if (own) { assert.ok(U.intentResults[take].result.ok); assert.equal(T.rng, U.rng, `${seed}: имя сдвинуло жребий мира`); assert.equal(T.agents.length, U.agents.length); }
      const ok = q(S, 'name', args(x.nm)); SIM.step(S); assert.ok(S.intentResults[ok].result.ok, S.intentResults[ok].result.why); assert.equal(k.name, x.nm); called.set(k, x.nm); C[x.by ? 'friend' : x.for ? 'dead' : 'own']++;
      if (by && S._a.has(by.id)) assert.ok((by.trust[id] || 0) > t0 + 0.05 || by.trust[id] > 0.95, `${seed}: ${by.name} не стал ближе: ${t0} → ${by.trust[id]}`);
      const two = q(S, 'name', args(N[0].nm)); SIM.step(S); assert.equal(S.intentResults[two].result.ok, false, 'имя дано дважды');
    }
    for (const [k, nm] of called) if (!S.kids.includes(k)) { called.delete(k); const o = S.agents.find(o => o.bornT === k.t && (o.mother === k.mo || o.father === k.fa || o.raisedBy === id)); if (o && !k.tale) assert.equal(o.name, nm, `${seed}: вырос под другим именем: ${nm} → ${o.name}`); }
  }
}
console.log(`kidname: рождений ${C.births} (имя дал друг ${C.friend}, в честь умершего ${C.dead}, сами ${C.own}), болезней ${C.ill}, выросли ${C.grown}`);
assert.ok(enough(), 'мало случаев, чтобы проверить');
console.log('kidname-check ok');
