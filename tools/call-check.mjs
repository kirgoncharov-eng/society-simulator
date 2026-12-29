// «Позвать людей» (58-scenes-call): the chief of a full barn calls people, each comes with a good and a trouble.
// node tools/call-check.mjs [деревень=30] [--say: показать карточки]
// Every scene of the chain in several villages, for him and for her, every answer on a copy of the world: texts are filled,
// and what the button says is what the world does (who came, what left the store, who went back, who is angry).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { availableParallelism } from 'node:os';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), N = +(process.argv.slice(2).find(x => /^\d+$/.test(x)) || 60), SAY = process.argv.includes('--say');
const BAD = /undefined|NaN|\{|\}|(^|[\s«(—])\?|null|\[object/, ok = (t, at) => assert.ok(!BAD.test(t), `${at}: незаполненный текст «${t}»`);
const hk = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`), host = (S, a, b) => S.hostility[hk(a, b)] || 0;
const open = (S, key) => { for (const x of SIM.heroAsks(S).asks) { const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(q => q.ask === x.id); if (sc && (!key || sc.key === key)) return { x, sc }; } return null; };
let nq = 0; const put = (S, kind, args) => { const id = `q${++nq}`; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
const pass = (S, days, key) => { for (let d = 0; d < days; d++) { const q = open(S, key); if (q) return q; for (const x of SIM.heroAsks(S).asks) put(S, 'answer', { ask: x.id, opt: x.def }); SIM.step(S); if (S.hero.dead) return null; } return open(S, key); };
// what the button says will be, with the side of the die it fell on
const said = (o, win) => { const g = o[3] || {}; return [...(g.now || []), ...(win === '+' ? g.win || [] : win === '-' ? g.lose || [] : [])].map(p => p[0]); };
const num = (L, re) => { for (const t of L) { const m = re.exec(t); if (m) return +m[1].replace(',', '.'); } return null; };

function tryAll(S, q, at, card, seen) { // every answer, and both sides of every die
  const snap = SIM.serialize(S), out = {};
  // the same day with an answer that leaves the store alone: carts of the neighbours come and go too
  const Z = SIM.restore(snap), z = open(Z, q.sc.key); put(Z, 'answer', { ask: z.x.id, opt: q.sc.key === 'call.come' ? 'd' : q.sc.key === 'call.back' ? 'b' : z.x.def }); SIM.step(Z); const calm = Z._g.get(q.g).treasury;
  for (const o of q.x.opts) for (let die = 0; die < 16; die++) {
    const T = SIM.restore(snap), w = open(T, q.sc.key), g = T._g.get(q.g), b = { n: g.members.length, t: g.treasury, m: g.members.slice() }, raw = T.scenes.open.find(y => y.id === w.sc.id), c = raw.c;
    if (die) (T.drama || (T.drama = { n: {} })).n[`${q.sc.key}:${raw.t}:${o[0]}`] = die;
    const R = (T.hero.call.list || []).find(r => r.m === c.m), h0 = c.o ? host(T, c.g1, c.o) : 0, id = put(T, 'answer', { ask: w.x.id, opt: o[0] }); SIM.step(T);
    const r = T.intentResults[id].result, done = SIM.heroScenes(T).done.find(y => y.id === w.sc.id), win = done && done.roll ? (done.roll.win ? '+' : '-') : '', kk = o[0] + win; assert.ok(r.ok, `${at}.${o[0]}: ${r.why}`); ok(r.said || '', `${at}.${kk}`);
    if (out[kk]) { if (!win) break; continue; }
    out[kk] = T; (seen[q.sc.key] ||= {})[kk] = (seen[q.sc.key][kk] || 0) + 1; const B = said(o, win); for (const t of B) ok(t, `${at}.${kk}`); card.push(`${kk} ${o[1]} | ${o[2]} | ${o[3] && o[3].odds ? `[${o[3].odds}] ` : ''}${B.join('; ')} → ${r.said}`);
    const G = T._g.get(q.g), plus = num(B, /^\+(\d+) взросл/), minus = num(B, /из общего запаса −([\d,]+)/), gone = num(B, /^−(\d+) взросл/), born = G.members.filter(z => !b.m.includes(z)).length;
    if (plus != null) { const nn = B.filter(t => /^\+\d+ взросл/.test(t)).reduce((s, t) => s + +/\d+/.exec(t)[0], 0); assert.ok(born >= nn, `${at}.${kk}: обещано ${nn}, пришло ${born}`); }
    if (minus != null) assert.ok(Math.abs(calm - G.treasury - minus) < 6, `${at}.${kk}: из запаса обещано −${minus}, вышло ${calm - G.treasury}`);
    if (gone != null) assert.ok(R.fam.every(z => !G.members.includes(z)), `${at}.${kk}: обещано, что уйдут, а они здесь`);
    if (q.sc.key === 'call.back') { const H = host(T, c.g1, c.o); if (o[0] === 'b') assert.ok(H > h0 + 0.15, `${at}.b: обида соседей`); if (o[0] === 'a') assert.ok(H < h0 + 0.01, `${at}.a: заплатили, а обида растёт`); if (kk === 'c+' || o[0] === 'b' || o[0] === 'a') assert.ok(G.members.includes(c.m), `${at}.${kk}: остаются`); if (kk === 'c-') assert.ok(!G.members.includes(c.m), `${at}.c-: уходят`); }
    if (!win) break;
  }
  return out;
}
function stage(i) {
  const seed = 9100 + i * 41, seen = {}, cards = [], S0 = SIM.newWorld(seed, {}), tot = { can: 0, eight: 0, back: 0 };
  for (let d = 0; d < 360 * [2, 4, 6, 9][i % 4] + 100; d++) SIM.step(S0);
  const V = S0.groups.filter(g => g.home && !g.dead && g.members.length >= 4 && g.members.length < 14 && S0._a.get(g.leader)).sort((p, q) => p.members.length - q.members.length); if (V.length < 3) return { seen, cards, tot };
  const base = SIM.serialize(S0);
  for (const v of [V[0], V[1]]) {
    const S = SIM.restore(base), g = S._g.get(v.id), a = S._a.get(g.leader); SIM.setHero(S, a.id); S.hero.decide = true; g.treasury = Math.max(g.treasury, g.members.length * 20 + 40); a.wealth = Math.max(a.wealth, 20);
    const at = `${seed} «${g.name}»`, C = SIM.callCan(S, a, g); if (!C || !C.ok) { if (C) ok(C.why, at); continue; } tot.can++;
    const acts = SIM.heroAim(S, 'chief').acts, A = acts.find(x => x.cmd === 'call'); if (A) { tot.btn = (tot.btn || 0) + 1; ok(A.label, at); } else assert.ok(acts.length >= 3, `${at}: кнопки «Позвать людей» нет на карточке вождя`);
    if (g.members.length < 8 && SIM.elderCan(S)) { const E = SIM.heroAim(S, 'elder'); assert.ok(E.key === 'elder' && E.acts.some(x => x.cmd === 'call') && /восемь|8 взрослых/.test(E.note), `${at}: большая цель вождя не говорит, чего не хватает: ${E.note}`); ok(E.note, at); }
    const id = put(S, 'call', { by: a.id }); SIM.step(S); if (S.intentResults[id].result.why === 'звать сейчас некого') { tot.late = (tot.late || 0) + 1; continue; } /* the only family that would come changed its mind that very night */ assert.ok(S.intentResults[id].result.ok, `${at}: ${S.intentResults[id].result.why}`); assert.ok(!SIM.callCan(S, a, g).ok, `${at}: зовёт второй раз подряд`);
    const q = pass(S, 40, 'call.come'); if (!q || g.leader !== a.id) continue; q.g = g.id;
    const look = (q2, w) => { for (const t of [q2.x.title, q2.x.about || '', ...q2.x.why, ...q2.x.opts.flatMap(z => [z[1], z[2]])]) ok(t, `${w} ${q2.sc.key}`); const c = [`## ${q2.sc.key}: ${q2.x.title}`, `(${q2.x.about}) ${q2.x.why.join('; ')}`]; cards.push(c); return c; };
    const T = tryAll(S, q, `${at} call.come`, look(q, at), seen);
    for (const k of ['a', 'b', 'c']) {
      const W0 = T[k]; if (!W0) continue; const snap = SIM.serialize(W0), G0 = W0._g.get(g.id); if (g.members.length < 8 && G0.members.length >= 8) tot.eight++;
      for (const key of ['call.back', 'call.feud', 'call.proud', 'call.creed', 'call.tight']) {
        const W = SIM.restore(snap), L = W.hero.call.list; if (key === 'call.back') { const r = L.find(z => z.back) || L[0]; r.back = W.tick + 1; } else { const r = L.find(z => 'call.' + z.tr === key); if (!r) continue; for (const z of L) z.back = 0; r.sour = W.tick + 1; }
        const q2 = pass(W, 45, key); if (!q2 || W._g.get(g.id).leader !== a.id) continue; q2.g = g.id; tot[key] = (tot[key] || 0) + 1; tryAll(W, q2, `${at} ${key}`, look(q2, at), seen);
      }
    }
  }
  return { seen, cards, tot };
}
if (process.send) process.on('message', i => process.send({ i, r: stage(i) }));
else {
  const J = Math.max(1, Math.min(4, availableParallelism())), out = []; let nx = 0, bad = 0;
  await Promise.all(Array.from({ length: J }, () => new Promise((res, rej) => { const w = fork(fileURLToPath(import.meta.url), process.argv.slice(2)); const go = () => (nx < N ? w.send(nx++) : (w.kill(), res())); w.on('message', m => { out[m.i] = m.r; go(); }); w.on('error', rej); w.on('exit', c => { if (c) { bad++; res(); } }); go(); })));
  const seen = {}, tot = {}; for (const r of out.filter(Boolean)) { for (const k in r.seen) for (const o in r.seen[k]) (seen[k] ||= {})[o] = (seen[k][o] || 0) + r.seen[k][o]; for (const k in r.tot) tot[k] = (tot[k] || 0) + r.tot[k]; }
  if (SAY) { const had = {}; for (const c of out.filter(Boolean).flatMap(r => r.cards)) { const k = c[0].split(':')[0]; if ((had[k] = (had[k] || 0) + 1) <= 2) console.log(c.join('\n') + '\n'); } }
  console.log(`call: звать можно в ${tot.can} деревнях, взрослых стало восемь в ${tot.eight} случаях;`, JSON.stringify(tot)); for (const k in seen) console.log(' ', k, JSON.stringify(seen[k]));
  assert.equal(bad, 0);
  const WANT = { 'call.come': 'a b c d', 'call.back': 'a b c+ c- d', 'call.feud': 'a b c+ c- d', 'call.proud': 'a b+ b- c d', 'call.creed': 'a b+ b- c', 'call.tight': 'a b+ b- c d' };
  if (N >= 30) for (const k in WANT) for (const o of WANT[k].split(' ')) assert.ok((seen[k] || {})[o], `${k}: ответ «${o}» ни разу не сыгран`);
  console.log('call-check: ok');
}
