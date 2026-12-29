// «Лес помнит»: node tools/woods-check.mjs [lives=8] [years=8] [--print]
// Hunters live and answer in turn (58-woods, 58-scenes-woods):
// 1. A beast that got away keeps its name: every card about it says the same name, it comes to the yards at most once, and
//    never before it has been met.
// 2. The meat is real: what the answer said is what the hero, his companion and the common store have got.
// 3. A vow at a feast to take the beast is kept by its death at the hero's hand and by nothing else.
// 4. Hunters of another village come back by what they were told, not sooner than in five months.
// 5. In the blizzard the card does not name the one who calls; the hero's own people are never lost in it.
// 6. The heir meets his father's beast and is told whose it was.
// 7. The season's work asks no more often than before: at most two questions a season, eight scenes in any year.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const num = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), N = num[0] || 8, YEARS = num[1] || 8, PRINT = process.argv.includes('--print');
const C = { years: 0, track: 0, again: 0, yard: 0, kill: 0, vows: 0, kept: 0, guests: 0, back: 0, storm: 0, lost: 0 }, titles = {}, BACK = { share: 'woods.invite', pay: 'woods.invite', drive: 'woods.snares', hut: 'woods.hut' };
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.12, `${what}: ${a.toFixed(2)} вместо ${b.toFixed(2)}`);
for (let i = 0; i < N; i++) {
  const seed = 5000 + 7919 * i, S = SIM.newWorld(seed, {}), who = S.agents.filter(a => a.group && a.age >= 18 && a.age < 36 && a.role !== 'leader')[i]; SIM.setHero(S, who.id);
  let n = 0; const send = (kind, args, W = S) => { const id = `w${++n}`; SIM.queueDayIntent(W, { id, day: W.tick, revision: 1, kind, args }); return id; };
  send('decide', { on: true }); SIM.step(S);
  const t0 = S.tick, seen = new Set(), names = {}, yards = {}, times = [], story = {}, cases = {}; let turn = i + 2, still = false; // + 2: with this order of answers the vow to take a beast comes to the table in m99 too
  while (S.tick < t0 + YEARS * 360 && !S.hero.dead && S.hero.id === who.id) {
    const a = S._a.get(who.id), hush = still; still = SIM.heroPace(S).quiet >= 74; // a silence of two and a half months is broken by his own work, past the two (58-chronicler)
    for (const x of SIM.heroAsks(S).asks) {
      if (seen.has(x.id)) continue; seen.add(x.id);
      const sc = x.k === 'scene' && S.scenes.open.find(s => s.ask === x.id), ks = x.opts.map(o => o[0]), key = sc ? sc.key : '';
      if (sc && !(/^(mut|hungry)\./.test(sc.key) && x.t - (story[sc.key.split('.')[0]] ?? -1e9) < (sc.key.startsWith('mut') ? 60 : 240))) { story[sc.key.split('.')[0]] = x.t; times.push(x.t); assert.ok(times.filter(t => x.t - t < 360).length <= 9, `${seed}: десятый вопрос за год`); } // nine a year since 2026-12-28 (PACE_YEAR), those aside counted too; «Против вас» and «Голодная зима» are one event each, with measures of their own
      if (x.k === 'case' || sc && sc.work) { const k = S.hero.task ? `${S.hero.task.key}:${S.hero.task.t}` : ''; cases[k] = (cases[k] || 0) + 1; assert.ok(cases[k] <= (hush ? 4 : 2), `${seed}: третий случай за одно дело`); }
      let opt = x.k === 'season' ? (ks.includes('hunt') ? 'hunt' : x.def) : x.def;
      if (key === 'feast.boast' && ks.includes('f')) { opt = 'f'; C.vows++; }
      if (key.startsWith('woods.')) {
        opt = ks[turn++ % ks.length]; (titles[key] ||= new Set()).add(x.title.replace(/«[^»]*»/g, '«»'));
        const c = sc.c, W = S.scenes.mem.woods || {}, b = W.b, said = [x.title, x.about, ...x.why, ...x.opts.flat().map(q => (typeof q === 'string' ? q : JSON.stringify(q)))].join(' ');
        assert.ok(!/undefined|NaN|\{=|\?\|/.test(said), `${key}: ${said}`);
        if (c.beast && key !== 'woods.track') { // the same beast is the same name on every card
          assert.ok(b && b.id === c.bid && b.seen, `${seed}: ${key}: такого зверя в лесу нет`); assert.ok(said.includes(c.nick) || said.includes(c.nickA)); assert.equal(names[b.id] ||= c.nick, c.nick, 'зверя зовут иначе');
        }
        if (key === 'woods.yard') { assert.ok(!yards[c.bid], `${seed}: ${c.nick} приходит к деревне второй раз`); yards[c.bid] = 1; C.yard++; }
        if (key === 'woods.guests') C.guests++;
        const back = Object.values(BACK).includes(key); if (back) { assert.equal(key, BACK[c.did], 'охотники вернулись не так, как с ними обошлись'); assert.ok(x.t - W.men.t >= 150); C.back++; }
        if (key === 'woods.storm') {
          const m = S._a.get(sc.cast.lost); assert.ok(!said.includes(m.name), `${seed}: карточка выдаёт, что кричит ${m.name}`); assert.ok(!sc.cast.lost || SIM.heroScenes(S).open.find(s => s.id === sc.id).cast.every(p => p.id !== m.id), 'лицо того, кто кричит, показано');
          assert.ok(m.id !== a.spouse && m.mother !== a.id && m.father !== a.id && a.mother !== m.id && a.father !== m.id, `${seed}: в метели потерялся свой`); C.storm++;
        }
        // the answer by itself, on a copy: the same day with it and without it
        const P = SIM.restore(SIM.serialize(S)), Q = SIM.restore(SIM.serialize(S)), id = send('answer', { ask: x.id, opt }, Q), store = w => w._g.get(a.group).treasury; SIM.step(P); SIM.step(Q);
        const r = Q.intentResults[id].result; if (!r.ok && !SIM.heroAsks(P).asks.some(y => y.id === x.id)) continue; // the day itself has taken the question away
        assert.ok(r.ok, `${seed}: ${key}:${opt}: ${r.why || r.said}`);
        const done = Q.scenes.done.find(s => s.id === sc.id), win = done.roll && done.roll.win, dA = Q._a.get(a.id).wealth - P._a.get(a.id).wealth, dG = store(Q) - store(P), W2 = Q.scenes.mem.woods;
        if (/track|again|yard/.test(key) && win && !(key === 'woods.yard' && opt === 'b')) {
          const meat = [5, 3, 3, 4][c.k], f = done.c.pit || 1, half = opt === 'b' ? 0.5 : 1; near(dA, meat * 0.6 * half * f, `${key}:${opt}: мясо героя`); near(dG, meat * 0.4 * f, `${key}:${opt}: мясо в общий амбар`);
          assert.ok(!W2 || !W2.b || W2.b.id !== c.bid, 'зверя взяли, а он всё ходит'); if (c.beast) C.kill++;
        }
        if (/track|again/.test(key) && done.roll && !win && !/^В?.*яма|яму/i.test(x.opts.find(q => q[0] === opt)[1])) assert.ok(done.c.left ? !W2.b : W2.b && W2.b.seen, `${key}:${opt}: зверь ушёл, а лес не запомнил`);
        if (key === 'woods.track' && 'ab'.includes(opt) && !win) assert.match(r.said, /узнают: .+\. В деревне его прозвали [А-Я]/, `${opt}: кличка не сказана: ${r.said}`);
        if (key === 'woods.track') C.track++; if (key === 'woods.again') C.again++;
        if (key === 'woods.storm' && opt === 'c' && !win) { assert.ok(!Q._a.has(sc.cast.lost), 'человек погиб только на словах'); C.lost++; }
        if (PRINT) console.log(`— ${x.title}\n   ${x.why.join('; ')}\n   → ${x.opts.find(q => q[0] === opt)[1]} → ${r.said}`);
      }
      send('answer', { ask: x.id, opt, ...(x.k === 'season' && { keep: true }) });
    }
    SIM.step(S);
  }
  C.years += (S.tick - t0) / 360;
  for (const o of (S.oaths || []).filter(o => o.by === who.id && o.what.do === 'beast')) if (o.st === 'kept') { C.kept++; assert.match(o.why, /взял/); }
}
// 6. the heir
{
  const S = SIM.newWorld(5000, {}), F = S.agents.filter(a => a.group && a.sex === 'm' && a.role !== 'leader').sort((p, q) => q.age - p.age)[0], kid = S.agents.find(a => a.group === F.group && a !== F && a.age >= 17 && a.age < 30 && a.role !== 'leader');
  kid.father = F.id; SIM.setHero(S, kid.id); SIM.queueDayIntent(S, { id: 'd', day: S.tick, revision: 1, kind: 'decide', args: { on: true } }); SIM.step(S); for (let d = 0; d < 40; d++) SIM.step(S);
  S.scenes ||= { id: 0, last: -1e9, open: [], done: [], mem: {} }; S.scenes.mem.woods = { n: 1, b: { id: 1, k: 1, m: 0, n: 1, t: S.tick - 100, lt: S.tick - 700, g: kid.group, by: F.id, last: 'maul', seen: 1 }, done: null, men: null, menT: S.tick };
  let q = null, n = 0; while (!q && S.tick < 1500) { for (const x of SIM.heroAsks(S).asks) { const sc = x.k === 'scene' && S.scenes.open.find(s => s.ask === x.id); if (sc && /woods\.(again|yard)/.test(sc.key)) { q = x; break; } SIM.queueDayIntent(S, { id: `h${++n}`, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt: x.k === 'season' && x.opts.some(o => o[0] === 'hunt') ? 'hunt' : x.def, keep: true } }); } if (!q) SIM.step(S); }
  assert.ok(q, 'зверь отца наследнику не встретился'); assert.ok(q.why.some(w => /вашего отца/.test(w)), `наследнику не сказано, чей это зверь: ${q.why.join('; ')}`); assert.match(q.title, /Рыж/);
  console.log(`woods: наследнику — «${q.title}», ${q.why.find(w => /отца/.test(w))}`);
}
console.log(`woods: ${C.years.toFixed(0)} лет охоты на ${N} островах: следов ${C.track}, тот же зверь снова ${C.again}, у дворов ${C.yard}, взят зверь с кличкой ${C.kill}; обетов взять зверя ${C.vows}, сдержано ${C.kept}; чужих охотников ${C.guests}, вернулись ${C.back}; криков в метели ${C.storm}, погибли ${C.lost}`);
assert.ok(C.again >= C.years / 12 && C.yard >= C.years / 16, 'лес не помнит'); assert.ok(C.back >= C.years / 16, 'охотники не возвращаются'); assert.ok(C.storm >= 2 && C.kill >= 3 && C.vows >= 1);
assert.ok(titles['woods.track'].size >= 5, `след описан одними словами: ${titles['woods.track'].size}`);
