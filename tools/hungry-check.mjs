// «Голодная зима» (58-hungry, docs/HERO.md): a wet summer spoils the bread, and the hero who is chief leads his people to the warm days.
// Villages of several worlds live the winter by three manners: one who reads what is written on the buttons and on the four
// bowls, one who answers at random, one who feeds everybody full and changes nothing. Checked:
//   1. it begins only for a chief, not before the third year of a life, and not again for six years; it always ends;
//   2. what is said is whole, and reading it changes nothing;
//   3. bread does not come from nowhere: the store grows only by an answer whose button says so, or by who has joined with a bag;
//   4. the count is honest: with nothing changed the days of bread go down one by one, a fuller bowl never lasts longer,
//      «+N мер» lies in the store the next day, «окрепнет» is stronger, «ослабнет» is weaker;
//   5. thinking helps: who reads loses fewer than who answers at random, and that one fewer than who feeds all full;
//   6. nothing trifling comes to the door in those weeks, the stops are few; nobody stays weak for ever after it;
//   7. a saved game goes on the same way.
// node tools/hungry-check.mjs [островов=5] [лет долгой жизни=9]   (около полуминуты)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), N = +process.argv[2] || 5, LONG = +(process.argv[3] ?? 9), BAD = /undefined|NaN|\[object|\{|\}|\?\||null| {2}|[а-яё]\(|\.\.(?!\.)|«[^»]*$|\?\. |\s[,.]/;
const hash = s => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return x >>> 0; }, copy = S => SIM.restore(SIM.serialize(S));
const sceneOf = (S, x) => (x.k === 'scene' ? SIM.heroScenes(S).open.find(s => s.id === x.scene) : null), chips = g => (g ? [...g.now, ...(g.win || []), ...(g.lose || [])].map(x => x[0]) : []);
const num = s => +s.replace(',', '.'), gained = L => (L || []).reduce((s, [t]) => { const m = t.match(/^(?:в общий запас )?\+([\d,]+) мер/); return s + (m ? num(m[1]) : 0); }, 0), spent = L => (L || []).reduce((s, [t]) => { const m = t.match(/^(?:из общего запаса )?−([\d,]+) мер/); return s + (m ? num(m[1]) : 0); }, 0);
const whole = (S, x, at) => { for (const t of [x.title, x.about, ...x.why, ...x.opts.flatMap(o => [o[1], o[2], ...chips(o[3])])]) assert.ok(t && !BAD.test(t), `${at}: сломанный текст «${t}»`); assert.ok(x.about && x.why.length >= 2 && x.opts.length >= 2, `${at}: мало сказано`); };
const MODES = ['full', 'kids', 'half', 'third'], CHANCE = o => (/почти наверняка (?!не)/.test(o) ? 0.85 : /скорее (?!не)/.test(o) ? 0.68 : /почти наверняка не/.test(o) ? 0.12 : /скорее не/.test(o) ? 0.3 : 0.5);
// how bad it is, by what the page says of a bowl: days short, who dies, who lies
const bad = (A, late) => (A.ok ? 0 : Math.max(0, A.left - A.days - (late ? 0 : 45)) * 0.3) + (A.ok || late ? A.die : A.die0) * 3 + A.lie * 0.3;
const best = (S, C) => { let b = C.mode, v = 1e9; for (const m of MODES) { const A = SIM.hgrAhead(S, C, m), q = bad(A, A.left < 60) - (m === C.mode ? 0.5 : 0); if (q < v) { v = q; b = m; } } return b; };
// the one who reads: a measure is worth more when bread is short, somebody's strength is dear, a quarrel is cheap
function think(S, x, key, C) {
  if (key === 'hungry.bowl') return { full: 'a', kids: x.opts.some(o => o[0] === 'b') ? 'b' : 'c', half: 'c', third: 'd' }[best(S, C)];
  const A = C.st === 'on' ? SIM.hgrAhead(S, C) : null, w = !A ? 0.4 : A.ok ? A.die ? 0.25 : 0.05 : Math.min(0.5, 0.12 + (A.left - A.days) * 0.006), val = L => gained(L) * w - spent(L) * w + (L || []).reduce((s, [t, tone]) => s + (/окрепн/.test(t) ? 2.4 : /ослабн|потеряют силы|слягут/.test(t) ? -1.6 : /не встанет никто/.test(t) ? -1 : /урожай/.test(t) ? -2.2 : /лишних ([\d,]+)/.test(t) ? -num(t.match(/лишних ([\d,]+)/)[1]) * w : /съедят ([\d,]+)/.test(t) ? -num(t.match(/съедят ([\d,]+)/)[1]) * w : tone === 'bad' ? -0.35 : tone === 'good' ? 0.3 : 0), 0);
  return x.opts.map(([id, , , G]) => [G ? val(G.now) + (G.odds ? CHANCE(G.odds) * val(G.win) + (1 - CHANCE(G.odds)) * val(G.lose) : 0) : 0, id]).sort((a, b) => b[0] - a[0])[0][1];
}
const tot = {}, seen = {}, stops = [], opts = new Set(); let winters = 0, same = 0, seq = 0, oth = [0, 0];
const answer = (S, x, opt) => { const id = `h${++seq}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt, ...(x.k === 'season' && { keep: true }) } })); return id; };
function live(S, style, at) {
  const C = S.hero.hungry, me = S.hero.id, g = S._g.get(C.g), said = new Set(), T0 = S.tick, bag = new Set(g.members); let n = 0, days = 0;
  while (C.st !== 'end' && days++ < 320) {
    const look = days % 7 === 1, w = look && SIM.serialize(S), A = SIM.heroAsks(S).asks, aim = SIM.heroAim(S); SIM.heroScenes(S); const V = SIM.hgrView(S); if (look) assert.equal(SIM.serialize(S), w, `${at}: чтение изменило мир`);
    if (C.st === 'on' || C.st === 'open') {
      for (const t of [aim.goal, aim.title || '-', aim.block, ...(aim.rows || []).flatMap(r => [r.name, r.word, r.tail || '-']), ...aim.acts.map(q => q.label), ...((aim.bread || {}).modes || []).flatMap(m => [m.label, m.end, m.tip])]) assert.ok(t && !BAD.test(t), `${at}: «Моё дело»: «${t}»`);
      if (look || A.length) { const F = MODES.map(m => SIM.hgrAhead(S, C, m)); for (let i = 1; i < 4; i++) assert.ok(F[i].days >= F[i - 1].days, `${at}: ${MODES[i]} — ${F[i].days} дней, а ${MODES[i - 1]} — ${F[i - 1].days}`); }
      assert.ok(V && V.days === SIM.hgrAhead(S, C).days, `${at}: панель считает по-своему`);
    }
    const st = C.st, F0 = g.treasury, D0 = st === 'on' ? SIM.hgrAhead(S, C) : null, folk = `${g.members.length}:${S.kids.filter(k => k.g === g.id).length}:${C.guests}:${C.dead.length}`, B0 = { ...C.body }, M0 = new Map(g.members.map(id => [id, S._a.get(id).wealth])); let act = null, pact = 0, mode = C.mode;
    for (const x of A) {
      const sc = sceneOf(S, x), key = sc ? sc.key : x.k, mine = key.startsWith('hungry.'); if (said.has(x.id)) continue;
      if (!mine) { if (st !== 'rain') assert.ok(!['season', 'lodge'].includes(x.k) && !/на постой/.test(x.title) && !(x.k === 'will' && x.what === 'law') || x.t <= C.open + 1, `${at}: посреди голода пришли с пустяком: ${x.k} «${x.title}»`); if (x.k === 'scene' && st !== 'rain') assert.ok(x.t <= C.open + 1, `${at}: посреди голода пришли с другим: ${key} «${x.title}»`); said.add(x.id); answer(S, x, x.def); if (x.k === 'war' || x.k === 'threat') pact = 1; /* a peace is paid for in grain: that is said on its own card */ continue; }
      if (act) continue; said.add(x.id); n++; seen[key] = (seen[key] || 0) + 1; whole(S, x, `${at} ${key}`);
      const opt = style === 'think' ? think(S, x, key, C) : style === 'full' ? (key === 'hungry.bowl' ? 'a' : key === 'hungry.scrape' ? 'e' : x.def) : x.opts[hash(`${at}:${x.id}`) % x.opts.length][0]; assert.ok(x.opts.some(o => o[0] === opt), `${at} ${key}: нет ответа ${opt}`);
      act = { x, key, opt, o: x.opts.find(q => q[0] === opt), id: answer(S, x, opt), sc: x.scene }; opts.add(`${key}:${opt}`);
    }
    if (style === 'think' && !act && C.st === 'on' && C.pool && S.tick % 9 === 0) { const b = best(S, C); if (b !== C.mode) SIM.queueDayIntent(S, { id: `b${++seq}`, day: S.tick, revision: 1, kind: 'bowl', args: { by: me, to: b } }); }
    SIM.step(S); if (S.hero.dead || g.dead) return 'dead'; if (C.how === 'off') return 'off';
    let sure = null; if (act) {
      const r = S.intentResults[act.id], at2 = `${at} ${act.key}:${act.opt}`; assert.ok(r && r.result && r.result.ok !== false, `${at2}: ответ не принят: ${r && r.result && r.result.why}`);
      const done = SIM.heroScenes(S).done.find(s => s.id === act.sc), G = act.o[3], out = SIM.heroAsks(S).last; assert.ok(out && !BAD.test(out.text || out.said || out.txt || 'x'), `${at2}: «${JSON.stringify(out)}»`); sure = [...(G ? G.now : []), ...(done && done.roll ? G[done.roll.win ? 'win' : 'lose'] : [])];
      if (st === 'on' && C.st === 'on') for (const [t] of sure) {
        const m = t.match(/^(.+) (окрепнет|ослабнет)$/), who = m && g.members.map(id => S._a.get(id)).find(p => p && p.name === m[1]); if (!who || SIM.hgrView(S).weak.filter(q => q.name === m[1]).length > 1) continue;
        const b0 = B0[who.id] || 0, b1 = C.body[who.id] || 0; assert.ok(m[2] === 'окрепнет' ? b1 < b0 || b0 < 0.05 || C.plus[who.id] : b1 > b0 || b0 > 2.8, `${at2}: «${t}», а силы было ${b0.toFixed(2)}, стало ${b1.toFixed(2)}`);
      }
    }
    if (st === 'on' && C.st === 'on') {
      const up = g.treasury - F0, got = gained(sure), out = spent(sure), come = g.members.filter(id => !bag.has(id)), gone = [...M0].reduce((q, [id, v]) => q + (g.members.includes(id) ? 0 : Math.max(0, v)), 0); come.forEach(id => bag.add(id)); // the dead leave what was in their house
      const pooled = act && /pool|one|own/.test(act.key); if (!pooled && !pact) assert.ok(up <= got + 0.6 + come.length * 3.2 + gone, `${at}, день ${S.tick}: в запасе прибыло ${up.toFixed(1)}, а сказано ${got}${act ? ` (${act.key}:${act.opt})` : ''}`);
      if (got && !pooled) assert.ok(up >= got * 0.9 - out - 1.6 - g.members.length * 0.08, `${at} ${act.key}:${act.opt}: обещано ${got}, прибыло ${up.toFixed(1)}`);
      if (!act && C.pool && mode === C.mode && folk === `${g.members.length}:${S.kids.filter(k => k.g === g.id).length}:${C.guests}:${C.dead.length}` && !D0.die) { const D1 = SIM.hgrAhead(S, C), d = D0.days - D1.days; assert.ok(d >= 0 && d <= 2 || Math.abs(up) < 1e-6 || !come.length && up > 0, `${at}, день ${S.tick}: ничего не менялось, а хлеба было на ${D0.days} дней, стало на ${D1.days}`); }
    }
  }
  assert.equal(C.st, 'end', `${at}: через ${days} дней зима всё ещё не кончилась`); stops.push(n); assert.ok(C.how === 'all' ? !C.dead.length : C.how !== 'some' || C.dead.length, `${at}: ${C.how}, а умерли ${C.dead.length}`);
  assert.ok(!C.seed && !C.stash && !C.hid && !C.guests && !g.thin, `${at}: зима кончилась, а мешки или гости остались`); return C.dead.length;
}
for (let i = 0; i < N; i++) {
  const seed = [8100, 18007, 28003, 38011, 8231, 6, 1234, 902, 4999, 77][i % 10] + 131 * Math.floor(i / 10), W = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * [3, 6][i % 2] + 251; d++) SIM.step(W); const str = SIM.serialize(W);
  for (const v of W.groups.filter(q => q.home && !q.dead && q.members.length >= 7).slice(0, 2)) for (const style of ['think', 'random', 'full']) {
    const S = SIM.restore(str), g = S._g.get(v.id), at = `${seed}/${v.id} ${style}`; SIM.setHero(S, g.leader); S.hero.decide = 1; const w = SIM.serialize(S); assert.equal(SIM.hgrCan(S), null, `${at}: зима в первый же день`); S.hero.since = S.tick - 700; const w2 = SIM.serialize(S), k = SIM.hgrCan(S); assert.equal(SIM.serialize(S), w2, `${at}: вопрос «может ли?» изменил мир`); assert.notEqual(w, w2); if (!k) break;
    SIM.step(S); if (!S.hero.hungry) { const k2 = SIM.hgrCan(S); if (!k2) break; SIM.hgrBegin(S, k2); } assert.equal(S.hero.hungry.t % 360, 252, `${at}: началась не в тот день`); winters++;
    const near = S.groups.filter(q => q !== g && q.home && !q.dead).map(q => q.id), twin = style === 'random' && same < 3 ? copy(S) : null, s0 = seq, how = live(S, style, at), T = tot[style] || (tot[style] = []); if (typeof how === 'number') T.push(how); oth[0] += near.length; oth[1] += near.filter(id => S._g.get(id) && !S._g.get(id).dead).length;
    if (twin) { same++; seq = s0; assert.equal(live(copy(twin), style, at), how, `${at}: из сохранения вышло другое`); }
  }
}
// a long life: the winter comes by itself, not too early and not twice in a row, and leaves nobody weak
let came = []; if (LONG) for (const seed of [8100, 18007].slice(0, LONG > 5 ? 2 : 1)) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * 2; d++) SIM.step(S); const g = S.groups.filter(q => q.home && !q.dead).sort((a, b) => b.members.length - a.members.length)[0]; SIM.setHero(S, g.leader); S.hero.decide = 1; const T0 = S.tick; let last = null;
  for (let d = 0; d < 360 * LONG && !S.hero.dead; d++) {
    for (const x of SIM.heroAsks(S).asks) answer(S, x, x.def); SIM.step(S); const C = S.hero.hungry; if (C && C !== last) { assert.ok(S.tick - T0 >= 600, `${seed}: голод на ${S.tick - T0}-й день жизни`); assert.equal(S._g.get(C.g).leader, S.hero.id); if (last) assert.ok(C.t - last.t >= 2160, `${seed}: второй голод через ${C.t - last.t} дней`); last = C; came.push([seed, C.t - T0]); }
    if (C && C.st === 'end' && S.tick > C.warm + 170) assert.ok(!S.agents.some(m => m.thin) && !S.groups.some(q => q.thin), `${seed}: зима давно позади, а люди всё ещё слабы`);
  }
}
const mean = L => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length), M = Object.fromEntries(Object.entries(tot).map(([k, L]) => [k, mean(L)]));
console.log(`hungry-check: зим ${winters}; умерло в среднем: ${Object.entries(M).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}; без потерь ${Object.entries(tot).map(([k, L]) => `${k} ${L.filter(x => !x).length}/${L.length}`).join(', ')}`);
console.log(`  остановок за зиму ${mean(stops).toFixed(1)}, больше всего ${Math.max(...stops)}; соседних деревень ${oth[0]} → ${oth[1]}; сами пришли: ${came.map(([s, t]) => `остров ${s}, день ${t}`).join('; ') || 'нет'}`);
console.log(`  сцены ${JSON.stringify(seen)}; разных ответов ${opts.size}`);
assert.ok(winters >= 9, 'зим слишком мало'); assert.ok(M.think < M.random && M.random < M.full, 'от решений должно зависеть, сколько людей доживёт'); assert.ok(M.think <= M.full * 0.45, 'кто читает кнопки, должен терять намного меньше'); assert.ok(tot.think.filter(x => !x).length * 2 >= tot.think.length, 'кто думает, чаще всего доводит всех');
assert.ok(Math.max(...stops) <= 16 && mean(stops) <= 13, 'остановок слишком много'); assert.ok(oth[1] >= oth[0] * 0.8, /* m99: hamlets of a few people part on their own more often, 42 of 48 stayed */ 'соседние деревни вымирают');
if (N >= 5) for (const k of ['rain', 'open', 'bowl', 'go', 'bed', 'hid', 'spring']) assert.ok(seen[`hungry.${k}`], `сцены ${k} не было ни разу`);
console.log('hungry-check: ok');
