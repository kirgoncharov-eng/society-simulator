// «Свои не уходят молча» (58-farewell): node tools/farewell-check.mjs [островов=3] [лет=6]
// 1. Вопрос понятен: кто уходит, почему, чем кончится каждый ответ; осторожный ответ ничего у героя не отнимает.
// 2. Каждый ответ делает то, что обещает: остался, ушёл, ушли вместе, хлеб и вира взяты ровно; сказанные шансы равны выпавшим.
// 3. «Пока здесь вождём она, меня не жди»: вождь сменился — человек возвращается сам, вождь прежний — не возвращается.
// 4. В обычных жизнях никто из близких не исчезает без вопроса или строки в истории героя, а сам герой не уходит без спроса.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const N = +(process.argv[2] || 3), Y = +(process.argv[3] || 6), T = {}, OPT = {}, count = (o, k) => { o[k] = (o[k] || 0) + 1; };
const clean = (s, w) => { assert.ok(s && !/undefined|NaN|null|\[object|[{}<>|]|  |«»|\.\.|\?\./.test(s), `${w}: «${s}»`); return s; };
const HOW = ['quit', 'cast', 'sea', 'wood'], WHO = { single: (S, a) => !a.spouse, married: (S, a) => a.spouse && S._a.get(a.spouse)?.group === a.group && S._g.get(a.group).leader !== a.spouse, chief: (S, a) => S._g.get(a.group).leader === a.id };
const act = (snap, x, opt, n) => { const S = SIM.restore(snap); S.hero.chN = n; assert.ok(SIM.queueDayIntent(S, { id: `f${n}`, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt } })); SIM.step(S); return S; };
const odds = { said: 0, fell: 0, n: 0 }; let back = 0, self = 0, waited = 0, kept = 0;

let isles = 0;
for (let seed = 7000; isles < N && seed < 7600; seed += 13) {
  const base = SIM.newWorld(seed, {}); for (let d = 0; d < 500; d++) SIM.step(base);
  const s0 = SIM.serialize(base); let any = false;
  for (const [who, f] of Object.entries(WHO)) {
    const pick = base.agents.find(a => a.group && base._g.get(a.group).home && a.age >= 20 && a.age < 45 && base._g.get(a.group).members.filter(id => base._a.get(id).age >= 16).length >= 8 && (who === 'chief') === (base._g.get(a.group).leader === a.id) && f(base, a)); if (!pick) continue;
    for (const how of HOW) {
      const S = SIM.restore(s0); SIM.setHero(S, pick.id); SIM.queueDayIntent(S, { id: 'd', day: S.tick, revision: 1, kind: 'decide', args: { on: true } }); SIM.step(S); const a0 = S._a.get(pick.id); if (!a0) continue; a0.wealth = 14; S.hero.asks = [];
      const x = SIM.byeStage(S, how), w = `${seed}/${who}/${how}`; if (!x) continue; any = true; count(T, `${who}.${how}`);
      clean(x.title, w); assert.ok(x.why.length >= 2, `${w}: мало причин`); x.why.forEach(t => clean(t, w)); assert.ok(x.opts.length >= 2 && x.opts.length <= 5, `${w}: ответов ${x.opts.length}`); assert.equal(x.def, 'walk'); assert.ok(x.urgent, `${w}: не остановит время`);
      for (const o of x.opts) { clean(o[1], w); clean(o[2], w); }
      const snap = SIM.serialize(S), g0 = x.g1, grain = act(snap, x, 'walk', 0)._a.get(pick.id)?.wealth ?? 0; // the same day with the careful answer: the day itself also moves his grain
      for (const [opt] of x.opts) for (let r = 0; r < 4; r++) {
        const W = act(snap, x, opt, r * 7), a = W._a.get(pick.id), m = W._a.get(x.who), l = W.hero.last1, k = `${w}/${opt}`; assert.ok(l && l.k === 'will', `${k}: ответ не дал исхода`); clean(l.txt, k); assert.ok(!/^Поздно/.test(l.txt), `${k}: ${l.txt}`); count(OPT, `${how}.${opt}`); if (!a) continue;
        const here = !!m && m.group === g0, me = a.group === g0;
        if (['less', 'pay'].includes(opt)) assert.ok(here && me, `${k}: обещано, что останется`);
        if (['feed', 'walk'].includes(opt)) { assert.ok(!here, `${k}: отпустили, а он на месте`); assert.ok(me, `${k}: герой ушёл сам`); if (how === 'sea') assert.ok(!m, `${k}: уплыл, а он на острове`); }
        if (opt === 'go') { assert.ok(!me && !here, `${k}: не ушли`); if (x.g2 || x.crew) assert.equal(a.group, m.group, `${k}: ушли врозь`); if (x.crew) assert.equal(W._g.get(a.group).leader, a.id, `${k}: обещано, что вождём станете вы`); }
        if (opt === 'pay') assert.ok(Math.abs(grain - a.wealth - 4) < 1.2, `${k}: вира не та: ${grain} → ${a.wealth}`);
        if (opt === 'feed') assert.ok(Math.abs(grain - a.wealth - 2) < 1.2, `${k}: хлеба ушло не столько: ${grain} → ${a.wealth}`);
        if (opt === 'walk') { assert.ok((W.hero.bye || []).some(q => q.id === x.who), `${k}: ушедшего не запомнили`); }
      }
      for (const [opt, p] of [['talk', x.p], ['stand', x.p2]]) if (p && x.opts.some(o => o[0] === opt)) for (let r = 0; r < 24; r++) { const W = act(snap, x, opt, r * 5 + 1), m = W._a.get(x.who); odds.said += p; odds.fell += m && m.group === g0 ? 1 : 0; odds.n++; }
      // the chief is another one now: he comes back; the chief is the same: he does not
      if (how === 'quit' && who !== 'chief') for (const change of [true, false]) {
        const W = act(snap, x, 'walk', 3), g = W._g.get(g0); if (!g || g.dead || !W._a.has(x.who)) continue; let n = 0, home = false;
        for (let d = 0; d < 220 && !W.hero.dead && W._a.has(x.who) && !g.dead; d++) {
          if (change) { const L2 = g.members.map(id => W._a.get(id)).find(m => m && m.age >= 18 && m.id !== x.L && m.id !== pick.id); if (g.leader === x.L && L2) g.leader = L2.id; } else if (g.leader !== x.L) break;
          for (const q of SIM.heroAsks(W).asks) SIM.queueDayIntent(W, { id: `b${++n}`, day: W.tick, revision: 1, kind: 'answer', args: { ask: q.id, opt: q.def } }); SIM.step(W);
          if (W._a.get(x.who)?.group === g0 && W._a.get(pick.id)?.group === g0) { home = true; break; }
        }
        if (change) { waited++; if (home) { back++; SIM.step(W); const p = Object.values(W.hero.mem || {}).find(q => q.type === 'farewell' && q.who.includes(x.who)); assert.ok(p, `${w}: вернулся молча`); clean(p.you, w); clean(p.why, w); if (p.back) self++; } } else if (home && g.leader === x.L) kept++; // the chief may change on the very day he comes back
      }
    }
  }
  if (any) isles++;
}
for (const how of HOW) assert.ok(Object.keys(T).some(k => k.endsWith(how)), `не проверено: ${how}`);
for (const k of ['quit.talk', 'quit.stand', 'quit.go', 'quit.feed', 'quit.less', 'cast.pay', 'cast.stand', 'sea.walk', 'wood.go']) assert.ok(OPT[k], `ответ не проверен: ${k}`);
assert.ok(Math.abs(odds.said - odds.fell) / odds.n < 0.1, `сказано ${(odds.said / odds.n).toFixed(2)}, выпало ${(odds.fell / odds.n).toFixed(2)}`);
assert.ok(back >= waited * 0.5, `вождь сменился, а вернулись ${back} из ${waited}`); assert.equal(kept, 0, 'вернулся, хотя вождь прежний');

// ordinary lives: every question answered by its careful answer
let lives = 0, left = 0, asked = 0, lines = 0, came = 0, days = 0; const silent = [];
for (let i = 0; i < N; i++) for (const pk of [0, 1]) {
  const S = SIM.newWorld([777, 12919, 31, 5000, 20838, 77, 404][i % 7] + Math.floor(i / 7), {}); for (let d = 0; d < 400; d++) SIM.step(S);
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 18 && a.age < 32 && S._g.get(a.group).leader !== a.id && !!a.spouse === !!pk).sort((p, q) => p.id - q.id)[0]; if (!h) continue;
  lives++; SIM.setHero(S, h.id); let n = 0; const q = (kind, args) => SIM.queueDayIntent(S, { id: 'l' + ++n, day: S.tick, revision: 1, kind, args }), seen = new Set(), told = new Map(), wait = []; q('decide', { on: true }); SIM.step(S); let last = S.tick, page = S.hero.lifeId || 0;
  while (S.tick < 400 + Y * 360 && !S.hero.dead && S.hero.id === h.id && S._a.has(h.id)) {
    for (const x of SIM.heroAsks(S).asks) { if (seen.has(x.id)) continue; seen.add(x.id); last = S.tick; if (x.k === 'will' && ['bye', 'spouse'].includes(x.what)) { asked++; told.set(x.who, S.tick); if (x.fam) for (const id of x.fam) told.set(id, S.tick); const m = S._a.get(x.who); if (m && m.spouse) told.set(m.spouse, S.tick); } q('answer', { ask: x.id, opt: x.def, ...(x.k === 'season' && { keep: true }) }); }
    const g = h.group && S._g.get(h.group), near = g && g.home ? g.members.map(id => S._a.get(id)).filter(m => m && m.id !== h.id && (h.spouse === m.id || SIM.byeTie(S, h, m))).map(m => m.id) : [], gid = h.group;
    SIM.step(S); days++;
    for (let id = page - 1; id >= (S.hero.lifeId || 0); id--) { const m = S.hero.mem[id]; if (m && m.type === 'farewell') { lines++; if (m.back) came++; clean(m.you, `${S.seed}/страница`); clean(m.text, `${S.seed}/страница`); clean(m.why, `${S.seed}/причина`); } if (m) for (const w of m.who || []) told.set(w, S.tick); } page = S.hero.lifeId || 0;
    if (h.group !== gid) { const was = S._g.get(gid); if (!h.group && was && !was.dead && !h.captive && !h.thrall && S.tick - last > 2) assert.fail(`${S.seed}/${h.name}, день ${S.tick}: ушёл из «${was.name}» без вопроса: ${(h.bio[h.bio.length - 1] || [])[2]}`); continue; }
    for (const id of near) { const m = S._a.get(id); if (!m || m.group !== gid) { left++; wait.push([id, S.tick, m ? m.name : `№${id}`, m ? (m.bio[m.bio.length - 1] || [])[2] : 'нет на острове', m && (m.captive || m.thrall)]); } }
    for (const z of wait.splice(0)) if (!(told.get(z[0]) >= z[1] - 40)) { if (S.tick - z[1] < 4) wait.push(z); else if (!z[4]) silent.push(`${S.seed}/${h.name}, день ${z[1]}: ${z[2]} — ${z[3]}`); }
  }
}
assert.deepEqual(silent, [], 'близкие ушли молча');
console.log(`farewell: ${isles} островов, ${Object.keys(T).length} видов прощания, ${Object.values(OPT).reduce((s, v) => s + v, 0)} ответов; сказано ${(odds.said / odds.n).toFixed(2)}, выпало ${(odds.fell / odds.n).toFixed(2)}; вождь сменился — вернулись ${back} из ${waited} (${self} — к герою)`);
console.log(`farewell: ${lives} жизней, ${(days / 360).toFixed(0)} лет: ушло или умерло близких ${left}, вопросов ${asked}, строк в истории ${lines}, вернулись сами ${came}, молча никто`);
console.log('farewell-check: ok');
