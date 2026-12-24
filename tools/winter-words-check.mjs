// «Одна зима»: слова (docs/ONE_WINTER.md). Играем зимы подряд, как их играет один человек, и читаем всё, что он прочтёт.
// Нет сломанных строк (незакрытые концовки, undefined), и соседние партии не говорят одними и теми же словами.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const SIM = createRequire(import.meta.url)(fileURLToPath(new URL('../dist/sim.cjs', import.meta.url)));
const GAMES = +(process.argv[2] || 40), WITHIN = 0.08, NEXT = 0.2;
const die = s => { let x = s >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };
const avg = l => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), pct = x => (100 * x).toFixed(0) + '%';
const errs = [], lines = new Set();
for (const [seed, g] of [[6, 50], [4999, 60]]) {
  const S0 = SIM.newWorld(seed, {}); while (S0.tick < 1110) SIM.step(S0);
  const str = SIM.serialize(S0), where = SIM.winterWhere(S0).find(x => x.g === g), within = [], next = [];
  let prev = null;
  for (let d = 0; d < GAMES; d++) {
    const r = die(d + 9), S = SIM.restore(str), h = where.heroes[d % 3], said = [];
    SIM.winterStart(S, { g, hero: h.id, edge: h.edge, deal: d });
    let v = SIM.winterView(S), n = 0;
    const put = t => { if (!t) return; said.push(t); lines.add(t); if (/undefined|NaN|\[object|[{}<>|]/.test(t)) errs.push(`сломанная строка: ${t}`); };
    while (v.ph !== 'end' && n++ < 200) {
      if (v.ph === 'day' || v.ph === 'night') {
        const l = [...v.free.map(a => ({ a })), ...v.people.flatMap(p => p.acts.map(a => ({ a, p })))].filter(x => !x.a.off && x.a.op !== 'call' && !x.a.bad);
        const s = x => (x.a.gain || 0) * (x.p && x.p.side <= 1 && x.p.side > -3 ? 1 : 0.3) + (x.a.op === 'trail' || x.a.op === 'watch' ? 1.2 : 0) + (x.a.op === 'talk' && !x.p.want ? 1 : 0) + r() * 1.5;
        const x = l.map(y => [y, s(y)]).sort((p, q) => q[1] - p[1])[0][0], q = SIM.winterAct(S, { op: x.a.op, to: x.p ? x.p.id : 0 });
        put(q.text); q.chief.forEach(c => put(c.text));
      } else if (v.ph === 'event') {
        put(v.event.text); const o = v.event.opts.filter(x => !x.off && x.op !== 'sell');
        put(SIM.winterAct(S, { op: o[Math.floor(r() * o.length)].op }).text);
      } else if (v.ph === 'over') SIM.winterWeek(S);
      else if (v.ph === 'gather') { put(v.gather.text); put(v.gather.call); const l = v.gather.replies; put(SIM.winterAct(S, { op: l[Math.floor(r() * l.length)].op }).text); }
      else { v.votes.forEach(t => put(t.text)); SIM.winterFinish(S); }
      v = SIM.winterView(S);
    }
    if (v.ph !== 'end') errs.push(`мир ${seed}, партия ${d}: зима не кончилась`);
    // names are taken out: the same words about another man are still the same words
    const names = new RegExp(v.people.map(p => p.name.slice(0, -1)).concat(v.Lname.slice(0, -1)).join('|'), 'g');
    const L = said.filter(t => t.length > 25).map(t => t.replace(names, '#').replace(/#[а-я]*/g, '#')), set = new Set(L);
    within.push(1 - set.size / L.length); if (prev) next.push(L.filter(t => prev.has(t)).length / L.length); prev = set;
  }
  console.log(`мир ${seed}: повторы внутри партии ${pct(avg(within))}, со вчерашней партией ${pct(avg(next))}`);
  if (avg(within) > WITHIN) errs.push(`мир ${seed}: внутри партии повторяется ${pct(avg(within))} строк, можно ${pct(WITHIN)}`);
  if (avg(next) > NEXT) errs.push(`мир ${seed}: со вчерашней партией совпадает ${pct(avg(next))} строк, можно ${pct(NEXT)}`);
}
console.log(`разных строк ${lines.size}`);
if (errs.length) { console.error([...new Set(errs)].slice(0, 20).join('\n')); process.exit(1); }
console.log('winter-words-check: ok');
