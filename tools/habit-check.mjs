// КМ8 «Без однообразия»: node tools/habit-check.mjs [сколько-островов=6] [лет=6]
// The same young settler lives the same life twice on each island: once answering the season's question every season
// (as before), once keeping to his choice (answer with keep). The second life must ask about the season's work far less
// often, call the player back when something changes (and say what), and survive save/load in the middle of a habit.
// Islands: 5000 + i·7919, as in the audit and in GPT-6.3 Astra's 120 lives (PR #176). The hero: the first free
// villager aged 17–25 who is not a leader, as Astra took him.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const NUMS = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const W = NUMS[0] || 6, Y = NUMS[1] || 6;
let n = 0;
const order = (S, kind, args) => { const id = `k${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} did not queue`); return id; };
const heroOf = S => S.agents.filter(a => a.age >= 17 && a.age <= 25 && a.group && S._g.get(a.group)?.home !== undefined && a.role !== 'leader').sort((x, y) => x.id - y.id)[0];

// strategies: the first offered option of the list is chosen (the plain habits Astra tried, plus a life with a plan)
const STRATS = { serve: ['serve'], hunt: ['hunt', 'serve'], help: ['help', 'serve'], plan: ['roof', 'court', 'help', 'serve'], learn: ['learn', 'hunt', 'serve'] };

function live(seed, pick, keep, years, cut) {
  n = 0; // the same order ids in both lives, so the same worlds can be compared byte for byte
  const S0 = SIM.newWorld(seed, {});
  const h = heroOf(S0); SIM.setHero(S0, h.id); order(S0, 'decide', { on: true });
  let S = S0;
  const r = { season: 0, cases: 0, auto: 0, calls: {}, why: [], wed: 0 }, answered = new Set();
  for (let d = 0; d < 360 * years; d++) {
    if (cut && d === cut) S = SIM.restore(SIM.serialize(S)); // save and load in the middle of a life
    for (const x of SIM.heroAsks(S).asks) {
      if (answered.has(x.id)) continue;
      answered.add(x.id);
      if (x.k === 'season') {
        r.season++;
        const call = (x.why || []).find(w => w.startsWith('вас позвали: '));
        if (call) r.why.push(call.slice(13));
        const opt = pick.find(k => x.opts.some(o => o[0] === k)) || x.def;
        order(S, 'answer', keep ? { ask: x.id, opt, keep: true } : { ask: x.id, opt });
      } else { if (x.k === 'case') r.cases++; if (x.k === 'wed') r.wed++; order(S, 'answer', { ask: x.id, opt: x.k === 'wed' ? 'yes' : x.def }); }
    }
    SIM.step(S);
    if (!S._a.get(h.id) || S.hero.dead) break;
  }
  const St = S.stats.asks || {};
  r.auto = St.habitAuto || 0;
  for (const [k, v] of Object.entries(St)) if (k.startsWith('habitStop_')) r.calls[k.slice(10)] = v;
  r.past = (SIM.heroSeason(S) || { past: [] }).past;
  r.state = SIM.serialize(S);
  return r;
}

// 1. a kept habit survives save/load in the middle of it: the same world after
{
  const a = live(5000, STRATS.hunt, true, 3), b = live(5000, STRATS.hunt, true, 3, 500);
  assert.ok(a.auto > 0, 'the habit never went on by itself');
  assert.equal(a.state, b.state, 'save/load in the middle of a habit changed the world');
  console.log(`✓ привычка переживает сохранение и загрузку (5000, промысел, 3 года: ${a.auto} сезонов по привычке)`);
}
// 2. the order «habit»: give it up, change the mark
{
  const S = SIM.newWorld(12919, {}), h = heroOf(S); SIM.setHero(S, h.id); order(S, 'decide', { on: true });
  let set = false;
  for (let d = 0; d < 400 && !(set && S.hero.habit); d++) {
    for (const x of SIM.heroAsks(S).asks) if (x.k === 'season' && !set) { set = true; order(S, 'answer', { ask: x.id, opt: 'serve', keep: true }); }
    SIM.step(S);
  }
  assert.ok(S.hero.habit && S.hero.habit.k === 'serve', 'keep did not set a habit');
  order(S, 'habit', { by: h.id, low: 8 }); SIM.step(S);
  assert.equal(S.hero.habit.low, 8, 'the mark did not change');
  assert.equal(SIM.heroSeason(S).habit.calls[0], 'запас станет меньше 8 мер');
  order(S, 'habit', { by: h.id, off: true }); SIM.step(S);
  assert.ok(!S.hero.habit, 'the habit was not given up');
  console.log('✓ приказ «привычка»: меняется мера, привычку можно бросить');
}
// 3. the same lives with and without habits
const rows = [], calls = {}, whys = new Map();
let q0 = 0, q1 = 0, c0 = 0, c1 = 0;
for (let i = 0; i < W; i++) {
  const seed = 5000 + i * 7919;
  for (const [name, pick] of Object.entries(STRATS)) {
    const a = live(seed, pick, false, Y), b = live(seed, pick, true, Y);
    q0 += a.season; q1 += b.season; c0 += a.cases; c1 += b.cases;
    for (const [k, v] of Object.entries(b.calls)) calls[k] = (calls[k] || 0) + v;
    for (const w of b.why) { const k = w.replace(/«[^»]*»/g, '«…»').replace(/\d+([,.]\d+)?/g, 'N').replace(/у [А-ЯЁ]\S+/g, 'у …').replace(/семье [А-ЯЁ]\S+/g, 'семье …'); whys.set(k, (whys.get(k) || 0) + 1); }
    rows.push([seed, name, a.season, b.season, b.auto]);
  }
}
console.log(`\nОдни и те же жизни, ${W} островов × ${Object.keys(STRATS).length} привычек × ${Y} лет:`);
console.log('остров  дело    вопросов о деле: каждый сезон → с привычкой (сезонов по привычке)');
for (const [s, k, a, b, auto] of rows) console.log(`${String(s).padStart(6)}  ${k.padEnd(6)}  ${String(a).padStart(3)} → ${String(b).padStart(3)} (${auto})`);
console.log(`\nВсего вопросов о деле: ${q0} → ${q1} (${Math.round(100 * q1 / q0)} %). Случаев сезона: ${c0} → ${c1}.`);
console.log('Почему позвали игрока:', Object.entries(calls).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', '));
for (const [w, v] of [...whys].sort((x, y) => y[1] - x[1]).slice(0, 12)) console.log(`  ${String(v).padStart(3)} × ${w}`);
assert.ok(q1 * 2 <= q0, `вопросов о деле не вдвое меньше: ${q0} → ${q1}`);
console.log('\n✓ вопросов о деле на сезон — вдвое меньше и реже');
