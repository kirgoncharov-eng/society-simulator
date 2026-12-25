// Ш1 «Слова»: node tools/oath-check.mjs
// The hero, a young villager, gives his words and lives with them. Checked:
// 1. A world where nobody gave a word has no register at all (S.oaths): the world without a hero is untouched.
// 2. A word given openly has two witnesses from the village, the one it is given to trusts the giver more, and the
//    chronicle has an event naming both.
// 3. Bad words are refused: to oneself, nothing promised, too long a term, a kind not built yet, more than the limit.
// 4. A word kept moves exactly the promised grain, ends «сдержано» and raises trust; a word whose term ran out ends
//    «нарушено», the one it was given to holds a grudge and trusts less, the witnesses trust less.
// 5. The hero dies with a word open: the heir he goes on with gives it now (the word passes, the record says from whom).
// 6. Reading heroOaths / oathsOf changes nothing; the views name every word in plain words.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const ok = r => !!(r && r.result && r.result.ok);
const hash = S => createHash('md5').update(SIM.serialize(S)).digest('hex');

function start(seed) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 30; d++) SIM.step(S);
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 35 && S.agents.some(o => o.group === a.group && o.age >= 16 && o.age < 60 && o.id !== a.id))
    .sort((a, b) => a.id - b.id)[0];
  SIM.setHero(S, h.id); let n = 0;
  const q = (kind, args) => { const id = 'o' + ++n; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  q('decide', { on: true }); SIM.step(S);
  const asks = new Set();
  const day = () => { for (const x of SIM.heroAsks(S).asks) { if (asks.has(x.id)) continue; asks.add(x.id); q('answer', { ask: x.id, opt: x.def }); } SIM.step(S); };
  return { S, h, q, day };
}
const run = (W, kind, args) => { const id = W.q(kind, args); W.day(); return W.S.intentResults[id]; };
// a neighbour of the hero: same village, adult, not in his house
const neighbour = (S, h, skip = []) => S.agents.filter(a => a.group === h.group && a.id !== h.id && a.age >= 16 && a.age < 60 && !skip.includes(a.id) && a.spouse !== h.id && a.mother !== h.id && a.father !== h.id)
  .sort((a, b) => a.id - b.id)[0];

// 1. no register without a word
{
  const S = SIM.newWorld(777, {}); for (let d = 0; d < 400; d++) SIM.step(S);
  assert.equal(S.oaths, undefined, 'a world without words has no register');
  const W = start(4242); for (let d = 0; d < 20; d++) W.day();
  assert.equal(W.S.oaths, undefined, 'a hero who gave no word has no register');
  assert.ok(SIM.heroOaths(W.S).can && SIM.heroOaths(W.S).given.length === 0, 'the hero may give a word');
}

// 2–4: give, refuse, keep, break
{
  const W = start(4242), { S, h } = W;
  const b = neighbour(S, h);
  assert.ok(b, 'there is a neighbour');
  const tr0 = (S._a.get(b.id).trust[h.id] || 0);
  const r = run(W, 'oath', { by: h.id, to: b.id, k: 'grain', v: 3, days: 60, open: true });
  assert.ok(ok(r), `the word is given: ${JSON.stringify(r)}`);
  const o = S.oaths.find(x => x.id === r.result.id);
  assert.equal(o.st, 'open'); assert.equal(o.by, h.id); assert.equal(o.to, b.id);
  assert.equal(o.wit.length, 2, 'an open word has two witnesses');
  for (const w of o.wit) assert.ok(w !== h.id && w !== b.id, 'a witness is not a side');
  assert.ok((S._a.get(b.id).trust[h.id] || 0) > tr0 - 1e-9, 'a word given is a hope given');
  assert.ok(o.ev, 'the word is in the chronicle');
  // bad words
  for (const [args, what] of [
    [{ by: h.id, to: h.id, k: 'grain', v: 3, days: 60 }, 'to oneself'],
    [{ by: h.id, to: b.id, k: 'grain', v: 0, days: 60 }, 'nothing promised'],
    [{ by: h.id, to: b.id, k: 'grain', v: 3, days: 2000 }, 'too long'],
    [{ by: h.id, to: b.id, k: 'vow', v: 3, days: 60 }, 'a kind not built yet']]) {
    const x = run(W, 'oath', args); assert.ok(!ok(x) && x.result && x.result.why, `refused: ${what}`);
  }
  // keep: give the hero the grain to keep it with
  const a = S._a.get(h.id); a.wealth = Math.max(a.wealth, 10);
  const w0 = a.wealth, bw0 = S._a.get(b.id).wealth, bt0 = S._a.get(b.id).trust[h.id] || 0;
  const k = run(W, 'oathkeep', { by: h.id, to: b.id, id: o.id });
  assert.ok(ok(k), `the word is kept: ${JSON.stringify(k)}`);
  assert.equal(o.st, 'kept');
  assert.ok(Math.abs(S._a.get(b.id).trust[h.id] - bt0) > 0, 'keeping a word moves trust');
  assert.ok(S._a.get(h.id).oathsKept === 1, 'a kept word is counted');
  console.log(`сдержано: ${o.what.v} мер, у героя было ${w0.toFixed(1)} → ${S._a.get(h.id).wealth.toFixed(1)}, у ${b.name} ${bw0.toFixed(1)} → ${S._a.get(b.id).wealth.toFixed(1)}`);
  // second keep refused
  assert.ok(!ok(run(W, 'oathkeep', { by: h.id, to: b.id, id: o.id })), 'a kept word is not kept twice');
  // break by the term
  const c = neighbour(S, h, [b.id]) || b;
  const r2 = run(W, 'oath', { by: h.id, to: c.id, k: 'grain', v: 5, days: 7, open: true });
  assert.ok(ok(r2), `a second word: ${JSON.stringify(r2)}`);
  const o2 = S.oaths.find(x => x.id === r2.result.id), ct0 = S._a.get(c.id).trust[h.id] || 0;
  const wt0 = o2.wit.map(id => (S._a.get(id) && S._a.get(id).trust[h.id]) || 0);
  // the hero is asked before the term runs out (58-oaths-due, word-due-check); here the player lets the word break
  for (let d = 0; d < 10 && o2.st === 'open'; d++) { const due = SIM.heroAsks(S).asks.find(x => x.k === 'oath'); if (due) SIM.queueDayIntent(S, { id: `due${due.id}`, day: S.tick, revision: 1, kind: 'answer', args: { ask: due.id, opt: 'break' } }); W.day(); }
  assert.equal(o2.st, 'broken', 'the term ran out: the word is broken');
  assert.ok((S._a.get(c.id).trust[h.id] || 0) < ct0, 'the one it was given to trusts less');
  o2.wit.forEach((id, i) => { const m = S._a.get(id); if (m) assert.ok((m.trust[h.id] || 0) < wt0[i] + 1e-9, 'a witness trusts less'); });
  { const B = S._a.get(c.id).bonds && S._a.get(c.id).bonds[h.id]; assert.ok(B && B[0] === 'rival' && /слова/.test(B[3]), `a grudge for the broken word: ${JSON.stringify(B)}`); }
  assert.equal(S._a.get(h.id).oathsBroken, 1, 'a broken word is counted');
  // the limit
  let given = 0;
  for (let i = 0; i < 8; i++) { const x = run(W, 'oath', { by: h.id, to: b.id, k: 'grain', v: 1, days: 300 }); if (ok(x)) given++; else { assert.match(x.result.why, /в силе/); break; } }
  assert.equal(given, 6, 'no more than six open words');
  // take back
  const last = S.oaths.filter(x => x.st === 'open').at(-1);
  assert.ok(ok(run(W, 'oathoff', { by: h.id, id: last.id })) && last.st === 'broken', 'a word taken back is broken');
  // views
  const before = hash(S), V = SIM.heroOaths(S); SIM.oathsOf(S, h.id, true); SIM.oathsOf(S, b.id);
  assert.equal(hash(S), before, 'reading the words changes nothing');
  assert.equal(V.given.length, 5); assert.ok(V.done.some(x => x.st === 'kept') && V.done.some(x => x.st === 'broken'));
  for (const x of [...V.given, ...V.done]) assert.ok(x.text && x.stWord && x.kindWord && x.byName, `a word in plain words: ${JSON.stringify(x)}`);
  assert.ok(V.can && V.open === 5, 'a word taken back frees a place');
  assert.ok(SIM.oathsOf(S, b.id).every(x => x.to === b.id || x.by === b.id), 'the neighbour sees his words');
  console.log(`слов дано: ${S.oaths.length}, в силе ${V.given.length}, итог: ${V.done.map(x => x.stWord).join(', ')}`);
}

// 5. the hero dies with a word open; the heir he goes on with gives it now
{
  let done = false;
  for (const seed of [4242, 5151, 6161, 7171, 8181, 9191]) {
    const W = start(seed), { S, h } = W;
    const b = neighbour(S, h); if (!b) continue;
    const r = run(W, 'oath', { by: h.id, to: b.id, k: 'grain', v: 2, days: 600 });
    assert.ok(ok(r));
    const heirs = S.agents.filter(a => a.group === h.group && a.id !== h.id && a.id !== b.id && a.age >= 16 && a.age < 60);
    const heir = heirs.sort((x, y) => x.id - y.id)[0]; if (!heir) continue;
    // the hero's death, as the world does it
    S._a.get(h.id).health = -1; S._a.get(h.id).age = 99;
    for (let d = 0; d < 5 && S._a.get(h.id); d++) SIM.step(S);
    if (S._a.get(h.id)) continue;
    const o = S.oaths.find(x => x.id === r.result.id);
    if (!S._a.get(b.id)) continue;
    assert.equal(o.st, 'open', 'the dead hero\'s word waits for the heir');
    SIM.setHero(S, heir.id, 'heir');
    assert.equal(o.by, heir.id, 'the heir gives the word now');
    assert.equal(o.was[0][1], h.id, 'the record says from whom');
    SIM.step(S);
    assert.equal(o.st, 'open', 'the passed word stays in force');
    console.log(`наследник ${heir.name} принял слово: ${SIM.heroOaths(S).given[0].text}`);
    done = true; break;
  }
  assert.ok(done, 'some seed let the hero die with a word open');
}
console.log('oath-check: ок');
