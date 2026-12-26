// «Против вас» (58-mut, docs/HERO.md): somebody at home gathers people against the hero who is chief.
// Villages of several worlds live it to the end by three manners: one who thinks (goes to those he knows nothing of, takes the
// surest answer), one who answers at random, one who stays at home. Checked:
//   1. what is said is whole, and reading it changes nothing;
//   2. what a button promises for sure is what the player sees after it: who is for whom, who is found out, when the gathering is;
//   3. the count is honest: every voice is counted once, half is enough, the winner is the chief, and what is done with the
//      rival is done (he stays, pays, sits beside, leaves);
//   4. the one who lied to the hero is named only when he is seen: at the count, by the trap or by his own word;
//   5. thinking helps: the first keeps his place much oftener than the last, and neither always;
//   6. nothing trifling comes to the door in those weeks; a saved game goes on the same way.
// node tools/mut-check.mjs [островов=9]   (около полуминуты)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), N = +process.argv[2] || 9, BAD = /undefined|NaN|\[object|\{|\}|\?\||null| {2}|[а-яё]\(|\.\.(?!\.)|«[^»]*$|\?\. |\s[,.]/;
const hash = s => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return x >>> 0; }, copy = S => SIM.restore(SIM.serialize(S)), nm = (S, id) => (S._a.get(id) || S._dead?.get(id) || {}).name;
const keyOf = (S, x) => (x.k === 'scene' ? (SIM.heroScenes(S).open.find(s => s.id === x.scene) || {}).key || '' : ''), chips = g => (g ? [...g.now, ...(g.win || []), ...(g.lose || [])].map(x => x[0]) : []);
const whole = (S, x, at) => { for (const t of [x.title, x.about, ...x.why, ...x.opts.flatMap(o => [o[1], o[2], ...chips(o[3])])]) assert.ok(t && !BAD.test(t), `${at}: сломанный текст «${t}»`); assert.ok(x.about && x.why.length >= 2 && x.opts.length >= 2, `${at}: мало сказано`); };
const good = t => (/узнаете/.test(t) ? 1.2 : /твёрдо за вас|тайно/.test(t) ? 2.2 : /: за вас|ближе к вам/.test(t) ? 1.5 : 0), sum = (L, f) => (L || []).reduce((s, [t, tone]) => s + (tone === 'bad' ? -1.3 : tone === 'pay' ? -0.2 : f(t)), 0);
// the one who thinks: first to those he knows nothing of, then to those who have not decided; the answer that brings most
function think(S, x, key, C) {
  if (key === 'mut.meet') { const c = SIM.mutCount(C), be = c.me * 2 < c.of, ids = x.opts.map(o => o[0]); return ids.includes('c') ? 'c' : ids.includes('d') ? 'd' : ids.includes('e') && c.no + c.und ? 'e' : be && ids.includes('h') ? 'h' : 'f'; }
  const v = x.opts.map(([id, label, , G]) => { if (key === 'mut.go') return [/неизвестно/.test(label) ? 3 : /ещё не/.test(label) ? 2.6 : /склоняется/.test(label) ? 2 : /передумать/.test(label) ? 1.2 : 0, id]; if (!G) return [0, id]; const p = /скорее (?!не)|почти наверняка (?!не)/.test(G.odds || '') ? 0.68 : 0.45; return [sum(G.now, good) + (G.odds ? p * sum(G.win, good) + (1 - p) * sum(G.lose, good) : 0), id]; });
  return v.sort((a, b) => b[0] - a[0])[0][1];
}
const tot = {}, seen = {}, voices = new Set(), margins = []; let plots = 0, lies = 0, caught = 0, same = 0, seq = 0;
function live(S, me, style, at) {
  const a = S._a.get(me), C = SIM.mutOf(S), g = a.group, R = C.R, said = new Set(), T0 = S.tick, folk = C.V.reduce((n, v) => n + 1 + v.f.length, 0) + C.mine.length + C.his.length; const v0 = {}; let won = null, days = 0;
  assert.ok(C.V.length >= 3 && C.mine.length * 2 < folk && C.his.length * 2 < folk, `${at}: исход ясен заранее`);
  while (days++ < 80 && !(SIM.mutOf(S) || C).end) {
    for (const v of S.hero.mut.V) if (v.mask) { v0[v.id] ??= v.by.length; assert.equal(v.by.length, v0[v.id], `${at}: обещано «сюда больше не придёт», а соперник пришёл`); }
    const w = SIM.serialize(S), A = SIM.heroAsks(S).asks, aim = SIM.heroAim(S); SIM.heroScenes(S); SIM.mutSides(S); for (const id of SIM.mutCircle(S)) SIM.mutWord(S, id); assert.equal(SIM.serialize(S), w, `${at}: чтение изменило мир`);
    const D0 = S.hero.mut, P = SIM.heroRival(S); assert.ok(!P || P.quiet || P.ch !== R || P.meet === Math.max(0, D0.at - S.tick), `${at}: панель соперника считает голоса по-своему`);
    assert.equal(aim.key, 'mut', `${at}: «Моё дело» не о том`); for (const t of [aim.goal, aim.block, ...(aim.rows || []).flatMap(r => [r.name, r.tail || '-', r.word, r.hint, r.no || '-', r.act ? r.act.label : '-']), ...aim.acts.map(q => q.label)]) assert.ok(t && !BAD.test(t), `${at}: «Моё дело»: «${t}»`);
    for (const x of A) {
      const key = keyOf(S, x); if (x.k === 'scene' && !key.startsWith('mut.')) assert.ok(x.t <= T0 + 1 || x.urgent || !x.now, `${at}: пустяк посреди беды: ${key} «${x.title}»`);
      let opt = x.def; const mine = key.startsWith('mut.'), D = S.hero.mut, cur = mine && SIM.heroScenes(S).open.find(s => s.id === x.scene);
      if (mine) { if (said.has(x.id)) continue; said.add(x.id); seen[key] = (seen[key] || 0) + 1; whole(S, x, `${at} ${key}`); opt = style === 'think' ? think(S, x, key, D) : style === 'home' ? (key === 'mut.go' ? 'i' : x.def) : x.opts[hash(`${at}:${x.id}`) % x.opts.length][0]; if (key === 'mut.won') opt = x.opts[hash(at) % x.opts.length][0]; }
      const id = `m${++seq}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt, ...(x.k === 'season' && { keep: true }) } }));
      if (!mine) continue;
      const o = x.opts.find(q => q[0] === opt), t1 = S.tick, ear = D.ear, liar = ear != null ? nm(S, ear) : '', B = S._g.get(g).treasury; SIM.step(S); const r = S.intentResults[id]; if (S.hero.mut.how === 'off') break; /* the rival died or left this very day */ assert.ok(r && r.result && r.result.ok !== false, `${at} ${key}:${opt}: ответ не принят: ${r && r.result && r.result.why}`);
      const done = SIM.heroScenes(S).done.find(s => s.id === x.scene), sure = [...(o[3] ? o[3].now : []), ...(done.roll ? o[3][done.roll.win ? 'win' : 'lose'] : [])].map(q => q[0]), E = S.hero.mut, out = SIM.heroAsks(S).last; assert.ok(out && !BAD.test(out.text || out.said || out.txt || 'x'), `${at} ${key}:${opt}: «${JSON.stringify(out)}»`); voices.add(`${key}:${opt}`);
      for (const t of sure) {
        const m = t.match(/^([^:]+): (твёрдо за вас|за вас, но может передумать|ещё не решила?|склоняется к .+|твёрдо за .+)$/);
        if (m && m[1] !== liar && key !== 'mut.meet') { const v = E.V.find(q => nm(S, q.id) === m[1]), l = { 'твёрдо за вас': 2, 'за вас, но может передумать': 1 }[m[2]] ?? (/^ещё/.test(m[2]) ? 0 : /^скл/.test(m[2]) ? -1 : -2); assert.ok(v && v.know && v.know.l === l && v.lvl === l, `${at} ${key}:${opt}: обещано «${t}», а стало ${v && JSON.stringify([v.lvl, v.know])}`); }
        if (/^узнаете про/.test(t)) { const L = E.V.filter(q => q.know && q.know.t >= t1).length; assert.ok(L >= 1, `${at} ${key}:${opt}: «${t}», а никто не узнан`); }
        if (/сход будет завтра/.test(t)) assert.ok(E.st !== 'road' || E.at - S.tick <= 1, `${at} ${key}:${opt}: «${t}», а сход через ${E.at - S.tick}`);
        if (/уйдёт из деревни/.test(t)) assert.ok(S._a.get(R).group !== g, `${at} ${key}:${opt}: «${t}», а живёт здесь`);
        if (/больше не собирают/.test(t)) assert.ok(E.how === 'peace' && S._g.get(g).leader === me, `${at} ${key}:${opt}: договорились, а он вождь`);
        if (/доля урожая станет вдвое/.test(t)) assert.equal(S.hero.share, 'low', `${at} ${key}:${opt}: доля прежняя`);
        const inn = t.match(/^в общий запас \+([\d,]+)/); if (inn) assert.ok(S._g.get(g).treasury > B - 6, `${at} ${key}:${opt}: в запас ничего не легло`);
      }
      if (key === 'mut.ear' && E.caught != null) { caught++; assert.equal(E.caught, ear, `${at}: пойман не тот`); }
      if (key === 'mut.meet' && opt !== 'g') {
        const T = SIM.mutSides(S); assert.ok(T && T.fresh, `${at}: счёта не видно`); const f = s => T.rows.filter(q => (q.side > 0) === s).reduce((n, q) => n + q.n, 0);
        assert.equal(T.me, T.base[0] + f(true), `${at}: счёт за героя не сходится`); assert.equal(T.R, T.base[1] + f(false), `${at}: счёт против не сходится`); won = T.me >= T.R; assert.equal(T.win, won); assert.equal(S._g.get(g).leader, won ? me : R, `${at}: счёт ${T.me}:${T.R}, а вождь другой`); margins.push(Math.abs(T.me - T.R));
        for (const q of T.rows) { assert.ok(q.say && !BAD.test(q.say), `${at}: «${q.say}»`); voices.add(q.say); if (q.lied) { lies++; assert.ok(q.side < 0, `${at}: солгал, а встал за героя`); } } assert.ok(T.rows.filter(q => q.lied).length <= 1, `${at}: лжецов больше одного`);
      }
      if (key === 'mut.won') { assert.ok(won, `${at}: проиграл, а решает судьбу соперника`); const r1 = S._a.get(R); if (opt === 'c') assert.equal(r1.patron, me, `${at}: посажен рядом, а помощник другого`); if (opt === 'a') assert.equal(r1.group, g); }
      break; // one answer a day: the rest are asked tomorrow
    }
    if (!A.length || !A.some(x => keyOf(S, x).startsWith('mut.'))) SIM.step(S); if (S.hero.dead || !S._a.has(me)) return 'dead';
  }
  const E = S.hero.mut; assert.ok(E.end, `${at}: через восемьдесят дней всё ещё не кончилось`); assert.ok(['won', 'peace', 'cast'].includes(E.how) ? S._g.get(g).leader === me : true, `${at}: ${E.how}, а вождь другой`); return E.how;
}
for (let i = 0; i < N; i++) {
  const seed = [6, 27, 1234, 900, 3300, 555, 4999, 77, 31, 3371, 12910, 501, 902, 68352][i % 14] + 97 * Math.floor(i / 14), S = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * [2, 3, 4][i % 3]; d++) SIM.step(S); const str = SIM.serialize(S);
  for (const g of S.groups.filter(q => q.home && !q.dead)) for (const style of ['think', 'random', 'home']) {
    const T = SIM.restore(str); SIM.setHero(T, g.leader); T.hero.decide = 1; T.hero.askSeason = -1; SIM.step(T); const w = SIM.serialize(T), k = SIM.mutCan(T); assert.equal(SIM.serialize(T), w, `${seed}/${g.id}: вопрос «может ли?» изменил мир`); if (!k) break;
    SIM.mutBegin(T, k); plots++; const twin = style === 'random' && same < 3 ? copy(T) : null, how = live(T, g.leader, style, `${seed}/${g.id} ${style}`); (tot[style] || (tot[style] = {}))[how] = (tot[style][how] || 0) + 1;
    if (twin) { same++; seq = seq; const s0 = seq, how2 = live(twin, g.leader, style, `${seed}/${g.id} ${style}`); assert.equal(how2, how, `${seed}/${g.id}: из сохранения вышло другое`); assert.deepEqual(twin.hero.mut.res, T.hero.mut.res); }
  }
}
const share = s => { const x = tot[s] || {}, n = Object.values(x).reduce((p, q) => p + q, 0) - (x.dead || 0) - (x.off || 0); return n ? ((x.won || 0) + (x.peace || 0) + (x.cast || 0)) / n : 0; };
console.log(`mut-check: историй ${plots}: ${Object.entries(tot).map(([k, v]) => `${k} ${JSON.stringify(v)} — место за собой ${Math.round(100 * share(k))} %`).join('; ')}`);
console.log(`  разрыв на сходе в среднем ${(margins.reduce((a, b) => a + b, 0) / margins.length).toFixed(1)}, солгавших на сходе ${lies}, поймано раньше ${caught}, разных слов ${voices.size}; сцены ${JSON.stringify(seen)}`);
assert.ok(plots >= 9, 'историй слишком мало'); assert.ok(share('think') >= 0.55 && share('think') <= 0.95, 'кто думает, должен удерживать место чаще, чем терять, но не всегда'); assert.ok(share('home') <= 0.25, 'кто сидит дома, место теряет'); assert.ok(share('think') - share('home') >= 0.4, 'от решений игрока мало зависит'); assert.ok(lies + caught > 0, 'доносчика не было ни разу');
console.log('mut-check: ok');
