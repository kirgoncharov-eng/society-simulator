// Ш6 «Летописец»: node tools/chron-check.mjs [миров] [лет] [--report=путь.md]
// The chronicler keeps the measure of a hero's life (src/engine/58-chronicler.js). Checked:
// 1. The rhythm. The same heroes live ten years with the chronicler and without it (S.noChronicler): with it, no request
//    of the village (an ambient scene) comes in the quiet after a heavy turn or when two scenes came within 60 days; the
//    black swans come into the silences (most after 120 days and more without a scene); never more than 8 scenes a year with it, and
//    fewer in the fullest year than without it. The roads of the election he has called himself are one event (ROAD).
//    The years without any scene are counted with and without it (the chronicler measures, it does not make scenes:
//    a year with nothing in it is a matter of the scenes' own number, Ш5).
// 2. The voice. One line a season, every line filled (no '?', 'undefined', '{'), never the same line twice running,
//    many kinds of line over the lives, the chronicler's hints at what the hero does not know not oftener than once a year.
// 3. Black swans. Not oftener than once in three years of a life, each ends (by the hero's answer or by itself); staged
//    on old islands, every swan changes the world for real (a house burns, the store or the herds change) and the
//    answers end it differently.
//    Whether they come into silences is asked of many lives (--swans=16, a run of its own): six lives give about three
//    swans, and the median of three is chance (review 8: 114, 116, 182). The sixteen begin with the same six.
// 4. The world without a hero is not touched: a world with no hero has no S.chron (world-same-check runs the whole step).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const NUM = process.argv.slice(2).filter(x => /^\d+$/.test(x)), WORLDS = +(NUM[0] || 6), YEARS = +(NUM[1] || 10);
const repArg = process.argv.find(x => x.startsWith('--report='));
const BAD = /undefined|NaN|\{|\}|(^|[\s«(—])\?|null/;
const hashPick = (s, n) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % n; };
// «Старший на острове»: the hero has called the chiefs himself, and every road of these sixty days is his own move, as in the
// winter against the chief. The whole circle is one event of the year, with a measure of its own; what falls on him after it
// (a debt, a raid, a quarrel to judge, a rival who defies him) is counted as any other scene.
const ROAD = /^elder\.(go|both|bread|feud|fear|pride|doubt|drink|roof|again|meet|turn|tie|won|lost)$/, CIRCLE_TOP = 18;
// «Против вас» (58-mut) is such an event too: thirty days, once in some years, and every evening of them is the hero's own move
// …and the hungry winter (58-hungry): from the rain to the warm days it is one story, and hungry-check counts its evenings
const storyOf = k => (ROAD.test(k) ? 'сход вождей' : k.startsWith('mut.') ? '«Против вас»' : k.startsWith('hungry.') ? '«Голодная зима»' : '');
const WARM = new Map();
function warm(seed, years) {
  const k = `${seed}:${years}`;
  if (!WARM.has(k)) { const S = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * years; d++) SIM.step(S); WARM.set(k, SIM.serialize(S)); }
  return SIM.restore(WARM.get(k));
}
const heroOf = S => S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 28 && a.age < 50 && S._g.get(a.group).members.length >= 8 && S._g.get(a.group).leader !== a.id).sort((a, b) => a.id - b.id)[0];

// 1 + 2: lives with and without the chronicler; the answers are any offered (a hash of the question)
function live(seed, years, off) {
  const S = warm(seed, years);
  if (off) S.noChronicler = true;
  SIM.setHero(S, heroOf(S).id);
  let n = 0;
  const q = (kind, args) => { const id = 'c' + ++n; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  q('decide', { on: true }); SIM.step(S);
  const t0 = S.tick, seen = new Set(), byYear = new Array(YEARS).fill(0), opened = [], bad = [], circles = [];
  let pace = SIM.heroChronicle(S), hush = false; // hush: the clock has not stopped for two and a half months, and somebody is let in to break the silence (Фаза А)
  while (S.tick < t0 + YEARS * 360) {
    if (S.hero.dead || !S._a.get(S.hero.id)) {
      const H0 = S.hero.id, kid = S.agents.filter(m => (m.mother === H0 || m.father === H0) && m.age >= 16).sort((x, y) => y.age - x.age || x.id - y.id)[0];
      if (!kid) break;
      SIM.setHero(S, kid.id); q('decide', { on: true }); SIM.step(S); continue;
    }
    for (const x of SIM.heroAsks(S).asks) {
      const xk = `${S.hero.id}:${x.id}`; // an heir's questions are counted from one again
      if (seen.has(xk)) continue;
      seen.add(xk);
      const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id);
      if (sc) {
        const story = storyOf(sc.key), O = story && circles.filter(c => c.story === story).pop(), own = O && S.tick - O.t < (story === 'сход вождей' ? 200 : story === '«Голодная зима»' ? 240 : 60);
        if (own) O.n++; else { if (story) circles.push({ story, t: S.tick, n: 1 }); byYear[Math.min(YEARS - 1, Math.floor((S.tick - t0) / 360))]++; }
        // the rhythm: what the chronicler said the evening before
        if (!off && sc.ambient) {
          if (pace.quietUntil != null && pace.quietUntil > sc.t + 1) bad.push(`${seed}: ${sc.key} в тишине после «${pace.quietWhy}» (день ${sc.t}, тишина до ${pace.quietUntil})`);
          const near = opened.filter(o => sc.t - o.t < 60 && sc.t - o.t > 0).length;
          if (near >= 2 && !hush) bad.push(`${seed}: ${sc.key} третьей сценой за 60 дней (день ${sc.t})`);
        }
        opened.push({ t: sc.t, key: sc.key, ambient: sc.ambient });
      }
      const ids = x.opts.map(o => o[0]);
      q('answer', { ask: x.id, opt: ids[hashPick(`${S.seed}|${x.id}`, ids.length)] });
    }
    const P = SIM.heroPace(S); hush = !!P && (P.still || P.quiet >= P.top[2] - 1); // as it stood in the morning
    SIM.step(S);
    pace = SIM.heroChronicle(S);
  }
  const C = SIM.heroChronicle(S), gaps = opened.map((o, i) => (i ? o.t - opened[i - 1].t : o.t - t0)).concat(opened.length ? [S.tick - opened[opened.length - 1].t] : [S.tick - t0]);
  // a line that ended (no grown heir) is counted for the years it lived
  return { seed, years, off, S, C, byYear: byYear.slice(0, Math.max(1, Math.ceil((S.tick - t0) / 360 - 0.05))), opened, bad, circles, gap: Math.max(...gaps), yrs: (S.tick - t0) / 360 };
}
const seedOf = i => 9000 + i * 1471, warmOf = i => (i % 2 ? 22 : 3);
const swanArg = process.argv.find(x => x.startsWith('--swans'));
if (swanArg) {
  const n = +(swanArg.split('=')[1] || 16), q = [];
  for (let i = 0; i < n; i++) { q.push(...live(seedOf(i), warmOf(i), false).C.swans.map(w => w.quiet).filter(v => v != null)); WARM.clear(); }
  q.sort((x, y) => x - y);
  console.log(`чёрные лебеди: жизней ${n}, лебедей ${q.length}, дней тишины перед ними ${q.join(', ')}`);
  assert.ok(q.length >= 5, `лебедей хватает, чтобы судить (${q.length})`);
  assert.ok(q[Math.floor(q.length / 2)] >= 120, `чёрные лебеди приходят в тишину: дней тишины перед ними ${q.join(', ')}`);
  process.exit(0);
}
const pairs = [];
for (let i = 0; i < WORLDS; i++) { const seed = seedOf(i), y = warmOf(i); pairs.push([live(seed, y, true), live(seed, y, false)]); }
const sum = (rs, f) => rs.reduce((s, r) => s + f(r), 0);
const OFF = pairs.map(p => p[0]), ON = pairs.map(p => p[1]);
const row = (name, rs) => `| ${name} | ${(sum(rs, r => r.opened.length) / sum(rs, r => r.yrs)).toFixed(1)} | ${sum(rs, r => r.byYear.filter(v => !v).length)} из ${sum(rs, r => r.byYear.length)} | ${Math.round(sum(rs, r => r.gap) / rs.length)} | ${Math.max(...rs.map(r => Math.max(...r.byYear)))} | ${sum(rs, r => r.opened.filter(o => o.key.startsWith('swan.')).length)} |`;
const lines = [`Миров: ${WORLDS} (половина — остров через 3 года, половина — через 22), лет: ${YEARS}, ответы любые (хэш вопроса). Одни и те же герои без летописца и с ним:`, '',
  '| | сцен в год | лет без сцен | самая долгая тишина, дней (сред.) | больше всего сцен за год | чёрных лебедей |', '|---|---|---|---|---|---|', row('без летописца', OFF), row('с летописцем', ON)];
lines.push('', 'Дней тишины перед чёрным лебедем: ' + (ON.flatMap(r => r.C.swans.map(w => w.quiet)).filter(v => v != null).sort((x, y) => x - y).join(', ') || '—'));
lines.push('', '| мир | по годам без летописца | по годам с летописцем | лебеди |', '|---|---|---|---|');
for (const [a, b] of pairs) lines.push(`| ${a.seed}${a.years > 10 ? ' (старый)' : ''} | ${a.byYear.join(' ')} | ${b.byYear.join(' ')} | ${b.C.swans.map(w => `г.${Math.floor(w.t / 360)} ${w.k}`).join(', ') || '—'} |`);
// 2: the voice
const kinds = {}, voice = [];
for (const r of ON) {
  const L = r.C.lines.slice().reverse();
  for (const [i, l] of L.entries()) {
    kinds[l.kind] = (kinds[l.kind] || 0) + 1;
    assert.ok(!BAD.test(l.text) && !BAD.test(l.hint), `${r.seed}: строка летописца заполнена: «${l.text} ${l.hint}»`);
    if (i) assert.notEqual(l.text, L[i - 1].text, `${r.seed}: одна и та же строка два сезона подряд: «${l.text}»`);
  }
  const hints = L.filter(l => l.hint);
  for (let i = 1; i < hints.length; i++) assert.ok(hints[i].t - hints[i - 1].t >= 360, `${r.seed}: намёки летописца чаще раза в год`);
  assert.ok(L.length >= Math.floor(r.yrs * 4) - 2, `${r.seed}: строка каждый сезон (${L.length} за ${r.yrs.toFixed(1)} лет)`);
  // 3: swans in the lives
  const sw = r.C.swans.slice().reverse();
  for (let i = 1; i < sw.length; i++) assert.ok(sw[i].t - sw[i - 1].t >= 360 * 3, `${r.seed}: чёрные лебеди чаще раза в три года`);
  for (const w of sw) assert.ok(w.end != null || r.S.tick - w.t <= 30, `${r.seed}: лебедь ${w.k} кончился`);
}
lines.push('', 'Строки летописца по видам: ' + Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
const best = ON.slice().sort((x, y) => y.C.lines.filter(l => l.kind !== 'empty').length - x.C.lines.filter(l => l.kind !== 'empty').length)[0];
voice.push(`\n### Летопись героя, мир ${best.seed} (${best.years > 10 ? 'старый' : 'молодой'} остров)`);
for (const l of best.C.lines.slice().reverse()) voice.push(`- г.${Math.floor(l.t / 360)}: ${l.text}${l.hint ? ` *${l.hint}*` : ''}`);
const swanLife = ON.flatMap(r => r.C.swans.map(w => `- ${r.seed}, г.${Math.floor(w.t / 360)}: ${w.k} → ${w.mode || '—'}: ${w.say}`));
voice.push('', '### Чёрные лебеди в жизнях', ...swanLife);
console.log(lines.join('\n')); console.log(voice.join('\n'));

// 3: every swan staged on an old island and answered every way
const OLD = [10471, 13413, 16355, 9000 + 1471, 9000 + 3 * 1471];
const staged = {}, ends = {};
function stage(seed, k) {
  const S = warm(seed, 22), h = heroOf(S); if (!h) return null;
  SIM.setHero(S, h.id); let n = 0;
  const q = (kind, args) => { const id = 's' + ++n; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  q('decide', { on: true }); SIM.step(S);
  if (k === 'fire') for (let d = 0; d < 360 && SIM.seasonOf(S.tick, S.climate) !== 0; d++) SIM.step(S);
  // the asks already open fall to their defaults first
  for (let d = 0; d < 20; d++) { for (const x of SIM.heroAsks(S).asks) q('answer', { ask: x.id, opt: x.def }); SIM.step(S); }
  const w = SIM.swanStage(S, k); if (!w) return null;
  const before = SIM.serialize(S);
  return { before, w };
}
function answerSwan(snap, k, opt) {
  const S = SIM.restore(snap); let n = 0;
  const q = (kind, args) => { const id = 'w' + ++n; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  const g = S._g.get(S.chron.swan.g), hero = S._a.get(S.hero.id);
  const herds = () => g.members.reduce((s, id) => s + ((S._a.get(id) || {}).herd || 0), 0);
  const was = { store: g.treasury, herds: herds(), w: hero.wealth, rep: hero.rep || 0 };
  for (let d = 0; d < 10; d++) {
    for (const x of SIM.heroAsks(S).asks) {
      const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id);
      if (sc && sc.key === `swan.${k}`) {
        if (!x.opts.some(o => o[0] === opt)) return { no: true };
        const id = q('answer', { ask: x.id, opt }); SIM.step(S);
        const res = S.intentResults[id] && S.intentResults[id].result;
        for (const t of [x.title, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) assert.ok(!BAD.test(t), `swan.${k}: незаполненный текст «${t}»`);
        const rec = S.chron.swans[0];
        return { title: x.title, why: x.why.join('; '), label: x.opts.find(o => o[0] === opt)[1], said: res && (res.said || res.why), mode: rec.mode, say: rec.say,
          store: +(g.treasury - was.store).toFixed(1), herds: +(herds() - was.herds).toFixed(1), w: +(hero.wealth - was.w).toFixed(1), rep: +((hero.rep || 0) - was.rep).toFixed(2),
          bonds: S.agents.filter(m => m.bonds && m.bonds[hero.id] && m.bonds[hero.id][1] >= S.chron.swans[0].t).map(m => m.bonds[hero.id][0]).join(',') || '—' };
      }
      q('answer', { ask: x.id, opt: x.def });
    }
    SIM.step(S);
  }
  return null;
}
const OPTS = { fire: ['a', 'b', 'c', 'd'], whale: ['a', 'b', 'c'], murrain: ['a', 'b', 'c'], hoard: ['a', 'b', 'c', 'd'] };
const table = ['', '### Чёрные лебеди, прицельно (старые острова; один и тот же мир, разные ответы)', '', '| лебедь | ответ | исход | зерно героя | общий амбар | скот деревни | имя | новые узы к герою |', '|---|---|---|---|---|---|---|---|'];
for (const k of Object.keys(OPTS)) {
  for (const seed of OLD) {
    const st = stage(seed, k); if (!st) continue;
    if (k === 'fire') { const S = SIM.restore(st.before), ow = S._a.get(st.w.ow); assert.ok(S._g.get(st.w.g).houses.some(h => h.owner === ow.id && h.ruined && h.ruin === 'burnt'), 'пожар: дом сгорел в мире'); }
    const res = {};
    for (const o of OPTS[k]) { const r = answerSwan(st.before, k, o); if (r && !r.no) res[o] = r; }
    if (Object.keys(res).length < 2) continue;
    staged[k] = `${seed}: ${Object.values(res)[0].title} — ${Object.values(res)[0].why}`;
    for (const [o, r] of Object.entries(res)) table.push(`| ${k} | ${o}: ${r.label} | ${r.said} | ${r.w} | ${r.store} | ${r.herds} | ${r.rep} | ${r.bonds} |`);
    const sig = Object.values(res).map(r => `${r.mode}|${r.store}|${r.herds}|${r.w}|${r.bonds}`);
    assert.ok(new Set(sig).size >= 2, `${k}: ответы кончаются по-разному`);
    ends[k] = res; break;
  }
}
console.log(table.join('\n'));
for (const k of Object.keys(OPTS)) assert.ok(staged[k], `чёрный лебедь ${k} поставлен на каком-то мире`);
// what each swan must do to the world
assert.ok(ends.murrain.a.herds > ends.murrain.c.herds, `мор: забить больных — скота пало меньше, чем промолчать (${ends.murrain.a.herds} / ${ends.murrain.c.herds})`);
assert.ok(ends.whale.a.store > 0 && ends.whale.a.rep > ends.whale.c.rep, 'кит: позвать всех — в амбаре прибыло, имя выросло');
assert.ok(ends.hoard.a.store > 0 && ends.hoard.c.bonds.includes('debt'), 'клад: в амбар — амбару, бедному — его благодарность');
assert.ok(ends.fire.a.bonds.includes('debt') && ends.fire.a.w < 0, 'пожар: приютить погорельцев — дорого, но они обязаны');
if (repArg) writeFileSync(repArg.slice(9), lines.join('\n') + '\n' + voice.join('\n') + '\n' + table.join('\n') + '\n');
// 1: the rhythm
for (const r of ON) for (const b of r.bad) assert.fail(b);
// no swan on the heels of a scene; that most come after 120 days of silence is asked of more lives (--swans)
const quiet = ON.flatMap(r => r.C.swans.map(w => w.quiet)).filter(v => v != null).sort((x, y) => x - y);
assert.ok(quiet.length && quiet[0] >= 90, `чёрный лебедь не приходит следом за сценой: дней тишины перед ними ${quiet.join(', ')}`);
// the game always has the chronicler: the limit is for it; without it (the control) the same lives have fuller years
const top = rs => Math.max(...rs.map(r => Math.max(...r.byYear)));
for (const r of ON) assert.ok(Math.max(...r.byYear) <= 8, `${r.seed}: не цирк (${Math.max(...r.byYear)} сцен за год)`);
for (const r of ON) for (const c of r.circles) assert.ok(c.n <= CIRCLE_TOP, `${r.seed}: ${c.story} с дня ${c.t}: ${c.n} вопросов`);
assert.ok(top(ON) < top(OFF), `летописец держит меру: самый полный год с ним ${top(ON)}, без него ${top(OFF)}`);
// 4
const W0 = SIM.newWorld(4242, {}); for (let d = 0; d < 400; d++) SIM.step(W0); assert.equal(W0.chron, undefined, 'мир без героя: летописца нет');
if (repArg) writeFileSync(repArg.slice(9), lines.join('\n') + '\n' + voice.join('\n') + '\n' + table.join('\n') + '\n');
console.log('chron-check: ок');
