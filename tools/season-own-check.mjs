// «Правда о вас» и свои случаи у каждого дела (docs/HERO.md). What the game says of the player's own deeds is true: every
// cause in «Девять дней» is checked against the world, and where there is none it is said as somebody's belief. A season's
// work brings a question of its own; an answer given after the season has turned still stands; after an answer the player
// is told whether he is closer to his aim, and the number is the world's own; a host lets slip only what is so.
// node tools/season-own-check.mjs [миров]
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), NW = +(process.argv[2] || 14), T0 = Date.now(), errs = {}, works = {}, seen = {}, why = {};
const fail = s => { const k = String(s).slice(0, 200); errs[k] = (errs[k] || 0) + 1; };
const broken = /undefined|NaN|\[object|\$\{/, trust = (S, p, q) => (S._a.get(p).trust[q] || 0);
let n = 0, goals = 0, late = 0, told = 0;
const order = (S, k, args) => SIM.queueDayIntent(S, { id: `o${++n}`, day: S.tick, revision: 1, kind: k, args });
const fits = (S, a) => a.group && S._g.get(a.group).home && a.age >= 18 && a.age < 32 && S._g.get(a.group).leader !== a.id && !a.captive;

/* --- the causes of «Девять дней» --- */
// what the player would have done himself: it may be said only when the world remembers it
const DEED = /^вы (?!молитесь|собираете|моложе)|^ваши? /, BELIEF = /^(он|она) (уверена?|думает|говорит|считает)/;
function nineCauses(S, id) {
  const W = S.hero.nine, a = S._a.get(id), g = S._g.get(a.group), L = g.leader;
  for (const s of W.sus) {
    const y = W.why[s], m = S._a.get(s), bad = t => fail(`причина «${y.k}» неправда: ${t} (${m.name})`); why[y.k] = (why[y.k] || 0) + 1;
    if (y.k === 'old' && !(m.bonds[id] && m.bonds[id][3] === y.w)) bad(y.w);
    if (y.k === 'word' && !S.oaths.some(o => o.by === id && o.to === s && o.st === 'broken')) bad('слово');
    if (y.k === 'owe' && !S.oaths.some(o => o.by === s && o.to === id && o.k === 'grain')) bad('долг');
    if (y.k === 'child' && !(m.bio.some(q => q[1] === 'childDied') && S.kids.some(k => k.mo === id || k.fa === id))) bad('дети');
    if ((y.k === 'side' || y.k === 'seat') && !(S.hero.task && S.hero.task.k === 'canvass' && L !== id)) bad('герой никого не собирал');
    if (y.k === 'cold' && !(trust(S, s, id) < 0)) bad('доверие');
    if (y.k === 'god' && a.faith === m.faith) bad('вера');
    if (y.k === 'love' && !(S._a.get(id).spouse && trust(S, s, S._a.get(id).spouse) > 0.3)) bad('чужая семья');
    if (y.k === 'empty' && !(m.wealth < 1)) bad('пустой мешок');
    if (y.k === 'young' && !(m.age > a.age)) bad('возраст');
    if (y.k === 'roof' && !m.lodger) bad('постой');
  }
  W.old = 1;
  for (const p of SIM.nineView(S).people) { if (broken.test(JSON.stringify(p))) fail(`строка: ${JSON.stringify(p).slice(0, 160)}`); const k = W.why[p.id] && W.why[p.id].k; if (p.why && DEED.test(p.why) && !['word', 'rich'].includes(k)) fail(`игра приписывает герою: «${p.why}»`); if (p.why && ['laugh', 'land', 'goat', 'well', 'luck', 'forgot', 'shade'].includes(k) && !BELIEF.test(p.why)) fail(`выдумка сказана как правда: «${p.why}»`); }
}

/* --- what a host lets slip and the evening at the fire: true in the world --- */
function caseTrue(S, x, id) {
  const g = S._g.get(S._a.get(id).group), name = t => g.members.map(q => S._a.get(q)).find(m => m && m.name === t);
  if (x.c === 'letSlip') for (const [, short] of x.slips) {
    const m = name(short.replace(/^[^А-ЯЁ]*/, '').split(', ')[0]); told++;
    if (/^вас не любит/.test(short) && !(m && trust(S, m.id, id) < 0)) fail(`проговорились неправду: ${short}`);
    if (/^на место вождя метит/.test(short) && !(m && (m.goals || []).some(q => q.k === 'power' && !q.end))) fail(`проговорились неправду: ${short}`);
    if (/^вождём недовольны/.test(short) && !(m && trust(S, m.id, g.leader) < 0)) fail(`проговорились неправду: ${short}`);
  }
  if (x.c === 'firstNight' && new Set(x.traits).size !== x.traits.length) fail('про двоих сказано одно и то же');
  if (['firstNight', 'nightGuest'].includes(x.c)) for (const q of [x.who, x.w2, x.c === 'firstNight' ? x.A : null]) if (q != null && S._a.get(q).age < 18) fail('на посиделках тот, кому нет восемнадцати');
}

// the last worlds are young: there are still bachelors to sit at the fire with, and only the gatherings are played there
const YOUNG = 6;
for (let i = 0; i < NW + YOUNG; i++) {
  const young = i >= NW, W = SIM.newWorld(37 * (i + 1), {}); while (W.tick < (young ? 100 : i % 2 ? 400 : 1100)) SIM.step(W); const str = SIM.serialize(W);
  for (const h of W.agents.filter(a => fits(W, a) && !(young && a.spouse)).sort((p, q) => (p.spouse ? 1 : 0) - (q.spouse ? 1 : 0) || p.id - q.id).slice(0, 4)) {
    const S1 = SIM.restore(str); SIM.setHero(S1, h.id); S1.hero.decide = 1;
    for (const canvass of [0, 1]) { const Q = SIM.restore(SIM.serialize(S1)); if (canvass) Q.hero.task = { k: 'canvass', t: Q.tick, days: 0, got: 0 }; if (SIM.nineBegin(Q, {}).ok) nineCauses(Q, h.id); }
    let x0 = null; for (let d = 0; d < 30 && !x0; d++) { SIM.step(S1); x0 = SIM.heroAsks(S1).asks.find(x => x.k === 'season'); } if (!x0 || !S1._a.has(h.id)) continue;
    const s1 = SIM.serialize(S1), dayTo = (S, t) => t - S.tick;
    for (const o of x0.opts.filter(q => !young || q[0] === 'court')) {
      const S = SIM.restore(s1), t0 = S.tick; order(S, 'answer', { ask: x0.id, opt: o[0] }); const done = new Set([x0.id]); let asked = 0, whole = false;
      for (let d = 0; d < 110 && !S.hero.dead && S._a.has(h.id); d++) {
        SIM.step(S); let end = false;
        for (const x of SIM.heroAsks(S).asks) {
          if (done.has(x.id)) continue; done.add(x.id); if (x.k === 'season') { end = true; whole = dayTo(S, t0) <= -60; break; } asked++;
          if (broken.test(JSON.stringify([x.title, x.why, x.opts]))) fail(`строка: ${x.title}`);
          if (x.k !== 'case') { order(S, 'answer', { ask: x.id, opt: x.def }); continue; }
          seen[x.c] = (seen[x.c] || 0) + 1; caseTrue(S, x, h.id);
          if ((seen[x.c] <= 6)) for (const p of x.opts) { // every answer, on a copy: words, and the aim counted by the world itself
            const Q = SIM.restore(SIM.serialize(S)), P0 = SIM.heroPower(Q), L0 = Q.hero.logs || 0; order(Q, 'answer', { ask: x.id, opt: p[0] }); SIM.step(Q); const l = Q.hero.last1; if (!l || l.title !== x.title || !l.txt || broken.test(l.txt)) fail(`${x.c}/${p[0]}: ответ без слов: ${l && l.txt}`);
            if (l && /^Поздно/.test(l.txt || '')) fail(`${x.c}: ответ пропал: ${l.txt}`); if (l && l.goal) { goals++; if (o[0] === 'canvass' && !l.goal.txt.includes(`было ${P0.n}`)) fail(`шаг к цели считает не то: ${l.goal.txt} (в мире было ${P0.n})`); if (x.c === 'oldOak' && !(l.goal.up && Q.hero.logs > L0 + 1.5)) fail('дуб не прибавил брёвен'); }
          }
          if (late < 12 && ['sleeper', 'whatForMe', 'oldOak', 'thanks', 'dispute'].includes(x.c)) { late++; const Q = SIM.restore(SIM.serialize(S)); Q.hero.task = null; order(Q, 'answer', { ask: x.id, opt: x.opts[0][0] }); SIM.step(Q); if (/^Поздно/.test(Q.hero.last1.txt || 'Поздно')) fail(`${x.c}: сезон кончился, и ответ пропал`); }
          order(S, 'answer', { ask: x.id, opt: x.def });
        }
        if (end) break;
      }
      if (whole) { const w = works[o[0]] || (works[o[0]] = [0, 0]); w[0]++; if (!asked) w[1]++; }
    }
  }
}
const all = Object.values(works).reduce((s, w) => [s[0] + w[0], s[1] + w[1]], [0, 0]);
if (all[0] < 40) fail(`мало сезонов: ${all[0]}`); if (all[1] / all[0] > 0.04) fail(`пустых сезонов ${all[1]} из ${all[0]}`);
for (const [k, [m, e]] of Object.entries(works)) if (m >= 8 && e / m > 0.15) fail(`«${k}»: пустых сезонов ${e} из ${m}`);
for (const c of ['firstNight', 'sleeper', 'whatForMe', 'letSlip', 'oldOak']) if (!seen[c]) fail(`случай «${c}» ни разу не пришёл`);
if (!goals) fail('шаг к цели ни разу не сказан'); if (!late) fail('поздний ответ не проверен');
console.log(`сезонов ${all[0]}, пустых ${all[1]}; случаи ${JSON.stringify(seen)}\nпричины ${JSON.stringify(why)}\nшагов к цели ${goals}, проговорились ${told}, поздних ответов ${late}`);
const E = Object.entries(errs); if (E.length) { for (const [k, c] of E.slice(0, 25)) console.log(`  ✗ ${k} ×${c}`); console.log('season-own-check: FAIL'); process.exit(1); } console.log(`season-own-check: ok (${Math.round((Date.now() - T0) / 1000)} с)`);
