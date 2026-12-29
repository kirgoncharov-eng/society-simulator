// Ш5, четвёртая партия «двор и родня»: node tools/dvor-check.mjs [жизней] [лет] [--report=путь.md]
// Lives of ten years on islands of 2, 5, 12 and 22 years, any answers (a hash of the question), on all cores. Checked:
// 1. Every scene of the yard comes in some life, from the living world, with its texts filled for him and for her.
// 2. Every answer of every scene is tried on a copy of the world at the moment the scene opens: it is carried out, its
//    texts are filled, and the answers of one scene leave the world different.
// 3. The evenings by the river lead somewhere: the follow-up scene comes, once, and only to the hero who went.
// 4. The emptiness is gone and it is no circus: at most one year in twenty with no scene, at most 8 scenes in a year,
//    no scene is more than a fifth of all.
// 5. Other words (58-scenes-voices): every voice that fits an open scene is filled, for him and for her, and in a life no
//    wording of a scene comes back before all its other wordings were heard. --voices=path writes them all to be read.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
const require = createRequire(import.meta.url), SIM = require('../dist/sim.cjs');
const YARD = ['yard.kinword', 'yard.mischief', 'yard.parent', 'heart.look', 'heart.choose', 'well.talk', 'debt.come', 'rival.harm', 'camp.pot', 'yard.sworn', 'yard.orphan', 'yard.spouse', 'yard.threshold'];
const BAD = /undefined|NaN|\{|\}|(^|[\s«(—])\?|null|\[object/;
const hp = (s, n) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % n; };
const ok = (t, at) => assert.ok(!BAD.test(t), `${at}: незаполненный текст «${t}»`);
const heir = S => S.agents.filter(m => (m.mother === S.hero.id || m.father === S.hero.id) && m.age >= 16).sort((x, y) => y.age - x.age || x.id - y.id)[0];
const sceneAsk = S => { for (const x of SIM.heroAsks(S).asks) { const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id); if (sc) return { x, sc }; } return null; };

// what one answer does to a copy of the world; for the evenings by the river the copy lives on to what follows
function tryAnswers(snap, key, tries, depth) {
  const ids = sceneAsk(SIM.restore(snap)).x.opts.map(o => o[0]);
  for (const opt of ids) {
    const S = SIM.restore(snap), { x, sc } = sceneAsk(S), H = S._a.get(S.hero.id), P = sc.cast.map(c => S._a.get(c.id));
    const at = `${S.seed} ${key}.${opt}`, sum = () => JSON.stringify([H.wealth.toFixed(1), (H.rep || 0).toFixed(3), P.map(p => [p.wealth.toFixed(1), (p.rep || 0).toFixed(3), (p.trust[H.id] || 0).toFixed(3), (p.bonds && p.bonds[H.id] || [])[0] || ''])]);
    SIM.queueDayIntent(S, { id: 'try:' + key, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt } }); SIM.step(S);
    const r = S.intentResults['try:' + key] && S.intentResults['try:' + key].result, left = S.scenes.done.find(s => s.id === sc.id && s.st === 'gone');
    if (left && sc.cast.some(c => !S._a.has(c.id) || S._a.get(c.id).group !== H.group)) return false; // the world took one of them away that very day: another time
    assert.ok(r && r.ok, `${at}: ответ не исполнен: ${r && r.why}`);
    ok(r.said || '', at);
    const done = SIM.heroScenes(S).done.find(s => s.id === sc.id); assert.ok(done && done.opt === opt, `${at}: сцена кончилась этим ответом`);
    tries.push({ key, opt, win: done.roll ? done.roll.win : null, said: r.said, sig: sum(), label: x.opts.find(o => o[0] === opt)[1], at: S.seed + ':' + S.tick });
    // the evening by the river goes well in half of the lives: where it did not, the same die is thrown again on another copy,
    // so what follows is played in every such life and not only by luck
    if (key === 'heart.look' && opt === 'b' && !done.roll.win && !depth) for (let k = 1; k < 30; k++) {
      const C = SIM.restore(snap); SIM.queueDayIntent(C, { id: 'again', day: C.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt } });
      (C.drama || (C.drama = { n: {} })).n[`heart.look:${C.scenes.open.find(q => q.id === sc.id).t}:b`] = k; SIM.step(C);
      const again = SIM.heroScenes(C).done.find(q => q.id === sc.id); if (!again || !again.roll || !again.roll.win) continue;
      river(C, tries); break;
    }
    if (key === 'heart.look' && opt === 'b' && done.roll.win && !depth) river(S, tries);
  }
}
// life goes on after the evenings by the river, until the one who waits there asks what is next
function river(S, tries) {
  for (let d = 0; d < 400 && !S.hero.dead; d++) {
    const q = sceneAsk(S);
    if (q && q.sc.key === 'heart.choose') { for (const t of [q.x.title, ...q.x.why, ...q.x.opts.flatMap(o => [o[1], o[2]])]) ok(t, 'heart.choose'); tries.push({ river: 1 }); tryAnswers(SIM.serialize(S), 'heart.choose', tries, 1); break; }
    for (const y of SIM.heroAsks(S).asks) SIM.queueDayIntent(S, { id: `r${d}:${y.id}`, day: S.tick, revision: 1, kind: 'answer', args: { ask: y.id, opt: y.def } });
    SIM.step(S);
  }
}
function live(i, YEARS) {
  const seed = 20000 + i * 977, y0 = [2, 5, 12, 22][i % 4], S = SIM.newWorld(seed, {});
  if (Math.floor(i / 4) % 2) S.noTales = true; // half of the lives without the tales of Ш8: they take the room of the rarest requests
  for (let d = 0; d < 360 * y0; d++) SIM.step(S);
  const grown = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 50 && S._g.get(a.group).leader !== a.id).sort((a, b) => a.id - b.id);
  // on the old islands the heroes are those who have an old parent or kin elsewhere: a third of the grown there
  const kinly = y0 < 12 ? [] : grown.filter(a => S.agents.some(m => m !== a && m.id !== a.spouse && SIM.kin(m, a) && m.age >= 18 && (m.group !== a.group || (m.age >= 50 && (m.id === a.mother || m.id === a.father)))));
  // and on the oldest of them, those whose own parent is old and near: that request comes to nobody else
  const aged = y0 < 22 ? [] : grown.filter(a => [a.mother, a.father].some(id => { const m = id && S._a.get(id); return m && m.group === a.group && m.age >= 54 && S._g.get(m.group).leader !== m.id && (m.age >= 60 || !S._a.has(m.spouse)); }));
  const pick = aged.length ? aged : kinly.length ? kinly : grown, h = pick[hp('h' + seed, pick.length)];
  SIM.setHero(S, h.id); let n = 0;
  const q = (kind, args) => SIM.queueDayIntent(S, { id: 'd' + ++n, day: S.tick, revision: 1, kind, args });
  q('decide', { on: true }); SIM.step(S);
  const t0 = S.tick, seen = new Set(), years = [], keys = [], voices = {}, heard = {}, tries = [], tried = {}, tale = []; const began = {}, inYear = []; let cur = 0, hold = {};
  while (S.tick < t0 + YEARS * 360) {
    if (S.hero.dead || !S._a.get(S.hero.id)) { const k = heir(S); if (!k) break; SIM.setHero(S, k.id, 'heir'); q('decide', { on: true }); SIM.step(S); continue; }
    for (const x of SIM.heroAsks(S).asks) {
      const xk = `${S.hero.id}:${x.id}`; if (seen.has(xk)) continue; seen.add(xk);
      const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id), ids = x.opts.map(o => o[0]), opt = ids[hp(`${seed}|${xk}`, ids.length)];
      if (sc) {
        const st = storyOf(sc.key), T0 = st && (began[st] ??= -1e9); if (!st) cur++; else if (S.tick - T0 >= STORY[st]) { cur++; began[st] = S.tick; } keys.push(sc.key); (inYear[years.length] ||= []).push(sc.key);
        for (const t of [x.title, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) ok(t, `${seed} ${sc.key} (голос ${sc.voice})`);
        const V = SIM.sceneVoiceTexts(S);
        if (V.length) {
          for (const w of V) for (const t of [w.title, ...w.why, ...w.opts, ...w.say.map(e => e[1])]) ok(t, `${seed} ${sc.key}, голос ${w.v}`);
          (voices[`${sc.key}|${S._a.get(S.hero.id).sex}`] ||= V);
          (heard[sc.key] ||= []).push(sc.voice);
        }
        if (YARD.includes(sc.key)) {
          for (const c of sc.cast) assert.ok(S._a.get(c.id), `${seed}: ${sc.key}: ${c.role} жив`);
          for (const t of [x.title, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) ok(t, `${seed} ${sc.key}`);
          if (!tried[sc.key]) { tried[sc.key] = tryAnswers(SIM.serialize(S), sc.key, tries) !== false; }
        }
        tale.push({ t: S.tick, key: sc.key, title: x.title, why: x.why, label: x.opts.find(o => o[0] === opt)[1], id: 'd' + (n + 1) });
      }
      q('answer', { ask: x.id, opt });
    }
    SIM.step(S);
    for (const e of tale) if (e.said === undefined && S.intentResults[e.id]) e.said = S.intentResults[e.id].result.said || S.intentResults[e.id].result.why || '';
    if ((S.tick - t0) % 360 === 0) { years.push(cur); cur = 0; }
  }
  return { seed, y0, years, keys, tries, tale, voices, heard, inYear };
}
// the roads of the election the hero has called himself are one event of the year, as in chron-check
const ROAD = /^elder\.(go|both|bread|feud|fear|pride|doubt|drink|roof|again|meet|turn|tie|won|lost)$/;
// «Против вас» and «Голодная зима» are such events too: weeks of one story, with measures of their own (mut-check, hungry-check)
const STORY = { road: 200, mut: 60, hungry: 240 }, storyOf = k => (ROAD.test(k) ? 'road' : k.startsWith('mut.') ? 'mut' : k.startsWith('hungry.') ? 'hungry' : '');
if (process.send) { process.on('message', ([i, y]) => { try { process.send({ i, r: live(i, y) }); } catch (e) { process.send({ i, err: e.stack }); } }); }
else {
  const NUM = process.argv.slice(2).filter(x => /^\d+$/.test(x)), LIVES = +(NUM[0] || 24), YEARS = +(NUM[1] || 10), rep = process.argv.find(x => x.startsWith('--report='));
  const R = []; let next = 0;
  await new Promise((end, bad) => {
    for (let w = 0; w < Math.min(LIVES, Math.max(2, availableParallelism())); w++) {
      const p = fork(fileURLToPath(import.meta.url)), more = () => (next < LIVES ? p.send([next++, YEARS]) : p.kill());
      p.on('message', m => { if (m.err) { p.kill(); return bad(new Error(m.err)); } R[m.i] = m.r; more(); if (R.filter(Boolean).length === LIVES) end(); });
      p.on('exit', c => { if (c) bad(new Error(`жизнь оборвалась: код ${c}`)); });
      more();
    }
  }).catch(e => { console.error(e.message); process.exit(1); });
  const years = R.flatMap(r => r.years), keys = R.flatMap(r => r.keys), tries = R.flatMap(r => r.tries), n = {}; for (const k of keys) n[k] = (n[k] || 0) + 1;
  const empty = years.filter(v => !v).length, top = Object.entries(n).sort((a, b) => b[1] - a[1]);
  const out = [`Жизней: ${LIVES}, лет прожито: ${years.length}. Сцен в год ${(keys.length / years.length).toFixed(1)}, лет без сцен ${empty}, лет с одной сценой ${years.filter(v => v === 1).length}, больше всего за год ${Math.max(...years)}.`, '',
    '| сцена | раз | доля |', '|---|---|---|', ...top.map(([k, v]) => `| ${k} | ${v} | ${Math.round(100 * v / keys.length)} % |`), '', '### Ответы на копиях мира', '', '| сцена | ответ | бросок | чем кончилось |', '|---|---|---|---|'];
  const got = new Set();
  for (const t of tries) { if (t.river) continue; const k = `${t.key}|${t.opt}|${t.win}`; if (!got.has(k)) { got.add(k); t.first = 1; } }
  for (const t of tries.filter(t => t.first).sort((a, b) => YARD.indexOf(a.key) - YARD.indexOf(b.key) || (a.opt < b.opt ? -1 : 1))) out.push(`| ${t.key} | ${t.label} | ${t.win == null ? '—' : t.win ? 'вышло' : 'не вышло'} | ${t.said} |`);
  out.push('', '### С чем приходят (по три повода на сцену)', '');
  for (const k of YARD) { const T = R.flatMap(r => r.tale).filter(e => e.key === k), done = new Set(); for (const e of T) { const w = e.why.join('; '); if (done.size < 3 && !done.has(w)) { done.add(w); out.push(`- ${k}: **${e.title}** — ${w}`); } } }
  out.push('', '### Три жизни', '');
  
  for (const r of R.slice().sort((a, b) => new Set(b.keys).size - new Set(a.keys).size).slice(0, 3)) { out.push(`**Мир ${r.seed}, остров ${r.y0} лет**`, ''); for (const e of r.tale) out.push(`- г.${Math.floor(e.t / 360)} ${e.title} → ${e.label} → ${e.said || ''}`); out.push(''); }
  if (rep) writeFileSync(rep.slice(9), out.join('\n') + '\n');
  console.log(out.join('\n'));
  const cameIn = new Set(keys.concat(tries.map(t => t.key)));
  for (const k of YARD) {
    assert.ok(cameIn.has(k), `сцена ${k} пришла в какой-то жизни`);
    const T = tries.filter(t => t.key === k), by = {}; for (const t of T) (by[t.at] || (by[t.at] = new Set())).add(t.sig);
    assert.ok(Object.values(by).some(s => s.size >= 2), `${k}: ответы оставляют мир разным`);
  }
  assert.ok(tries.some(t => t.river), 'у вечеров у реки есть продолжение');
  assert.ok(empty <= years.length / 20, `лет без сцен не больше одного из двадцати: ${empty} из ${years.length}`);
  // nine is the pace's own ceiling for a year (PACE_YEAR, 58-chronicler); eight was the count before it
  assert.ok(Math.max(...years) <= 9, `не цирк: ${Math.max(...years)} сцен за год: ${JSON.stringify(R.flatMap(r => r.inYear.filter((_, y) => r.years[y] > 9).map(k => [r.seed, k])))}`);
  assert.ok(top[0][1] <= keys.length / 5, `ни одна сцена не больше пятой части: ${top[0]}`);
  const all = {}; for (const r of R) for (const k in r.voices) all[k] ||= r.voices[k];
  let again = 0, more = 0;
  for (const r of R) for (const k in r.heard) {
    const h = r.heard[k], size = Math.max(...Object.keys(all).filter(x => x.startsWith(k + '|')).map(x => all[x].length)) + 1;
    for (let i = 0; i < h.length; i++) { if (h.slice(0, i).includes(h[i])) again++; more++; assert.ok(!h.slice(Math.max(0, i - size + 1), i).includes(h[i]), `${r.seed} ${k}: те же слова раньше, чем прозвучали остальные: ${h.join(' ')}`); }
  }
  console.log(`Сцен с разными словами: ${more}, из них уже слышанными в этой жизни словами: ${again}`);
  const vp = process.argv.find(x => x.startsWith('--voices='));
  if (vp) writeFileSync(vp.slice(9), Object.keys(all).sort().map(k => `## ${k}\n` + all[k].map(w => `${w.v}. **${w.title}** — ${w.why.join('; ')}\n   ${w.opts.join(' / ')}\n   ${w.say.map(e => e.join(': ')).join('\n   ')}`).join('\n')).join('\n\n') + '\n');
  console.log('dvor-check: ок');
}
