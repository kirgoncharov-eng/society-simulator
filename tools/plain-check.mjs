// «Понятно с первого раза»: every scene explains itself, and what an answer promises is what it does.
// Usage: node tools/plain-check.mjs [seeds=3] [years=14] [--print]
// Plays lives of heroes who answer in turn; for each scene card: the explanation is there, clean and short; the grain an
// answer promises to take or give is what moves in the store (answers with a risk: one of the two sides).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const num = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), N = num[0] || 3, YEARS = num[1] || 14, FROM = num[2] || 0, PRINT = process.argv.includes('--print');
const A = SIM.scenePlainAudit();
assert.deepEqual(A.missing, [], 'сцены без объяснения'); assert.deepEqual(A.extra, [], 'объяснения без сцены');
const BAD = /undefined|NaN|null|\[object|\{|\}|\?\||  | ,| \./, seen = {}, grainOf = L => L.map(x => /^([−+])([\d,]+) (?:мер|меры|мера)/.exec(x[0])).filter(Boolean).map(m => (m[1] === '−' ? -1 : 1) * +m[2].replace(',', '.'))[0] || 0;
const FACES = new Set(['tale.sea.shore', 'tale.thief.clue', 'tale.thief.watch', 'swan.whale']); // the unnamed are there to be seen
let cards = 0, held = 0, priced = 0;
for (let i = FROM; i < FROM + N; i++) {
  const S = SIM.newWorld(5000 + i * 77, {}); for (let d = 0; d < 200; d++) SIM.step(S);
  const pool = S.agents.filter(a => a.group && a.age >= 20 && a.age < 32); let id = pool[(i * 7) % pool.length].id, n = 0; SIM.setHero(S, id);
  const send = (kind, args) => SIM.queueDayIntent(S, { id: `p${++n}`, day: S.tick, revision: 1, kind, args });
  send('decide', { on: true }); SIM.step(S);
  while (S.tick < YEARS * 360 && S.hero && !S.hero.dead) {
    const asks = SIM.heroAsks(S).asks, x = asks[0];
    if (!x) { SIM.step(S); continue; }
    const o = x.opts[(cards + n) % x.opts.length];
    if (x.k === 'scene') {
      cards++;
      const sc = SIM.heroScenes(S).open[0], key = sc && sc.key; seen[key] = (seen[key] || 0) + 1;
      const said = [x.title, x.about, ...x.why, ...x.opts.flatMap(p => [p[1], p[2]])].join(' ');
      // («перед Инкой Младшим»: both words of the name are declined, so the first one's stem is looked for)
      for (const c of sc.cast) assert.ok(FACES.has(key) || c.id === S.hero.id || said.includes(c.name.split(' ')[0].slice(0, -1)), `${key}: ${c.name} среди участников, а карточка о нём молчит`);
      assert.ok(x.about && x.about.length > 40 && x.about.length < 330, `${key}: объяснение «${x.about}»`);
      const words = [x.about, ...x.opts.flatMap(p => (p[3] ? [...p[3].now, ...p[3].win, ...p[3].lose].map(q => q[0]).concat(p[3].odds) : []))];
      for (const w of words) assert.ok(!BAD.test(w), `${key}: «${w}»`);
      // the same gain on both sides: then the risk is about something else, and the card names it («не заметят / заметят»)
      for (const p of x.opts) { const q = p[3], both = q && q.odds && q.win.some(w => w[1] === 'gain' && q.lose.some(l => l[0] === w[0])); assert.ok(!both || q.yes, `${key}: «${p[1]}» — зерно в любом случае ваше, а в чём риск, не сказано`); }
      if (PRINT && seen[key] === 1) console.log(`\n[${key}] ${x.title}\n  ${x.about}\n  · ${x.why.join('\n  · ')}\n${x.opts.map(p => `   > ${p[1]} — ${p[2]}\n       ${p[3] ? p[3].now.map(q => q[0]).join('; ') + (p[3].odds ? ` | риск: ${p[3].odds} | да: ${p[3].win.map(q => q[0]).join('; ')} | нет: ${p[3].lose.map(q => q[0]).join('; ')}` : '') : '—'}`).join('\n')}`);
      const h = () => S._a.get(S.hero.id), w0 = h().wealth, g = o[3];

      // the same day without the answer: rations, harvest and dues come on their own and are not the answer's price
      let own = 0; if (g && x.until - S.tick > 1) { const C = SIM.restore(SIM.serialize(S)); SIM.step(C); const m = C._a.get(C.hero.id); if (m) own = m.wealth - w0; }
      send('answer', { ask: x.id, opt: o[0] }); SIM.step(S);
      if (g && h()) { priced++; const now = grainOf(g.now), may = g.odds ? [now + grainOf(g.win), now + grainOf(g.lose)] : [now], d = h().wealth - w0 - own; if (may.some(m => Math.abs(d - m) < 0.6)) held++; else if (PRINT) console.log(`   ! ${key}:${o[0]} обещано ${may.join(' / ')}, вышло ${d.toFixed(1)}`); }
    } else { send('answer', { ask: x.id, opt: o[0], keep: true }); SIM.step(S); }
  }
}
assert.ok(cards >= N * 5, `сцен мало: ${cards}`);
assert.ok(held >= priced * 0.98, `цена ответа сошлась ${held} из ${priced}`);
console.log(`plain: ${A.keys.length} сцен с объяснением; сыграно ${cards}, разных ${Object.keys(seen).length}; цена ответа сошлась ${held} из ${priced}`);
