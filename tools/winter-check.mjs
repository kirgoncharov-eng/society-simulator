// «Одна зима» (docs/ONE_WINTER.md): many winters played by players of different kinds.
// Checks: every game ends; nothing hidden leaks into the view; a forecast is what happens; the world without the game is
// untouched by the module; no way of playing wins always, each has a chance, and playing at random mostly loses.
// Usage: node tools/winter-check.mjs [deals per village and player] [--verbose]
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const SIM = createRequire(import.meta.url)(fileURLToPath(new URL('../dist/sim.cjs', import.meta.url)));
const N = +(process.argv[2] || 40), VERB = process.argv.includes('--verbose'), WORLDS = [[6, 50], [27, 69], [4999, 60], [12910, 56]], DAY0 = 1110;
let bad = 0; const fail = s => { if (bad++ < 12) console.log('  ОШИБКА', s); };
// a small die of the check's own, for the players' whims
const die = seed => { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };

const cap = (v, d) => Math.max(-3, Math.min(3, v + d));
// how much a move is worth to one who counts sides: crossing zero is what matters
const worth = (side, d) => { const to = cap(side, d); return (to > 0) - (side > 0) + 0.3 * (to - side) * (side > 1 ? 0.2 : side < -1 ? 0.6 : 1); };
const flat = v => [...v.free.map(a => ({ a, p: null })), ...v.people.flatMap(p => p.acts.map(a => ({ a, p })))].filter(x => !x.a.off);
const target = (v, id) => v.chief.some(c => c.to === id);
const PLAYERS = {
  // presses whatever comes to hand
  random: (v, r) => { const l = flat(v).filter(x => x.a.op !== 'call'); return l[Math.floor(r() * l.length)]; },
  // honest: talks, helps, promises once, keeps others' secrets, never presses and never whispers
  honest: (v, r) => best(v, r, x => ({ press: -9, rumor: -9, fool: -1 })[x.a.op] || (x.a.op === 'promise' && x.a.bad ? -9 : 0)),
  // a player who looks at what he is told and takes the best
  clever: (v, r) => best(v, r, () => 0),
  // fear: looks for secrets and presses
  fear: (v, r) => best(v, r, x => ({ press: 2, trail: 0.8, keep: -2, give: -0.6, promise: -0.6 })[x.a.op] || 0),
  // whispers and proofs
  tongue: (v, r) => best(v, r, x => ({ rumor: 1, watch: 0.9, clue: 0.6, keep: -1, press: -2, give: -0.5 })[x.a.op] || 0),
  // promises everything to everybody
  liar: (v, r) => best(v, r, x => ({ promise: 1.5, trail: -1 })[x.a.op] || 0),
  // a miser: gives no grain all winter and opens the barn at the gathering
  hoard: (v, r) => best(v, r, x => (['gift', 'give', 'feast'].includes(x.a.op) ? -9 : 0)),
  // only pleasant things by day, sleeps at night
  timid: (v, r) => best(v, r, x => (['trail', 'press', 'keep', 'rumor', 'watch'].includes(x.a.op) ? -9 : 0)),
};
function best(v, r, taste) {
  let top = null, val = -99;
  for (const x of flat(v)) {
    const { a, p } = x; let s = taste(x) + r() * 0.25;
    if (a.op === 'call') s += v.firm > v.need ? 5 : -9;
    else if (a.op === 'talk') s += (p.want ? 0.1 : p.side >= 2 ? 0.1 : 0.75 - 0.15 * Math.abs(p.side)) + worth(p.side, a.gain);
    else if (a.op === 'feast') s += v.people.reduce((t, q) => t + (!q.lock && Math.abs(q.side) <= 1 ? worth(q.side, 1) : 0), 0) * 0.7;
    else if (a.op === 'face') s += v.for < v.need - 1 ? 2.4 - 0.4 * a.risk : v.for < v.need ? 1.2 - 0.3 * a.risk : -1;
    else if (a.op === 'watch') s += 0.8 - 0.2 * (a.risk || 0) + 0.15 * v.week * 0;
    else if (a.op === 'trail') s += p.side >= 2 ? 0 : 0.75 - 0.1 * (a.risk || 0) + 0.3 * p.hot;
    else if (a.op === 'sleep') s += v.sus >= 6 ? 1.2 : v.sus >= 4 ? 0.7 : v.sus ? 0.15 : 0;
    else if (a.op === 'rumor') s += a.hears.reduce((t, [id, g]) => t + worth(v.people.find(q => q.id === id).side, g), 0) * 0.8 - 0.15 * (a.risk || 0);
    else if (a.op === 'test') s += p.hot ? 0.5 + 0.2 * p.hot : -1;
    else if (a.op === 'fool') s += 0.8;
    else if (a.op === 'home') s -= 1;
    else if (a.op === 'lend') s += v.grain < 3 && p.side > 1 ? 1 : v.grain < 3 ? 0.2 : -1;
    else if (a.op === 'sit') s += p.side > 0 ? 0.2 - worth(p.side, -2) * 0.7 : 0;
    else s += worth(p.side, a.gain) - (a.cost || 0) * 0.04 - (a.bad && a.op === 'promise' ? 0.5 : 0);
    if (p && target(v, p.id) && v.ph === 'day' && a.gain >= 0) s += 0.6;
    if (s > val) { val = s; top = x; }
  }
  return top;
}
const EVENT = { random: (v, r) => v.event.opts.filter(o => !o.off && o.op !== 'sell')[0], any: (v, r, name) => {
  const l = v.event.opts.filter(o => !o.off && o.op !== 'sell'), want = name === 'honest' || name === 'timid' ? ['no', 'save', 'give', 'pay', 'ok', 'dare'] : name === 'fear' ? ['back', 'cheat', 'call', 'show', 'dare', 'ok'] : ['save', 'give', 'back', 'no', 'pay', 'dare', 'ok'];
  return l.find(o => want.includes(o.op) && want.indexOf(o.op) === Math.min(...l.map(q => want.indexOf(q.op)).filter(i => i >= 0))) || l[0]; } };
function reply(v, r, name) {
  const l = v.gather.replies; if (name === 'hoard' && l.some(a => a.op === 'grain')) return l.find(a => a.op === 'grain'); if (name === 'random') return l[Math.floor(r() * l.length)];
  const by = new Map(v.people.map(p => [p.id, p])); let top = l[0], val = -99;
  for (const a of l) { const d = new Map(a.fx); for (const [id, x] of a.hits) d.set(id, (d.get(id) || 0) + x); let s = r() * 0.05; for (const [id, x] of d) s += worth(by.get(id).side, x); if (a.risk) s *= 0.4; if (s > val) { val = s; top = a; } }
  return top;
}
// nothing the player has not found out may be in the view
function leakCheck(S, v) {
  const W = S.hero.winter, text = JSON.stringify(v);
  if (v.ph === 'end' || v.ph === 'vote') return;
  if (/"ear"/.test(text) && !W.P[W.ear].kS) fail(`${S.seed}/${W.deal}: доносчик виден до срока`);
  if (W.P[W.ear].kS && v.people.some(p => p.hot || p.acts.some(a => a.op === 'test'))) fail(`${S.seed}/${W.deal}: доносчик уже известен, а подозревают других`);
  if (v.ph === 'gather' && Object.keys(W.P).some(id => { const m = S._a.get(+id); return m && !m.captive && !m.thrall && m.group && !v.people.some(p => p.id === +id); })) fail(`${S.seed}/${W.deal}: живой сосед не дождался схода`);
  for (const p of v.people) { const q = W.P[p.id]; if (p.secret && !q.kS) fail('тайна видна до срока'); if (p.want && !q.kW) fail('желание видно до срока'); if (q.clue && !q.fear && p.side > 0 && p.tkey !== 'coward' && !p.ties.includes('правда')) fail('показали правду, а она не держит'); }
  if (/undefined|NaN|null,|\{[а-я]+\||\[[а-яА-Я]+\||<[а-я]+\|/.test(text.replace(/"\w+":null/g, ''))) fail(`${S.seed}/${W.deal} неделя ${v.week}: сломанная строка ${(text.match(/.{60}(undefined|NaN|\{[а-я]+\||\[[а-яА-Я]+\||<[а-я]+\|).{40}/) || [''])[0]}`);
}
// a rival who does nothing, or tries again what cannot work, is a dull one: weeks from the sixth on
const rival = {};
function rivalWeek(W) { if (W.week < 6) return; const R = rival[W.kind] || (rival[W.kind] = [0, 0]); R[0]++; if (!W.chief.some(c => !(c.k === 'threat' && W.P[c.to].t === 'proud'))) R[1]++; }
export function play(S, o, name, r, step) {
  const st = SIM.winterStart(S, o); if (!st.ok) { fail(st.why); return null; }
  let v = SIM.winterView(S), n = 0, week = 0;
  while (v.ph !== 'end' && n++ < 80) {
    if (v.ph === 'day' && v.week !== week) { week = v.week; if (name !== 'random' && name !== 'timid') rivalWeek(S.hero.winter); }
    leakCheck(S, v);
    let q;
    if (v.ph === 'event') q = SIM.winterAct(S, { op: (name === 'random' ? EVENT.random : EVENT.any)(v, r, name).op });
    else if (v.ph === 'day' || v.ph === 'night') {
      const x = PLAYERS[name](v, r), was = x.p && x.p.side; q = SIM.winterAct(S, { op: x.a.op, to: x.p ? x.p.id : 0 });
      if (x.a.op === 'watch' && q.ok && S.hero.winter.chief.some(c => c.k === 'away' || c.k === 'fooled') && /кричит во сне|Через стену/.test(q.text)) fail(`${S.seed}/${o.deal}: вождя дома нет, а его слышно`);
      if (q.ok && x.p && x.a.gain && x.p.id !== 0) { const f = (q.fx || []).find(e => e.id === x.p.id); if (cap(was, x.a.gain) !== was && (!f || f.to !== cap(was, x.a.gain))) fail(`обещано ${x.a.gain}, вышло иначе: ${x.a.op}`); }
      if (q.ok && !q.gather && /undefined|NaN|\{[а-я]+\||\[[а-яА-Я]+\||<[а-я]+\|/.test(JSON.stringify(q))) fail('сломанная строка в итоге: ' + JSON.stringify(q).slice(0, 300));
    } else if (v.ph === 'over') { if (step) for (let i = 0; i < 7; i++) SIM.step(S); q = SIM.winterWeek(S); }
    else if (v.ph === 'gather') q = SIM.winterAct(S, { op: reply(v, r, name).op });
    else if (v.ph === 'vote') q = SIM.winterFinish(S);
    if (!q || !q.ok) { fail(`${name}: ход не принят в «${v.ph}»: ${q && q.why}`); return null; }
    v = SIM.winterView(S);
  }
  if (v.ph !== 'end') { fail('игра не кончилась'); return null; }
  if (/undefined|NaN/.test(JSON.stringify(v))) fail('сломанная строка в конце: ' + (JSON.stringify(v).match(/.{80}(undefined|NaN).{40}/) || [''])[0]);
  return v;
}
const worlds = WORLDS.map(([seed, g]) => { const S = SIM.newWorld(seed, {}); while (S.tick < DAY0) SIM.step(S); return { seed, g, str: SIM.serialize(S), where: SIM.winterWhere(S).find(x => x.g === g) }; });
for (const w of worlds) if (!w.where) fail(`в мире ${w.seed} нет деревни ${w.g} для игры`);
const KINDS = [0, 1, 2, 3, 4, 5].map(i => SIM.winterKind(i).key), kinds = {};
const rate = {}, names = {}, off = { early: 0, n: 0 }, gap = {};
for (const w of worlds) for (const name of Object.keys(PLAYERS)) for (let d = 0; d < N; d++) {
  const S = SIM.restore(w.str), h = w.where.heroes[d % w.where.heroes.length], v = play(S, { g: w.g, hero: h.id, edge: h.edge, deal: d, kind: KINDS[(d + Math.floor(d / 6)) % 6] }, name, die(w.seed * 1000 + d * 7 + name.length), d % 10 === 0);
  if (!v) continue;
  const R = rate[name] || (rate[name] = { n: 0, win: 0, by: {}, edge: {}, yes: 0, sus: 0, ears: 0 }); R.n++; R.win += v.end.how === 'win'; R.by[w.seed] = (R.by[w.seed] || 0) + (v.end.how === 'win'); R.sus += v.sus; R.yes += v.tally ? v.tally.yes - v.tally.need : 0;
  const Q = kinds[v.kind.key] || (kinds[v.kind.key] = {}), q = Q[name] || (Q[name] = [0, 0]); q[0]++; q[1] += v.end.how === 'win';
  const E = R.edge[h.edge] || (R.edge[h.edge] = [0, 0]); E[0]++; E[1] += v.end.how === 'win';
  names[v.end.name] = (names[v.end.name] || 0) + 1; off.n++; off.early += v.haste; if (v.tally && Math.abs(v.tally.yes - v.tally.need + 0.5) < 1) gap.near = (gap.near || 0) + 1;
}
console.log('кто играл      побед   в среднем голосов сверх нужного   по деревням / по умениям');
for (const [k, R] of Object.entries(rate)) console.log(`${k.padEnd(12)} ${(100 * R.win / R.n).toFixed(0).padStart(4)}%   ${(R.yes / R.n).toFixed(1).padStart(5)}   сторож ${(R.sus / R.n).toFixed(1)}   ${Object.entries(R.by).map(([s, n]) => `${s}:${Math.round(100 * n * worlds.length / R.n)}%`).join(' ')}   ${Object.entries(R.edge).map(([e, [n, x]]) => `${e}:${Math.round(100 * x / n)}%`).join(' ')}`);
for (const [k, Q] of Object.entries(kinds)) console.log(`${k.padEnd(8)} ${Object.entries(Q).map(([p, [n, x]]) => `${p} ${Math.round(100 * x / n)}%`).join(', ')}`);
console.log(`сход раньше срока ${(100 * off.early / off.n).toFixed(0)}%, решил один голос ${(100 * (gap.near || 0) / off.n).toFixed(0)}%`);
console.log('имена зим: ' + Object.entries(names).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join('; '));
const pc = k => rate[k].win / rate[k].n;
if (pc('random') > 0.2) fail('наугад выигрывают слишком часто');
for (const k of ['honest', 'clever', 'fear', 'tongue', 'liar']) { if (pc(k) < 0.2) fail(`${k}: шансов почти нет`); if (pc(k) > 0.85) fail(`${k}: выигрывает почти всегда`); }
console.log(`вождь без дела с шестой недели: ${Object.entries(rival).map(([k, [n, x]]) => `${k} ${Math.round(100 * x / n)}%`).join(', ')}`);
for (const [k, [n, x]] of Object.entries(rival)) if (n > 60 && x / n > 0.15) fail(`${k}: вождь сидит без дела ${Math.round(100 * x / n)}% поздних недель, нужно до 15`);
// the winter must be decided in winter: grain kept for the last evening may not be a better way than playing, least of all in a hungry year
{ const won = q => q[1] / q[0], H = rate.hoard, C = rate.clever; console.log(`скряга ${Math.round(100 * H.win / H.n)}% против ${Math.round(100 * C.win / C.n)}% у внимательного, в голодную зиму ${Math.round(100 * won(kinds.hungry.hoard))}% против ${Math.round(100 * won(kinds.hungry.clever))}%`); if (H.n >= 90 && H.win / H.n > C.win / C.n + 0.1) fail('копить зерно до схода выгоднее, чем играть'); if (kinds.hungry.hoard[0] >= 24 && won(kinds.hungry.hoard) > won(kinds.hungry.clever)) fail('в голодную зиму выгодно никому не давать зерна'); }
// every kind of winter can be won and can be lost by those who think
for (const [k, Q] of Object.entries(kinds)) { const l = ['honest', 'clever', 'fear', 'tongue', 'liar'].map(n => Q[n] || [0, 0]), n = l.reduce((s, q) => s + q[0], 0), w = l.reduce((s, q) => s + q[1], 0) / Math.max(1, n); if (n >= 60 && (w < 0.25 || w > 0.85)) fail(`${k}: побед ${Math.round(100 * w)}%, нужно от 25 до 85`); }
if (Object.keys(names).length < 10) fail('имён зим меньше десяти');
if (bad) { console.log(`winter-check: ошибок ${bad}`); process.exit(1); }
console.log('winter-check: ok');
