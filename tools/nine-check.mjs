// «Девять дней» (docs/NINE_DAYS.md): the search is played by different players on several islands. The careful one finds
// and proves far more often than the hasty, the rough and the random; every truth can be found out; the page is told
// nothing that the hero does not know; the losses and the sentences are real; a search left alone ends by itself; a save
// in the middle goes on the same; the dice of the world are not touched; and the harm comes to a hero by itself.
// node tools/nine-check.mjs [сидов] [героев]
import { createRequire } from 'node:module';
import { ninePlay, nineMove, die } from './nine-players.mjs';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), NS = +(process.argv[2] || 3), NH = +(process.argv[3] || 5), T0 = Date.now(), errs = {};
const fail = s => { const k = String(s).slice(0, 170); errs[k] = (errs[k] || 0) + 1; }, NAMES = ['careful', 'marks', 'hasty', 'trusting', 'rough', 'random'], rate = {}, truth = {}, ends = {}, kinds = {};
const add = (o, k, w) => { const x = o[k] || (o[k] = [0, 0]); x[0]++; x[1] += w; }, pc = q => q[1] / q[0], broken = /undefined|NaN|\[object|[{\[<][^{}\[\]<>«»"]*\||\|[^{}\[\]<>"]*[}\]>]/, TW = ['plain', 'plant', 'shield', 'friend', 'tried'];
// a barn burns only to one who has a barn: here every hero has one, and that it does not burn without one is checked below
const start = (str, id, o) => { const S = SIM.restore(str); SIM.setHero(S, id); S.hero.decide = 1; if (!(o && o.bare)) S._a.get(id).store = true; return [S, SIM.nineBegin(S, o || {})]; };
let games = 0, sample = null;
const hopes = [0, 0];
for (const seed of [6, 27, 555, 4999, 12910].slice(0, NS)) {
  const W0 = SIM.newWorld(seed, {});
  for (const at of [800, 2000]) {
    while (W0.tick < at) SIM.step(W0); const str = SIM.serialize(W0);
    let n = 0; for (const a of W0.agents) {
      if (n >= NH) break; if (a.age < 18 || a.age > 45 || !a.group || a.captive) continue;
      const C = SIM.restore(str); SIM.setHero(C, a.id); C.hero.decide = 1; const was = SIM.serialize(C); if (!SIM.nineCan(C)) continue; if (SIM.serialize(C) !== was) fail('вопрос «можно ли?» изменил мир'); n++; games++; sample = sample || [str, a.id];
      const twist = TW[(n + (at > 1000 ? 2 : 0)) % 5], kind = n % 2 ? 'barn' : 'beat';
      for (const name of NAMES) {
        const [S, q] = start(str, a.id, { kind, twist }); if (!q.ok) { fail(q.why); continue; } const W = S.hero.nine, rng = S.rng, w0 = W0._a.get(a.id).wealth; if (rng !== C.rng) fail('начало сдвинуло кости мира');
        if (W.kind === 'barn' && !(S._a.get(a.id).wealth < w0 * 0.6)) fail('амбар сгорел, а зерно на месте');
        // the page knows only what the hero has found out
        let hope = null; const look = o => { if (o && o.ph === 'name') hope = { bel: o.bel, p: new Map(o.people.map(q => [q.id, q.hope])) }; const s = JSON.stringify(o), m = s && s.match(broken); if (m) fail(`строка: ${s.slice(Math.max(0, m.index - 60), m.index + 60)}`); if (o && o.people && !o.end) { if ('twist' in o || 'c' in o || 'fake' in o) fail('страница знает лишнее'); if (o.plan && ['sack', 'hush', 'rumor'].includes(o.plan.k) && o.plan.who) fail('замысел назвал виновного'); if (o.judge && o.judge.opts.length < 2) fail('на суде нечего выбирать'); if (o.ph === 'day' && !o.home.length) fail('нечего делать'); } };
        const v = ninePlay(SIM, S, name, die(seed * 7 + a.id * 13 + at), look, fail); if (!v) continue; const e = v.end; add(rate, name, e.ok); if (name === 'careful') add(truth, W.twist, e.ok); add(ends, e.key, 1); kinds[W.kind] = (kinds[W.kind] || 0) + 1;
        // «с такими ответами поверят до N»: never fewer than the answers then really win, and sometimes exactly so
        if (hope && W.named && W.said) { const won = Math.min(8, W.said.filter(q => q[0] !== 'hit').reduce((n, q) => n + q[2], hope.bel)), top = hope.p.get(W.named); hopes[0]++; if (won > top) fail(`обещали до ${top}, а поверили ${won}`); if (won === top) hopes[1]++; }
        if (!e.name || !e.line || !e.after.length || !e.hid.length) fail(`конец без слов: ${e.key}`); if (S.hero.nines.at(-1).how !== e.how) fail('поиск не записан в жизни героя');
        const c = S._a.get(W.named), g = S._g.get(W.g); if (['exile', 'fled'].includes(e.how) && c && c.group === W.g && g.leader !== c.id) fail(`${e.how}: остался в деревне`); if (['blood', 'kill'].includes(e.how) && c) fail(`${e.how}: жив`); if (e.how === 'vira' && !(c.wealth >= 0)) fail('вира увела в минус');
        for (const m of S.agents) if (!(m.wealth >= (m.id === a.id || m.id === W.named ? -1e-6 : -1.6))) fail('зерно испорчено'); // others: the world itself lets a hungry one go a measure and a half below zero (60-step) for (let i = 0; i < 40; i++) SIM.step(S);
      }
    }
  }
}
{ // no barn — no fire in it, however much grain he has and whatever is asked for
  const [str, id] = sample; const T = SIM.restore(str); T._a.get(id).store = false; T._a.get(id).wealth = 40; const [S, q] = start(SIM.serialize(T), id, { kind: 'barn', bare: 1 }); if (q.ok && S.hero.nine.kind === 'barn') fail('сгорел амбар, которого нет');
}
{ // the same deeds give the same end, a save in the middle changes nothing, the world's dice stand still while he looks
  const [str, id] = sample, run = cut => { let [S] = start(str, id, { kind: 'barn', twist: 'plant' }); const R = die(5); for (let i = 0; i < 60; i++) { const v = SIM.nineView(S); if (v.ph === 'end') return JSON.stringify(v.end); if (v.ph === 'over') { SIM.step(S); SIM.nineNext(S); if (cut && v.day === 4) S = SIM.restore(SIM.serialize(S)); continue; } const r0 = S.rng; SIM.nineAct(S, nineMove(v, 'careful', R)); if (SIM.nineView(S).ph !== 'end' && S.rng !== r0) fail('дело сдвинуло кости мира'); } return ''; };
  const a = run(0); if (!a || a !== run(0)) fail('одни и те же дела — разный конец'); if (a !== run(1)) fail('после загрузки другой конец');
  const [L] = start(str, id, { wait: 1 }); if (SIM.nineAct(L, { op: 'look', to: 'place' }).ok) fail('искать можно, не решив искать'); for (let i = 0; i < 32; i++) SIM.step(L); if (SIM.nineOn(L) || L.hero.nine.end.how !== 'leave') fail('брошенный поиск не кончился сам');
  if (SIM.nineCan(L)) fail('беда может прийти сразу за бедой');
}
let lives = 0, came = 0; { // it comes by itself, not in the first year, and stops the clock
  const S0 = SIM.newWorld(27, {}); while (S0.tick < 400) SIM.step(S0); const str = SIM.serialize(S0);
  for (const a of S0.agents.filter(m => m.age >= 18 && m.age < 30 && m.group && S0._g.get(m.group)?.home && S0._g.get(m.group).leader !== m.id).slice(0, 4)) { const S = SIM.restore(str); SIM.setHero(S, a.id); S.hero.decide = 1; lives++; while (S.tick < 400 + 360 * 6 && S._a.has(a.id)) { SIM.step(S); if (SIM.nineOn(S)) { came++; if (S.tick - 400 < 270) fail('беда пришла слишком рано'); if (S.hero.stopT !== S.tick) fail('беда не остановила время'); if (SIM.nineView(S).ph !== 'new') fail('поиск начался без согласия'); break; } } }
  if (!came) fail('за шесть лет беда не пришла ни к кому');
}
for (const k of TW) if (truth[k] && truth[k][0] > 3 && !truth[k][1]) fail(`правду «${k}» не узнать`);
const say = o => Object.entries(o).map(([k, q]) => `${k} ${Math.round(100 * pc(q))}%/${q[0]}`).join(' · '); if (!hopes[1]) fail('обещанное число ни разу не сбылось'); console.log(`обещанное число поверивших сбылось ${hopes[1]} из ${hopes[0]}`);
console.log(`поисков ${games} (${JSON.stringify(kinds)}); ${say(rate)}\nвнимательный: ${say(truth)}\nразных концов ${Object.keys(ends).length}; сама беда пришла к ${came} из ${lives}`);
const C = pc(rate.careful); if (C < 0.55 || C > 0.92) fail(`внимательный доказывает в ${Math.round(C * 100)}% (нужно 55–92)`); for (const [k, top] of [['marks', 0.75], ['hasty', 0.45], ['trusting', 0.55], ['rough', 0.15], ['random', 0.15]]) if (pc(rate[k]) > top || pc(rate[k]) > C - 0.1) fail(`${k}: слишком часто удаётся, ${Math.round(100 * pc(rate[k]))}%`); if (Object.keys(ends).length < 12) fail('концов слишком мало');
const E = Object.entries(errs); if (E.length) { for (const [k, n] of E.slice(0, 25)) console.log(`  ✗ ${k} ×${n}`); console.log('nine-check: FAIL'); process.exit(1); } console.log(`nine-check: ok (${Math.round((Date.now() - T0) / 1000)} с)`);
