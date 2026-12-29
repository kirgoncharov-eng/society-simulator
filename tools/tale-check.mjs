// Ш8 «Сказы»: node tools/tale-check.mjs [жизней] [лет] [обходов] [--only=тать,...] [--report=путь.md]
// 1. Walks: every tale is begun from a living world with every truth it may have, and every answer of every stage is
//    walked on a copy of the world, a throw both ways, to the end: the answers are carried out, the texts are filled for
//    him and for her, every stage and every end is reached, and none of them hangs.
// 2. Without the hero: the same tales left without an answer and the tales of other villages come to an end by themselves.
// 3. Lives with any answers: tales come, not too often and never two of a kind at once; they end; the chronicle names them.
// 4. The page's view does not tell the truth of a tale before its time; a world without a hero has no tales; a tale throws
//    no dice of the world (S.rng) when it walks.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const BAD = /undefined|NaN|\{|\}|(^|[\s«(—])\?|null|\[object|\(а\)/;
const hp = (s, n) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % n; };
const heir = S => S.agents.filter(m => (m.mother === S.hero.id || m.father === S.hero.id) && m.age >= 16).sort((x, y) => y.age - x.age || x.id - y.id)[0];
const ok = (t, at) => assert.ok(t && !BAD.test(t), `${at}: незаполненный текст «${t}»`);
let idn = 0;
const q = (S, kind, args) => { const id = 't' + ++idn; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
const arg = n => { const a = process.argv.find(x => x.startsWith(`--${n}=`)); return a && a.slice(n.length + 3); };
function start(seed, years, sex, single, feud) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * years; d++) SIM.step(S);
  const L = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 40 && (!sex || a.sex === sex) && S._g.get(a.group).leader !== a.id && S._g.get(a.group).members.length >= 9).sort((a, b) => a.id - b.id);
  if (feud) for (let d = 0; d < 360 * 6; d += 20) { // and some, one from a village where two yards that do not speak have grown children (1), or where one of the two is the hero's own (2)
    const snap = SIM.serialize(S);
    for (const g of S.groups.filter(g => g.home && !g.dead && g.members.length >= 8)) {
      const M = S.agents.filter(m => m.group === g.id && m.sex === sex && m.age >= 25 && m.age < 58 && g.leader !== m.id && (feud < 2 || S.agents.some(k => (k.mother === m.id || k.father === m.id) && k.group === g.id && k.age >= 18 && !k.spouse)));
      for (const m of feud < 2 ? M.slice(0, 1) : M) { const C = SIM.restore(snap); SIM.setHero(C, m.id); q(C, 'decide', { on: true }); SIM.step(C); const can = SIM.taleCan(C, 'feud'); if (can && (feud < 2 ? can.c.b : can.c.own)) return C; }
    }
    for (let k = 0; k < 20; k++) SIM.step(S);
  }
  if (!L.length) return null;
  // some walks need a hero without a mate, in a village where someone was widowed not long ago
  const suits = () => { for (const w of S.agents) if (w.widowT && S.tick - w.widowT < 60 && !w.spouse && w.age < 55 && w.group && S._g.get(w.group).home && S._g.get(w.group).members.length >= 8) {
    const m = S.agents.find(m => m.group === w.group && m.sex !== w.sex && !m.spouse && !m.vow && m.age >= 18 && m.age < 55 && Math.abs(m.age - w.age) <= 18 && !SIM.kin(m, w) && S._g.get(m.group).leader !== m.id); if (m) return m; } return null; };
  let P = L; if (single) for (let d = 0; d < 360 * 8; d++) { const m = d % 20 ? null : suits(); if (m) { P = [m]; break; } SIM.step(S); }
  if (single && P === L) P = L.filter(a => S._a.has(a.id));
  SIM.setHero(S, P[hp('h' + seed, P.length)].id); q(S, 'decide', { on: true }); SIM.step(S);
  return S;
}
const taleAsk = S => { for (const x of SIM.heroAsks(S).asks) { const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id); if (sc && sc.tale) return { x, sc }; } return null; };
const others = (S, skip) => { for (const x of SIM.heroAsks(S).asks) if (x.id !== skip) q(S, 'answer', { ask: x.id, opt: x.def ?? x.opts[0][0] }); };

/* --- the walks --- */
// (hurry: the days of waiting are cut short, all but two worlds go so; those two live every day of it)
function walk(k, S, turn, sex, out, seen, hurry, id) {
  // forward to the next question of the tale, or to its end
  const Z = S.tales, t0 = S.tick, L0 = Z.open.concat(Z.done).find(T => T.id === id).log.length;
  let got = null;
  while (S.tick < t0 + 900) {
    const T = S.tales.open.find(x => x.id === id); if (!T) break;
    if (S.hero.dead) return { cut: 1 };
    got = taleAsk(S); if (got) break;
    if (hurry && T.due > S.tick + 2) { const cut = T.due - S.tick - 2; T.due -= cut; for (const s of S.scenes ? S.scenes.done : []) s.t -= cut; } // the days are skipped, and the scenes behind him are as far as they would be
    if (k === 'cradle' && turn === 'girl' && T.st === 'father' && S.seed % 4 === 0) for (const r of ['d', 'm']) { const p = S._a.get(T.cast[r]), o = p && p.spouse && S._a.get(p.spouse); if (o) o.spouse = null; if (p) { p.spouse = null; p.vow = p.vow || 'проверка'; } } // in some of the worlds both are free that day, and the world does not wed them before the hero speaks
    S.hero.halts = [S.tick - 40]; S.hero.sides = []; // a quiet month: whether there is room for one more stop is tempo-check's matter, here every step is walked
    others(S); SIM.step(S);
  }
  for (const m of S.agents) if (m.vow === 'проверка') delete m.vow;
  const T = S.tales.open.concat(S.tales.done).find(x => x.id === id); assert.ok(T, `${k}: сказ на месте`);
  const went = T.log.slice(L0).map(l => l.text); went.forEach(t => ok(t, `${k}/${turn}`));
  if (!got) { assert.ok(T.end, `${k}/${turn}: сказ висит на ступени ${T.st}`); return { end: T.end, went, word: SIM.heroTales(S).done.find(x => x.id === id).word }; }
  const st = got.sc.key.split('.')[2], n = (T.c.tried || []).length, out1 = { k, turn, sex, st, n, title: got.x.title, why: got.x.why, opts: got.x.opts, went, ans: [] };
  for (const t of [got.x.title, ...got.x.why, ...got.x.opts.flatMap(o => [o[1], o[2]])]) ok(t, `${k}/${turn}/${st}`);
  const sig = [turn, st, T.c.again ? 'again' : T.c.wrong, T.c.proof, T.c.lie, T.c.bought, T.c.men, T.c.dark, T.c.split, st === 'clue' ? T.c.how + n : '', turn === 'voice' && T.c.took, got.x.opts.map(o => o[0]).join('')].join('|'); // the same question with the same answers is walked once
  if (seen.has(sig)) return { again: st, went };
  seen.add(sig); out.push(out1);
  const here = SIM.serialize(S);
  for (const o of got.x.opts) {
    const want = {}; let sides = 1;
    for (let j = 0; j < 24 && Object.keys(want).length < sides; j++) {
      const C = SIM.restore(here); C.drama.n[`${got.sc.key}:${got.sc.t}:${o[0]}`] = j;
      const r0 = q(C, 'answer', { ask: got.x.id, opt: o[0] }); SIM.step(C);
      const r = C.intentResults[r0].result; assert.ok(r.ok, `${k}/${turn}/${st}.${o[0]}: ${r.why}`); ok(r.said, `${k}/${turn}/${st}.${o[0]}`);
      const done = SIM.heroScenes(C).done.find(s => s.id === got.sc.id), side = done.roll ? done.roll.win : 'x'; if (done.roll) sides = 2;
      if (want[side]) continue;
      const a = want[side] = { opt: o[0], side, p: done.roll ? done.roll.p : null, said: r.said };
      out1.ans.push(a);
      a.next = walk(k, C, turn, sex, out, seen, hurry, id);
    }
  }
  return { to: st, went };
}
function walks(i, only) {
  const sex = i % 2 ? 'f' : 'm', S = start(41000 + i * 1777, [6, 9, 12, 15, 18, 21][i % 6], sex, i % 3 === 2, i % 6 === 1 ? 1 : i % 6 === 4 || i === 7 ? 2 : 0), res = []; if (!S) return res;
  // a world walks half of the tales, the next one the other half
  const keys = Object.keys(SIM.taleDefs()).filter((k, j) => (only ? only.includes(k) : i % 3 === 2 && k === 'widow' || i % 3 === 1 && k === 'feud' || (j + i) % 2 === 0)), todo = new Set(keys);
  for (let d = 0; d < 360 * 5 && todo.size && !S.hero.dead; d++) {
    if (d % 10 === 0) for (const k of todo) {
      if (S.tales) { S.tales.open = []; S.tales.farT = S.tick; S.tales.last = S.tick; }
      const can = SIM.taleCan(S, k), turns = can && can.turns, all = SIM.taleDefs()[k].truths; if (!can || (d < 700 && (all && turns.length < all.length || k === 'cradle' && i % 2 && can.c.dad && S._a.get(can.c.dad).spouse))) continue; // a while for the day when every truth is possible (and, in half of the worlds, the father free)
      if (k === 'cradle') { // a hero with bread to spare, and with an old name in the house
        const H = S._a.get(S.hero.id), old = x => S.agents.find(m => m.sex === x && m.age > H.age + 17 && m.group !== H.group && !S.agents.some(o => o.group === H.group && o.name === m.name) && !Object.values(can.cast || {}).includes(m.id) && ![can.c.girl, can.c.dad, can.c.poor].includes(m.id));
        H.wealth = Math.max(H.wealth, 16); for (const [r, x] of [['mother', 'f'], ['father', 'm']]) { const p = S._a.get(H[r]); if (!p || p.group === H.group) H[r] = (old(x) || p || {}).id || H[r] || null; }
      }
      todo.delete(k); const base = SIM.serialize(S), out = [], ends = [];
      turns.forEach(turn => {
        const C = SIM.restore(base); C.scenes && (C.scenes.open = []); C.hero.asks = []; if (C.chron) { C.chron.heavy = -1e9; C.chron.swan = null; }
        const rng = C.rng; const T = SIM.taleStage(C, k, turn), id = T && T.id; assert.ok(T, `${k}: начат`); assert.equal(C.rng, rng, `${k}: начало не бросает кость мира`);
        const V = SIM.heroTales(C); assert.ok(!JSON.stringify(V).includes(`"${turn}"`), `${k}: вид не выдаёт правды`);
        const snap = SIM.serialize(C), first = walk(k, C, turn, sex, out, new Set(), i >= 2, id);
        // nobody answers: the hero is away from every question
        const A = SIM.restore(snap); let h = 0;
        while (h++ < 1400 && A.tales.open.some(x => x.id === id) && !A.hero.dead) { for (const T2 of A.tales.open) T2.far = 1; others(A); SIM.step(A); }
        if (!A.hero.dead) { const D = A.tales.done.find(x => x.id === id); assert.ok(D && D.end, `${k}/${turn}: без героя сказ кончается`); D.log.forEach(l => ok(l.text, `${k}/${turn} без героя`)); ends.push({ alone: D.end, turn, went: D.log.map(l => l.text) }); }
        out.push({ k, turn, sex, first });
      });
      res.push({ k, sex, turns, out, ends });
    }
    others(S); SIM.step(S);
  }
  return res;
}

/* --- the lives --- */
function live(i, YEARS) {
  const seed = 43000 + i * 1013, S = start(seed, [3, 8, 15, 22][i % 4]); if (!S) return null;
  const t0 = S.tick, seen = new Set(), story = []; let lives = 1, scenes = 0;
  while (S.tick < t0 + YEARS * 360) {
    if (S.hero.dead || !S._a.get(S.hero.id)) { const k = heir(S); if (!k) break; lives++; SIM.setHero(S, k.id, 'heir'); q(S, 'decide', { on: true }); SIM.step(S); continue; }
    for (const x of SIM.heroAsks(S).asks) {
      const k = `${S.hero.id}:${x.id}`; if (seen.has(k)) continue; seen.add(k); if (x.k === 'scene') scenes++;
      const ids = x.opts.map(o => o[0]); q(S, 'answer', { ask: x.id, opt: ids[hp(seed + k, ids.length)] });
    }
    SIM.step(S);
    const Z = S.tales; if (Z) { assert.ok(Z.open.filter(T => !T.far).length <= 2 && Z.open.filter(T => T.far).length <= 1, `${seed}: не больше двух сказов у героя`); assert.equal(new Set(Z.open.map(T => T.k + (T.far || ''))).size, Z.open.length, `${seed}: одинаковых сразу не бывает`); }
    if (S.tick % 400 === 0) SIM.restore(SIM.serialize(S));
  }
  const V = SIM.heroTales(S), Z = S.tales;
  for (const T of [...V.open, ...V.done, ...V.past]) { ok(T.name, 'имя'); if (T.end) ok(T.word, `${T.k}: конец ${T.end}`); T.log.forEach(l => ok(l.text, T.k)); T.people.forEach(p => ok(p.name, T.k)); }
  return { seed, yrs: (S.tick - t0) / 360, lives, scenes, st: S.stats.tales || {}, near: Z ? Z.done.filter(T => !T.far).map(T => [T.k, T.end, T.log.filter(l => l.me).length, Math.round((T.t0 - t0) / 36) / 10, T.endT - T.t0]) : [], far: Z ? Z.done.filter(T => T.far).length : 0, past: V.past.length, open: V.open.length };
}

if (process.send) process.on('message', ([k, i, y]) => { try { process.send({ r: k === 'walk' ? walks(i, y) : live(i, y) }); } catch (e) { process.send({ err: `${k} ${i}: ${e.stack}` }); } });
else {
  const NUM = process.argv.slice(2).filter(x => /^\d+$/.test(x)), LIVES = +(NUM[0] || 6), YEARS = +(NUM[1] || 10), WALKS = +(NUM[2] || 9), only = arg('only') ? arg('only').split(',') : null, t = Date.now();
  // (three worlds more for the widow: her rarest end needs a village without a groom, her rarest answer a rich hero at the harvest, and nine worlds may have neither)
  const more1 = !only && WALKS >= 9 ? [3, 7, 10].map(i => ['walk', i, ['widow']]).concat([2, 10].map(i => ['walk', i, ['thief']])).concat([['walk', 11, ['cradle', 'sea']]]) : []; // and two for the thief: the one who sits on the barn's step and denies nothing is met in every third world
  const jobs = [...Array(WALKS).keys()].map(i => ['walk', i, only]).concat(more1, [...Array(LIVES).keys()].map(i => ['live', i, YEARS])), R = [], kids = []; let next = 0;
  await new Promise((end, bad) => { for (let w = 0; w < Math.max(2, availableParallelism()); w++) {
    const p = fork(fileURLToPath(import.meta.url)); let cur; kids.push(p); p.on('error', () => {}); const more = () => (next < jobs.length ? p.send(cur = jobs[next++]) : p.kill());
    p.on('message', m => { if (m.err) { if (!process.exitCode) console.error(m.err); process.exitCode = 1; kids.forEach(k => k.kill()); return end(); } R.push({ job: cur, r: m.r }); if (R.length === jobs.length) end(); more(); });
    p.on('exit', c => { if (c) bad(new Error(`оборвалось: код ${c}`)); }); more(); } }).catch(e => { console.error(e.message); process.exit(1); });
  if (process.exitCode) process.exit(1);
  const W = R.filter(x => x.job[0] === 'walk').sort((a, b) => a.job[1] - b.job[1]).flatMap(x => x.r), L = R.filter(x => x.job[0] === 'live' && x.r).map(x => x.r), D = SIM.taleDefs();
  const E = {}, ST = {}, AL = {}, opts = {}; const add = (o, k, v) => (o[k] ||= new Set()).add(v);
  const ended = (k, r) => { if (r && r.end) add(E, k, r.end); };
  for (const w of W) { for (const o of w.out) { if (o.first) { ended(w.k, o.first); continue; } add(ST, w.k, `${o.st}|${o.sex}`); for (const a of o.ans) { ended(w.k, a.next); add(opts, w.k, `${o.st}.${a.opt}.${a.side}`); } } for (const e of w.ends) { add(AL, w.k, e.alone); add(E, w.k, e.alone); } }
  const rep = arg('report');
  if (rep) {
    const md = ['# Сказы: все ступени, ответы и концы (СПОЙЛЕРЫ: читать тому, кто пишет игру)', ''];
    const nx = r => (r.end ? `**конец: ${r.end}** (${r.word})` : r.again ? `→ ${r.again}` : r.to ? `→ ${r.to}` : 'герой умер');
    for (const w of W) { md.push(`## ${D[w.k].name} (${w.sex}) — правда бывает: ${w.turns.join(', ')}`, '');
      for (const o of w.out) { if (o.first) continue; md.push(`### [${o.turn}] ${o.st}${o.n ? ' ' + o.n : ''}`, ...o.went.map(x => `> ${x}`), '', `**${o.title}**`, ...o.why.map(x => `- ${x}`), '');
        for (const [id, l, t] of o.opts) { md.push(`${id}) ${l} — _${t}_`); for (const a of o.ans.filter(a => a.opt === id)) md.push(`   - ${a.p === null ? '' : `(${a.side ? 'вышло' : 'не вышло'}, ${Math.round(a.p * 100)}%) `}${a.said} ${nx(a.next)}${a.next.went && a.next.went.length ? ' — ' + a.next.went.join(' / ') : ''}`); } md.push(''); }
      for (const e of w.ends) md.push(`Без героя [${e.turn}] → ${e.alone}: ${e.went.join(' / ')}`); md.push(''); }
    writeFileSync(rep, md.join('\n'));
  }
  const miss = [];
  for (const k in D) { if (only && !only.includes(k)) continue;
    const e = E[k] || new Set(), lost = D[k].ends.filter(x => !e.has(x)), st = [...(ST[k] || [])].map(x => x.split('|')[0]), noSt = D[k].asks.filter(x => !st.includes(x)), noOpt = D[k].opts.filter(o => ![...(opts[k] || [])].includes(o));
    console.log(`${D[k].name}: миров ${W.filter(w => w.k === k).length}, концов ${e.size} из ${D[k].ends.length}${lost.length ? ` (нет: ${lost.join(', ')})` : ''}${noSt.length ? `, ступени без сцены: ${noSt.join(', ')}` : ''}${noOpt.length ? `, не пройдены: ${noOpt.join(', ')}` : ''}; без героя: ${[...(AL[k] || [])].join(', ')}`);
    if (lost.length || noSt.length || noOpt.length) miss.push(k); }
  let yrs = 0, near = 0, sc = 0; const ends = {};
  for (const r of L) { yrs += r.yrs; near += r.st.near || 0; sc += r.scenes; for (const n of r.near) ends[`${n[0]}:${n[1]}`] = (ends[`${n[0]}:${n[1]}`] || 0) + 1; console.log(`${r.seed}: ${r.yrs.toFixed(0)} лет, жизней ${r.lives}, сцен в год ${(r.scenes / r.yrs).toFixed(1)}, сказов ${r.st.near || 0}, в других деревнях ${r.far} (дошло ${r.past}) :: ${r.near.map(n => `${n[3]}г ${n[0]}→${n[1]} (${n[2]} отв., ${n[4]} дн.)`).reverse().join('; ')}`); }
  if (yrs) console.log(`Всего: ${yrs.toFixed(0)} лет, сказов в год ${(near / yrs).toFixed(2)}, сцен в год ${(sc / yrs).toFixed(1)}; концы: ${Object.entries(ends).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(', ')}`);
  console.log(`${Math.round((Date.now() - t) / 1000)} с`);
  if (!only) {
    if (WALKS >= 9) assert.deepEqual(miss, [], 'все ступени, ответы и концы достижимы');
    if (LIVES >= 4 && YEARS >= 8) { assert.ok(near / yrs >= 0.12, /* sixty years hold eight to thirteen tales; on eighteen lives m98 gave 0.25 a year and m99 0.19 */ `сказы приходят: ${(near / yrs).toFixed(2)} в год`); assert.ok(near / yrs <= 1.2, 'и не каждый сезон'); assert.ok(sc / yrs <= 8, `сцен в год ${(sc / yrs).toFixed(1)}`); }
    const N = SIM.newWorld(4242, {}); for (let d = 0; d < 400; d++) SIM.step(N); assert.equal(N.tales, undefined, 'без героя сказов нет');
  }
  console.log('tale-check: ок');
}
