// «Чужая рука» (58-scenes-hand): what a village decides about other villages is decided by the hero who heads it.
// node tools/hand-check.mjs [жизней=24] [лет=6] [--say: показать карточки]
// 1. Every scene in several villages, for him and for her, every answer on a copy of the world: texts are filled, and what
//    the button says is what the world does (tribute, union, war, one village instead of two).
// 2. Lives of chiefs with any answers: no union, no lord, no revolt, no merging and no yoke that the hero has not answered for.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { availableParallelism } from 'node:os';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), NUM = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), LIVES = NUM[0] || 24, YEARS = NUM[1] || 6, SAY = process.argv.includes('--say');
const BAD = /undefined|NaN|\{|\}|(^|[\s«(—])\?|null|\[object/, ok = (t, at) => assert.ok(!BAD.test(t), `${at}: незаполненный текст «${t}»`);
const hp = (s, n) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % n; };
const lordOf = (S, g) => (S._g.get(g) || {}).lord || 0, ally = (S, a, b) => S.alliances.some(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)), hk = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const host = (S, a, b) => { for (const k in S.hostility) { const p = k.split(/\D+/).map(Number); if (p.includes(a) && p.includes(b)) return S.hostility[k]; } return 0; };

function stage(i) {
  const seed = 7100 + i * 37, S0 = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * [3, 5, 8, 12][i % 4]; d++) SIM.step(S0);
  const V = S0.groups.filter(g => g.home && !g.dead && g.members.length >= 5 && !g.monastery && S0._a.get(g.leader)).sort((p, q) => p.members.length - q.members.length), out = [];
  if (V.length < 3) return out;
  const base = SIM.serialize(S0), KINDS = ['under', 'more', 'free', 'ally', 'join', 'join2', 'yoke', 'over'];
  for (const kk of KINDS) {
    const k = kk.replace('2', ''), big = ['join2', 'yoke', 'over'].includes(kk), small = big ? V[V.length - 1] : V[0], S = SIM.restore(base), g = S._g.get(small.id), o = S._g.get((big ? V[0] : V[V.length - 1]).id);
    if (S._a.get(o.leader).name === S._a.get(g.leader).name) continue;
    SIM.setHero(S, g.leader); S.hero.decide = true; const a = S._a.get(g.leader), foe = V[1].id !== o.id && V[1].id !== g.id ? S._g.get(V[1].id) : null;
    g.lord = null; o.lord = null; g.treasury = Math.max(g.treasury, 30); o.treasury = Math.max(o.treasury, 40); a.wealth = Math.max(a.wealth, 20); S.alliances = i % 2 ? [] : S.alliances.filter(x => k !== 'ally' || !ally({ alliances: [x] }, g.id, o.id));
    if (kk === 'over' && i % 2) o.treasury = o.members.length * 2; // a hungry one: he may simply give them grain
    if (foe && i % 3) { S.hostility[hk(o.id, foe.id)] = 0.6; S.hostility[hk(g.id, foe.id)] = 0.5; }
    assert.ok(SIM.handStage(S, k, o.id), `${seed} ${kk}: час не настал`);
    const open = T => { for (const x of SIM.heroAsks(T).asks) { const sc = x.k === 'scene' && SIM.heroScenes(T).open.find(q => q.ask === x.id); if (sc && sc.key === 'hand.' + k) return { x, sc }; } return null; };
    let n = 0; while (!open(S) && n++ < 6) { for (const x of SIM.heroAsks(S).asks) SIM.queueDayIntent(S, { id: `w${n}:${x.id}`, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt: x.def } }); SIM.step(S); if (g.dead || g.leader !== a.id) break; }
    if (g.dead || g.leader !== a.id || !S._g.get(o.id) || o.dead) continue;
    const q = open(S); assert.ok(q, `${seed} ${kk}: сцена не пришла`);
    for (const t of [q.x.title, ...q.x.why, ...q.x.opts.flatMap(z => [z[1], z[2]])]) ok(t, `${seed} ${kk}`);
    const snap = SIM.serialize(S), card = { kk, title: q.x.title, why: q.x.why, plain: q.sc.plain || q.x.plain || '', opts: [] };
    for (const z of q.x.opts) for (let die = 0; die < 14; die++) {
      const T = SIM.restore(snap), w = open(T), G = T._g.get(g.id), O = T._g.get(o.id), b = { gt: G.treasury, ot: O.treasury, h: host(T, g.id, o.id), al: ally(T, g.id, o.id), n: G.members.length, on: O.members.length, w: T._a.get(a.id).wealth };
      if (die) { const key = `hand.${k}:${T.scenes.open.find(y => y.id === w.sc.id).t}:${z[0]}`; (T.drama || (T.drama = { n: {} })).n[key] = die; }
      SIM.queueDayIntent(T, { id: 'try', day: T.tick, revision: 1, kind: 'answer', args: { ask: w.x.id, opt: z[0] } }); SIM.step(T);
      const r = T.intentResults.try.result, done = SIM.heroScenes(T).done.find(y => y.id === w.sc.id), at = `${seed} ${kk}.${z[0]}`; if (!r.ok && O.dead) break;
      assert.ok(r.ok, `${at}: ${r.why}`); ok(r.said || '', at); const win = done.roll ? done.roll.win : null, id = `${z[0]}${win == null ? '' : win ? '+' : '-'}`; if (card.opts.some(c => c.id === id)) { if (win == null) break; continue; }
      card.opts.push({ id, label: z[1], then: z[2], said: r.said });
      const L = lordOf(T, g.id), A = ally(T, g.id, o.id), H = host(T, g.id, o.id), same = c => assert.ok(c, `${at}${win == null ? '' : win ? ' вышло' : ' не вышло'}: в мире не то, что на кнопке: ${JSON.stringify({ L, A, H, o: o.id, b, gt: G.treasury, ot: O.treasury, n: G.members.length, w: (T._a.get(a.id) || {}).wealth, ev: T.events.slice(0, 4).map(e => e.text) })}`);
      if (kk === 'under') { if (z[0] === 'a' || z[0] === 'b') { same(L === o.id); if (z[0] === 'b') same(G.treasury > b.gt || O.treasury < b.ot - 2); } else { same(!L); if (z[0] === 'c' && win) same(A); } }
      if (kk === 'more') { if (z[0] === 'd') { same(!L && H > 0.9 && !A); } else same(L === o.id); if (z[0] === 'a') same(G.treasury < b.gt - 1); if (z[0] === 'b') same(T._a.get(a.id).wealth < b.w - 1); }
      if (kk === 'free') same(z[0] === 'a' ? !L && H > 0.9 : z[0] === 'b' && win ? !L && A : L === o.id);
      if (kk === 'ally') same(z[0] === 'c' ? !A : A);
      if (kk === 'join') same(z[0] === 'a' ? T._a.get(a.id).group === o.id && !T.groups.some(x => x.id === g.id && x.members.length) : T._a.get(a.id).group === g.id);
      if (kk === 'join2') same(z[0] === 'a' ? G.members.length >= b.n + b.on - 2 && T._a.get(a.id).group === g.id : G.members.length <= b.n + 1 || !T.groups.includes(O));
      if (kk === 'over') { same(z[0] === 'a' ? lordOf(T, o.id) === g.id : !lordOf(T, o.id)); if (z[0] === 'b') same(A); if (z[0] === 'c') same(O.treasury > b.ot + 1); const w = ((T.hero.hand || {}).ward || {})[o.id]; same(z[0] === 'a' || z[0] === 'b' ? w > T.tick : !w); }
      if (kk === 'yoke') { same(z[0] === 'a' ? lordOf(T, o.id) === g.id : !lordOf(T, o.id)); if (z[0] === 'b') same(O.treasury < b.ot - 1); if (z[0] === 'c') same(H < 0.35); }
      if (win == null) break;
    }
    out.push(card);
  }
  return out;
}
// a chief's life: what the world has done to his village without his word
const FATE = /заключают союз|просит покровительства|сбрасывает власть|входит в состав|становится данником|идёт под руку|перестаёт платить/;
function live(i) {
  const seed = 9000 + i * 13, S = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * [2, 4, 7][i % 3]; d++) SIM.step(S);
  const g0 = S.groups.filter(x => x.home && !x.dead && x.members.length >= 5).sort((p, q) => p.members.length - q.members.length)[i % 3], R = { y: 0, asked: {}, bad: [], done: 0 }; if (!g0 || !S._a.get(g0.leader)) return R;
  SIM.setHero(S, g0.leader); S.hero.decide = true; let n = 0; const seen = new Set();
  for (let d = 0; d < 360 * YEARS; d++) {
    const a = S._a.get(S.hero.id); if (!a || S.hero.dead) break; const g = a.group && S._g.get(a.group), chief = g && g.home && g.leader === a.id; let hand = false;
    for (const x of SIM.heroAsks(S).asks) {
      const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(q => q.ask === x.id), h = sc && sc.key.startsWith('hand.'), ids = x.opts.map(o => o[0]), opt = h || sc ? ids[hp(`${seed}|${x.id}`, ids.length)] : x.def;
      if (h) { hand = true; if (!seen.has(x.id)) { seen.add(x.id); R.asked[sc.key] = (R.asked[sc.key] || 0) + 1; for (const t of [x.title, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) ok(t, `${seed} ${sc.key}`); } }
      SIM.queueDayIntent(S, { id: 'q' + ++n, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt } });
    }
    const e0 = S.evId, name = g && g.name; SIM.step(S); if (!chief) continue; R.y += 1 / 360;
    for (const e of S.events) { if (e.id <= e0) break; if (FATE.test(e.text) && e.text.includes(`«${name}»`)) { if (hand) R.done++; else R.bad.push(`${seed}, день ${S.tick}: ${e.text}`); } }
  }
  // what is done to a village by force, or by the others' own will, is not asked: a lord by conquest, a tributary that has thrown the hero off, a word given in the season's council or at the great circle
  return R;
}
if (process.send) process.on('disconnect', () => process.exit(0)).on('message', ([k, i]) => { try { process.send({ k, i, r: k === 's' ? stage(i) : live(i) }); } catch (e) { process.send({ err: e.stack }); } });
else {
  const J = [...Array.from({ length: 6 }, (_, i) => ['s', i]), ...Array.from({ length: LIVES }, (_, i) => ['l', i])], C = [], R = []; let next = 0, got = 0;
  await new Promise((end, bad) => { for (let w = 0; w < Math.min(J.length, Math.max(2, availableParallelism())); w++) { const p = fork(fileURLToPath(import.meta.url), process.argv.slice(2)), more = () => (next < J.length ? p.send(J[next++]) : p.kill());
    p.on('error', () => {}); p.on('message', m => { if (m.err) { p.kill(); return bad(new Error(m.err)); } (m.k === 's' ? C.push(...m.r) : R.push(m.r)); more(); if (++got === J.length) end(); }); p.on('exit', c => { if (c) bad(new Error(`код ${c}`)); }); more(); } }).catch(e => { console.error(e.message); process.exit(1); });
  const by = {}; for (const c of C) for (const o of c.opts) (by[c.kk] ||= {})[o.id] = (by[c.kk][o.id] || 0) + 1;
  for (const k in by) console.log(`  ${k}: ${Object.entries(by[k]).map(([o, n]) => `${o} ${n}`).join(', ')}`);
  if (SAY) { const shown = {}; for (const c of C) { if ((shown[c.kk] = (shown[c.kk] || 0) + 1) > 2) continue; console.log(`\n### ${c.title}\n  ${c.plain}\n${c.why.map(w => '  – ' + w).join('\n')}`); for (const o of c.opts) console.log(`  [${o.id}] ${o.label} — ${o.then}\n      → ${o.said}`); } }
  const y = R.reduce((s, r) => s + r.y, 0), asked = {}; for (const r of R) for (const k in r.asked) asked[k] = (asked[k] || 0) + r.asked[k];
  console.log(`hand: ${R.length} жизней вождём, ${Math.round(y)} лет; спросили ${JSON.stringify(asked)}, решений со словом героя ${R.reduce((s, r) => s + r.done, 0)}`);
  const bad = R.flatMap(r => r.bad); for (const b of bad.slice(0, 12)) console.log(`  без вопроса: ${b}`);
  for (const k of ['under', 'more', 'free', 'ally', 'join', 'join2', 'yoke', 'over']) assert.ok(by[k] && Object.keys(by[k]).length >= 2, `сцена ${k} не сыграна`);
  for (const [k, o] of [['under', 'c'], ['more', 'c'], ['free', 'b']]) assert.ok(by[k][o + '+'] && by[k][o + '-'], `${k}.${o}: видели только один исход`);
  if (LIVES >= 12) assert.ok(Object.keys(asked).length >= 2, 'в жизнях вождей эти вопросы не приходят');
  assert.deepEqual(bad.filter(b => !/становится данником/.test(b)), [], 'деревня героя решила без него');
  console.log('hand-check: ok');
}
