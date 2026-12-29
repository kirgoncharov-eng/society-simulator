// Ш7 «Сто камней»: node tools/stones-check.mjs [жизней] [лет]
// СПОЙЛЕР: the thread of the stones is told in src/engine/58-stones.js; this check prints only counts. Checked:
// 1. Lives with any answers: the steps come in their order and far apart, the number shown is the number that stands, it
//    moves only by the words that ended, every text is filled.
// 2. Every scene of the thread is staged from its own state for him and for her, every answer is tried on a copy of the
//    world; every ending is reached by some answer, and no answer breaks the thread.
// 3. A hero who wants to get to the end gets there within a line's time, not in the first years.
// 4. The page's view says only what the line knows; a world without a hero has no thread, and the thread throws no dice.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const BAD = /undefined|NaN|\{|\}|(^|[\s«(—])\?|null|\[object/;
const hp = (s, n) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % n; };
const heir = S => S.agents.filter(m => (m.mother === S.hero.id || m.father === S.hero.id) && m.age >= 16).sort((x, y) => y.age - x.age || x.id - y.id)[0];
const sceneAsk = S => { for (const x of SIM.heroAsks(S).asks) { const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id); if (sc) return { x, sc }; } return null; };
const filled = (x, at) => { for (const t of [x.title, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) assert.ok(!BAD.test(t), `${at}: незаполненный текст «${t}»`); };
let idn = 0;
const q = (S, kind, args) => { const id = 's' + ++idn; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
function start(seed, years, sex) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * years; d++) SIM.step(S);
  const L = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 36 && (!sex || a.sex === sex) && S._g.get(a.group).leader !== a.id && S._g.get(a.group).members.length >= 9).sort((a, b) => a.id - b.id);
  if (!L.length) return null;
  SIM.setHero(S, L[hp('h' + seed, L.length)].id); q(S, 'decide', { on: true }); SIM.step(S);
  return S;
}
// one line: the answers are any, or those of a hero who gives words and keeps them and follows the thread
function live(i, YEARS, keen) {
  const seed = 30000 + i * 1013, S = start(seed, [3, 8, 15][i % 3]); if (!S) return null;
  const t0 = S.tick, seen = new Set(), steps = [], texts = []; let lives = 1;
  const WANT = { 'stones.first': 'a', 'stones.again': 'b', 'stones.night': 'c', 'stones.told': 'a', 'stones.spade': 'a', 'stones.orphaned': 'a', 'stones.line': 'a', 'stones.judge': 'a', 'stones.last': 'a', 'stones.after': 'a', 'feast.boast': 'a', 'echo.doubt': 'a', 'oath.short': 'a' };
  while (S.tick < t0 + YEARS * 360) {
    if (S.hero.dead || !S._a.get(S.hero.id)) { const k = heir(S); if (!k) break; lives++; SIM.setHero(S, k.id, 'heir'); q(S, 'decide', { on: true }); SIM.step(S); continue; }
    const Z = S.stones, H = S._a.get(S.hero.id);
    for (const x of SIM.heroAsks(S).asks) {
      const k = `${S.hero.id}:${x.id}`; if (seen.has(k)) continue; seen.add(k);
      const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id), ids = x.opts.map(o => o[0]);
      let opt = ids[hp(seed + k, ids.length)];
      if (keen) opt = sc && ids.includes(WANT[sc.key]) ? WANT[sc.key] : x.def ?? opt;
      if (sc && sc.key.startsWith('stones.')) { filled(x, `${seed} ${sc.key}`); steps.push({ key: sc.key, t: S.tick, st: Z.st }); texts.push([sc.key, x.title, x.why.join('; '), x.opts.find(o => o[0] === opt)[1]]); }
      q(S, 'answer', { ask: x.id, opt });
    }
    if (keen && S.tick % 30 === 0) for (const o of S.oaths || []) if (o.by === H.id && o.st === 'open' && o.k !== 'silence' && H.wealth > (o.what.v || 0) + 2) q(S, 'command', { command: { k: 'oathkeep', by: H.id, id: o.id, oath: o.id, to: o.to } });
    SIM.step(S);
    const V = SIM.heroStones(S);
    if (V) { assert.ok(V.count == null || (V.count >= 80 && V.count <= 110), `${seed}: число камней ${V.count}`); assert.ok(!('keeper' in V) && !('n' in V), 'вид не говорит лишнего'); }
  }
  const Z = S.stones;
  for (let j = 1; j < steps.length; j++) if (!/after|fallen|judge|line|orphaned|last/.test(steps[j].key)) assert.ok(steps[j].t - steps[j - 1].t >= 40, `${seed}: ${steps[j].key} сразу за ${steps[j - 1].key}`);
  if (Z && Z.st < 8 && Z.hist.length < 24) assert.equal(Z.n, 95 + Z.hist.reduce((s, h) => s + h.d, 0), `${seed}: число сходится со словами`);
  assert.ok(steps.length <= YEARS * 1.5 + 4, `${seed}: нить не заполняет собой жизнь: ${steps.length}`);
  return { seed, yrs: (S.tick - t0) / 360, lives, steps, texts, st: Z ? Z.st : -1, end: Z && Z.end, endY: Z && Z.endT ? (Z.endT - t0) / 360 : null, moved: Z ? Z.hist.length : 0, sc: S.scenes ? S.scenes.id : 0 };
}
// every scene from its own state, every answer on a copy
function stage(i) {
  const sex = i % 2 ? 'f' : 'm', S0 = start(31000 + i * 1777, 12, sex); if (!S0) return { i, out: [] };
  for (let d = 0; d < 170; d++) { for (const x of SIM.heroAsks(S0).asks) q(S0, 'answer', { ask: x.id, opt: x.def }); SIM.step(S0); if (S0.hero.dead) return { i, out: [] }; }
  const base = SIM.serialize(S0), out = [], H = S0.hero.id, T = S0.tick;
  const other = S => S._g.get(S._a.get(H).group).members.map(id => S._a.get(id)).filter(m => m.id !== H && m.age >= 20)[0];
  const word = (S, by, d) => { const m = S._a.get(by); return { id: 1, by, d, name: m.name, sex: m.sex, text: 'отдать 4 меры зерна до г.20 · лето', ev: null, t: S.tick }; };
  const old = T - 2000, set = {
    'stones.first': Z => { Z.st = 0; }, 'stones.first#seen': Z => { Z.st = 0; Z.n = 94; },
    'stones.again': (Z, S) => { Z.st = 1; Z.seen = 97; Z.seenT = T - 300; Z.n = 98; const o = other(S); Z.hist = [{ t: T - 100, d: 1, id: 1, by: o.id, name: o.name, text: 'отдать 4 меры зерна' }]; },
    'stones.again#down': (Z, S) => { Z.st = 1; Z.seen = 97; Z.seenT = T - 300; Z.n = 96; Z.hist = [{ t: T - 100, d: -1, id: 1, by: H, name: S._a.get(H).name, text: 'отдать 4 меры зерна' }]; },
    'stones.again#same': Z => { Z.st = 1; Z.seen = 97; Z.seenT = T - 700; },
    'stones.night': Z => { Z.st = 2; Z.moved = T - 3; }, 'stones.told': Z => { Z.st = 3; }, 'stones.told#own': Z => { Z.st = 3; Z.by[H] = 2; Z.n = 99; },
    'stones.told#low': (Z, S) => { Z.st = 3; Z.hist = [{ t: T - 100, d: -1, id: 1, by: H, name: S._a.get(H).name, text: 'отдать 4 меры зерна' }]; },
    'stones.spade': Z => { Z.st = 4; }, 'stones.orphaned': (Z, S) => { Z.st = 4; const k = S.agents.find(m => m.age >= 25 && m.group && m.group !== S._a.get(H).group); Z.keeper = k ? k.id : -1; Z.goneT = T - 900; },
    'stones.line': (Z, S) => { Z.st = 5; Z.mine = other(S).id; Z.line.unshift(Z.mine); },
    'stones.judge': (Z, S) => { Z.st = 5; Z.mine = H; const o = other(S); Z.by[o.id] = 1; Z.judge = word(S, o.id, -1); },
    'stones.judge#self': (Z, S) => { Z.st = 5; Z.mine = H; Z.by[H] = 1; Z.judge = word(S, H, -1); },
    'stones.last': (Z, S) => { Z.st = 5; Z.mine = H; Z.n = 99; Z.hole = word(S, H, 1); },
    'stones.last#lie': (Z, S) => { Z.st = 5; Z.mine = H; Z.n = 99; Z.lies = 1; Z.lieOf = other(S).name; Z.hole = word(S, H, 1); },
    'stones.after': Z => { Z.st = 10; Z.n = 100; Z.end = 'hundred'; Z.endT = Z.t; }, 'stones.after#hole': Z => { Z.st = 10; Z.n = 99; Z.end = 'hole'; Z.endT = Z.t; },
    'stones.fallen': (Z, S) => { Z.st = 10; Z.n = 100; Z.lies = 1; Z.lieOf = other(S).name; Z.end = 'hundred'; Z.endT = Z.t; }, 'stones.public': Z => { Z.st = 8; }
  };
  for (const name in set) {
    const key = name.split('#')[0], S = SIM.restore(base), Z = S.stones; assert.ok(Z, 'нить начата');
    Object.assign(Z, { t: old, moved: old, q: [], judge: null, hole: null, by: {}, hist: [], tries: 0, end: null, after: null, seen: 97, seenT: old });
    S.scenes = { id: 0, last: -1e9, open: [], done: [], mem: {} }; S.hero.asks = []; S.hero.halts = [S.tick - 40]; S.hero.sides = []; // a quiet month behind him: the budget of stops is another check's matter (tempo-check)
    if (S.chron) S.chron.heavy = -1e9, S.chron.swan = null;
    set[name](Z, S); if (key === 'stones.orphaned' && Z.keeper < 0) continue;
    let got = null; for (let d = 0; d < 60 && !got; d++) { SIM.step(S); if (S.hero.dead) break; const f = sceneAsk(S); if (f) { if (f.sc.key === key) got = f; else for (const x of SIM.heroAsks(S).asks) q(S, 'answer', { ask: x.id, opt: x.def }); } }
    if (!got) { out.push({ name, sex, miss: 1 }); continue; }
    filled(got.x, name);
    const snap = SIM.serialize(S);
    for (const o of got.x.opts) {
      const C = SIM.restore(snap), n0 = C.stones.n, id = q(C, 'answer', { ask: got.x.id, opt: o[0] }); SIM.step(C);
      const r = C.intentResults[id].result; assert.ok(r.ok, `${name}.${o[0]}: ${r.why}`); assert.ok(r.said && !BAD.test(r.said), `${name}.${o[0]}: «${r.said}»`);
      const done = SIM.heroScenes(C).done[0]; for (let d = 0; d < 40; d++) SIM.step(C); SIM.restore(SIM.serialize(C));
      out.push({ name, key, sex, opt: o[0], win: done.roll ? done.roll.win : null, st: C.stones.st, end: C.stones.end, dn: C.stones.n - n0, title: got.x.title, why: got.x.why.join('; '), label: o[1], then: o[2], said: r.said });
    }
  }
  return { i, out };
}
if (process.send) process.on('message', ([k, i, y, keen]) => { try { process.send({ k, i, r: k === 'stage' ? stage(i) : live(i, y, keen) }); } catch (e) { process.send({ err: e.stack }); } });
else {
  const NUM = process.argv.slice(2).filter(x => /^\d+$/.test(x)), LIVES = +(NUM[0] || 8), YEARS = +(NUM[1] || 24);
  const jobs = [...Array(6).keys()].map(i => ['stage', i]).concat([...Array(LIVES).keys()].flatMap(i => [['live', i, YEARS, false], ['live', i, YEARS, true]])), R = []; let next = 0;
  await new Promise((end, bad) => { for (let w = 0; w < Math.max(2, availableParallelism()); w++) {
    const p = fork(fileURLToPath(import.meta.url)); let cur; const more = () => (next < jobs.length ? p.send(cur = jobs[next++]) : p.kill());
    p.on('message', m => { if (m.err) { p.kill(); return bad(new Error(m.err)); } R.push({ job: cur, r: m.r }); if (R.length === jobs.length) end(); more(); });
    p.on('exit', c => { if (c) bad(new Error(`оборвалось: код ${c}`)); }); more(); } }).catch(e => { console.error(e.message); process.exit(1); });
  const st = R.filter(x => x.job[0] === 'stage').flatMap(x => x.r.out), any = R.filter(x => x.job[0] === 'live' && !x.job[3] && x.r).map(x => x.r), keen = R.filter(x => x.job[0] === 'live' && x.job[3] && x.r).map(x => x.r);
  const show = (n, L) => console.log(`${n}: ${L.map(r => `${r.seed}: ${r.yrs.toFixed(0)} лет, жизней ${r.lives}, шагов ${r.steps.length}, ступень ${r.st}${r.end ? `, конец на ${r.endY.toFixed(0)}-й год` : ''}`).join(' · ')}`);
  show('Любые ответы', any); show('Идущий до конца', keen);
  const rep = process.argv.find(x => x.startsWith('--spoilers=')); // to be read by those who write the game, not by its player
  if (rep) writeFileSync(rep.slice(11), st.map(e => (e.miss ? `${e.name} (${e.sex}): не пришла` : `${e.name} (${e.sex}) ${e.opt} ${e.win ?? ''} → ${e.st} ${e.end || ''} ${e.dn}\n  ${e.title} — ${e.why}\n  [${e.label}] ${e.then}\n  ${e.said}`)).join('\n') + '\n\n' + any.concat(keen).map(r => r.seed + '\n' + r.steps.map((s, j) => `  г.${(s.t / 360).toFixed(1)} ${r.texts[j].join(' | ')}`).join('\n')).join('\n') + '\n');
  const names = [...new Set(st.map(e => e.name))];
  for (const n of names) for (const sex of ['m', 'f']) assert.ok(st.some(e => e.name === n && e.sex === sex && !e.miss), `${n} (${sex}): сцена приходит из своего состояния`);
  assert.equal(new Set(names.map(n => n.split('#')[0])).size, 12, 'поставлены все двенадцать сцен');
  const ends = new Set(st.map(e => e.end).filter(Boolean)); for (const e of ['hundred', 'hole', 'public', 'heap', 'lost']) assert.ok(ends.has(e), `исход ${e} достижим`);
  assert.ok(any.some(r => r.steps.length >= 2) && any.reduce((s, r) => s + r.steps.length, 0) / any.length >= 2, 'нить приходит и к тому, кто её не ищет');
  const fin = keen.filter(r => r.end === 'hundred'); assert.ok(fin.length >= keen.length / 4, `идущий до конца доходит: ${fin.length} из ${keen.length}`);
  assert.ok(fin.every(r => r.endY >= 4), 'не в первые годы');
  const W = SIM.newWorld(4242, {}); for (let d = 0; d < 400; d++) SIM.step(W); assert.equal(W.stones, undefined, 'без героя нити нет');
  console.log('stones-check: ок');
}
