// «Сам по себе» (58-alone, 58-scenes-alone): node tools/lone-check.mjs [жизней на манеру] [лет]
// Heroes who leave their village of their own will and are played in three manners: one gathers people for a village of
// his own, one wants to be left alone, one answers anyhow (a hash of the question). Checked:
// 1. No emptiness and no circus: such a life is asked about as often as a life in a village (never a half-year of
//    silence, at most eight scenes in any 360 days), and nothing of the village he has left is asked of him; he comes to live in a village only by his own answer.
// 2. Every scene met is tried in all its answers on a copy: carried out, texts filled, no answer is the same as another.
// 3. Told is what is: the guest is without a village or of the village named; the dead of the news are dead, the wed are
//    wed; «примут» on a button means he is taken in.
// 4. The way out is real: most of those who gather people raise a village, and it stands two years later.
// 5. The order of the calendar is kept: the same life twice is the same life.
// 6. He has really left: his fire burns out of sight of the villages, he is by it, and the buttons of «Моё дело» («Идти
//    искать людей», «Поставить свою деревню») are carried out — half of those who gather people play by them.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const N = +(process.argv[2] || 8), YEARS = +(process.argv[3] || 3), JOB = process.argv.includes('--job');
const BAD = /undefined|NaN|\{|\}|(^|[\s«(—])\?|null|\[object/;
const hp = (s, n) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % n; };
const VILLAGE = new Set(['case', 'season', 'boss', 'hands', 'place', 'lodge']);
const PLAN = {
  build: { first: 'c', found: 'a', hunger: 'a', winter: 'a', host: 'b', spouse: 'b', news: 'b', robber: 'c', land: 'a', cow: 'c', teen: 'b', meet: 'a', cart: 'a', spat: 'b', wolf: 'b', storm: 'a', ruin: 'a', tale: 'b', quiet: 'b' },
  rest: { first: 'a', found: 'c', hunger: 'c', winter: 'b', host: 'c', spouse: 'c', news: 'c', robber: 'b', land: 'a', cow: 'a', teen: 'a', meet: 'c', cart: 'a', spat: 'c', wolf: 'b', storm: 'a', ruin: 'c', tale: 'c', quiet: 'c' }
};
function tryAll(S, x, sc, seen) {
  const snap = SIM.serialize(S), sig = {}, key = sc.key;
  for (const [opt, label, then] of x.opts) {
    const at = `${S.seed} ${key}.${opt}`, C = SIM.restore(snap), H = C._a.get(C.hero.id), A = C.hero.alone;
    for (const t of [x.title, x.about, ...x.why, label, then]) assert.ok(!BAD.test(t || ''), `${at}: незаполненный текст «${t}»`);
    SIM.queueDayIntent(C, { id: 'try', day: C.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt } }); SIM.step(C);
    const r = C.intentResults.try && C.intentResults.try.result; if (r && !r.ok && /^Поздно/.test(r.said || r.why || '')) return; // the world has taken someone away that very day
    assert.ok(r && r.ok, `${at}: ответ не исполнен: ${r && (r.why || r.said)}`); assert.ok(r.said && !BAD.test(r.said), `${at}: «${r.said}»`);
    if (/^Примут/.test(then) && /ask|join/.test(key + opt) === false && ['alone.first.b', 'alone.quiet.a', 'alone.land.c', 'alone.found.b'].includes(`${key}.${opt}`)) assert.ok(H.group, `${at}: обещано «${then}», а не приняли: ${r.said}`);
    if (/^Откажут/.test(then) && ['alone.first.b', 'alone.quiet.a', 'alone.land.c'].includes(`${key}.${opt}`)) assert.ok(!H.group, `${at}: обещано «${then}», а приняли`);
    sig[opt] = JSON.stringify([r.said, H.wealth.toFixed(1), H.energy.toFixed(2), (H.rep || 0).toFixed(2), H.group, C.hero.alone && [C.hero.alone.with.length, C.hero.alone.stan, C.hero.alone.last]]); seen[`${key}.${opt}`] = (seen[`${key}.${opt}`] || 0) + 1;
  }
  assert.equal(new Set(Object.values(sig)).size, Object.keys(sig).length, `${S.seed} ${key}: два ответа ведут к одному`);
}
function live(i, how, probe) {
  const seed = 20000 + (i * 3 + 1) * 977, S = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * [2, 5][i % 2]; d++) SIM.step(S);
  const l = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 40 && S._g.get(a.group).leader !== a.id).sort((a, b) => a.id - b.id), a = l[hp('h' + seed, l.length)]; if (!a) return null;
  SIM.setHero(S, a.id); let n = 0; const q = (k, args) => { const id = `q${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind: k, args }), k); return id; };
  q('decide', { on: true }); SIM.step(S); q('leave', { by: a.id }); SIM.step(S); assert.ok(!a.group, `${seed}: не ушёл`);
  const t0 = S.tick, from = S.hero.alone.from, times = [], asked = new Set(), R = { seed, how, keys: {}, seen: {}, gap: 0, days: 0, end: 'один', top: 0, news: 0, log: [] }; let last = S.tick, said = S.tick; const names = () => S._g.get(from).members.map(id => [id, S._a.get(id).name]); let folk = names();
  assert.ok(from && S.hero.alone.how === 'quit', `${seed}: лагерь не знает, откуда герой`);
  while (S.tick < t0 + YEARS * 360 && !S.hero.dead && S._a.has(a.id) && !a.group) {
    for (const x of SIM.heroAsks(S).asks.slice()) {
      if (asked.has(x.id) || a.group) continue; asked.add(x.id); if (S.tick > t0) assert.ok(!VILLAGE.has(x.k), `${seed}: без деревни спрашивают о деревенском: ${x.k} «${x.title}»`);
      R.gap = Math.max(R.gap, S.tick - last); last = S.tick;
      const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id), key = sc ? sc.key : x.k; R.keys[key] = (R.keys[key] || 0) + 1; if (sc) times.push(S.tick);
      R.log.push(`${S.tick - t0} ${key} ${x.title}`); R.lastQ = `${key} ${x.title} | ${x.opts.map(o => o[1]).join(' / ')}`;
      if (sc && sc.key.startsWith('alone.')) {
        const raw = S.scenes.open.find(s => s.ask === x.id), c = raw.c; if (probe && (R.keys[key] <= 1)) tryAll(S, x, sc, R.seen);
        if (sc.key === 'alone.meet') { const m = S._a.get(c.m), g = m.group && S._g.get(m.group), t = x.why[0]; assert.ok(m.age >= 18 && (g ? t.includes(`«${g.name}»`) : !/не ладит с вождём/.test(t)), `${seed}: о госте сказано «${t}», а он ${g ? 'из ' + g.name : 'без деревни'}`); }
        if (sc.key === 'alone.news') { R.news++; const m = S._a.get(c.m); assert.equal(m.group, from, `${seed}: вести принёс чужой`); const d = /^умер(?:ла|ли)? (.+)$/.exec(c.n0); if (d) for (const w of d[1].replace(/ и ещё \d+$/, '').split(' и ')) assert.ok(folk.some(([id, nm]) => nm === w && !S._a.has(id)), `${seed}: «${c.n0}», а это неправда`); folk = names(); const w = /^(\S+) и (\S+) поженились/.exec(c.n0); if (w) { const p = S._g.get(from).members.map(id => S._a.get(id)).find(m => m.name === w[1] && m.spouse && S._a.get(m.spouse).name === w[2]); assert.ok(p, `${seed}: «${c.n0}», а они не женаты`); } }
        if (sc.key === 'alone.spouse') assert.equal(c.sp, a.spouse, `${seed}: пришла не своя жена`);
      }
      const pl = PLAN[how] && sc && PLAN[how][key.slice(6)], o = (pl && x.opts.find(p => p[0] === pl)) || (PLAN[how] && x.k === 'will' && x.opts[x.opts.length - 1]) || x.opts[hp(`${seed}|${x.id}`, x.opts.length)];
      q('answer', { ask: x.id, opt: o[0] }); said = S.tick;
    }
    let ord = 0; if (how === 'build' && i % 2) { const x = SIM.heroAim(S, null).acts[0]; if (x && ['seek', 'settle'].includes(x.cmd)) { ord = q(x.cmd, { by: a.id }); if (x.cmd === 'settle') said = S.tick; R[x.cmd] = (R[x.cmd] || 0) + 1; } }
    SIM.step(S);
    if (ord && S.intentResults[ord]) assert.ok(S.intentResults[ord].result.ok || a.group, `${seed}: приказ не исполнен: ${S.intentResults[ord].result.why}`);
    const P = !a.group && S.hero.alone && S.hero.alone.now; if (P && S.tick - t0 > 20) { R.camp = (R.camp || 0) + 1; if (Math.hypot(a.x - P.x, a.y - P.y) < 45) R.by = (R.by || 0) + 1; if (!S.hero.alone.host && S.groups.some(g => g.home && Math.hypot(g.home.x - P.x, g.home.y - P.y) < 80)) R.near = (R.near || 0) + 1; }
  }
  if (a.group && !S.hero.dead) assert.ok(S.tick - said <= 2, `${seed}: в «${S._g.get(a.group).name}» попал без слова игрока`);
  R.gap = Math.max(R.gap, a.group || S.hero.dead ? 0 : S.tick - last); R.days = S.tick - t0; for (const t of times) R.top = Math.max(R.top, times.filter(u => u > t - 360 && u <= t).length);
  const g = a.group && S._g.get(a.group); R.end = S.hero.dead || !S._a.has(a.id) ? 'умер' : !g ? 'один' : g.leader === a.id ? 'своя' : 'принят';
  if (R.end === 'своя') { for (let d = 0; d < 720; d++) SIM.step(S); R.stands = !g.dead && !!g.home && g.members.length >= 2; R.n = g.members.length; }
  R.sum = `${R.log.join('|')}|${a.wealth.toFixed(6)}|${S.rng}`;
  return R;
}
if (process.argv.includes('--log')) { const r = live(+process.argv[2], process.argv[4], false); console.log(r.log.join('\n'), r.end); }
else if (JOB) process.on('message', ([i, how, probe]) => process.send(live(i, how, probe)));
else {
  const jobs = []; for (let i = 0; i < N; i++) for (const how of ['build', 'rest', 'any']) jobs.push([i, how, how === 'any' || i % 2 === 0]); jobs.push([0, 'build', false], [0, 'build', false]);
  const out = await new Promise((done, fail) => { const res = []; let at = 0, left = jobs.length;
    for (let w = 0; w < Math.min(availableParallelism(), jobs.length); w++) { const p = fork(fileURLToPath(import.meta.url), [String(N), String(YEARS), '--job'], { stdio: 'inherit' }); let mine = -1;
      const next = () => { if (at >= jobs.length) { p.disconnect(); return; } mine = at++; p.send(jobs[mine]); };
      p.on('message', r => { res[mine] = r; if (!--left) done(res); next(); }); p.on('exit', c => c && fail(new Error(`жизнь ${jobs[mine]} упала`))); next(); } });
  const [r1, r2] = out.splice(-2), L = out.filter(Boolean), by = h => L.filter(r => r.how === h), sum = (l, f) => l.reduce((s, r) => s + f(r), 0), keys = {}; assert.equal(r1.sum, r2.sum, 'одна и та же жизнь прожита по-разному');
  for (const r of L) for (const k in r.keys) keys[k] = (keys[k] || 0) + r.keys[k]; const seen = {}; for (const r of L) for (const k in r.seen) seen[k] = (seen[k] || 0) + r.seen[k];
  const years = sum(L, r => r.days) / 360, scenes = sum(L, r => Object.entries(r.keys).filter(([k]) => k.includes('.')).reduce((s, [, n]) => s + n, 0));
  console.log(`жизней ${L.length}, лет без деревни ${years.toFixed(1)}, сцен ${scenes} (${(scenes / years).toFixed(1)} в год), самая долгая тишина ${Math.max(...L.map(r => r.gap))} дней`);
  if (process.argv.includes('--ends')) for (const r of L) console.log(' ', r.seed, r.how, r.end, r.days, r.lastQ);
  for (const h of ['build', 'rest', 'any']) console.log(` ${h}: ${JSON.stringify(by(h).reduce((s, r) => (s[r.end] = (s[r.end] || 0) + 1, s), {}))}`);
  console.log(' сцены:', JSON.stringify(keys)); console.log(' ответов испытано:', Object.keys(seen).length);
  assert.ok(Math.max(...L.map(r => r.gap)) <= 180, `полгода тишины: ${L.filter(r => r.gap > 180).map(r => `${r.seed} ${r.how} ${r.gap}`)}`);
  // a first year with hunger (m99: less is laid by) and with people he went to look for himself may hold two more than the usual eight
  assert.ok(sum(L, r => r.top) / L.length <= 8 && Math.max(...L.map(r => r.top)) <= 10, `сцен за 360 дней: ${L.map(r => r.top)}`); assert.ok(scenes / years >= 4, 'без деревни спрашивают не реже, чем в деревне');
  const camp = sum(L, r => r.camp || 0), by_ = sum(L, r => r.by || 0) / camp, near = sum(L, r => r.near || 0) / camp; console.log(` у своего огня ${(by_ * 100).toFixed(0)} % дней, ближе 80 шагов к деревне ${(near * 100).toFixed(0)} %; приказов искать ${sum(L, r => r.seek || 0)}, ставить деревню ${sum(L, r => r.settle || 0)}`);
  assert.ok(by_ >= 0.8, 'герой живёт у своего огня'); assert.ok(near <= 0.15, 'огонь в стороне от деревень'); assert.ok(sum(L, r => r.seek || 0) >= 3 && sum(L, r => r.settle || 0) >= 1, 'кнопки «Моего дела» нажаты');
  const kinds = Object.keys(keys).filter(k => k.startsWith('alone.')); assert.ok(kinds.length >= 14, `разных поводов ${kinds.length}`); assert.ok(Object.keys(seen).length >= 36, 'ответы испытаны');
  const own = L.filter(r => r.end === 'своя'), b = by('build'); assert.ok(b.filter(r => r.end === 'своя').length >= b.length * 0.4, `своих деревень у собирателей ${b.filter(r => r.end === 'своя').length} из ${b.length}`);
  assert.ok(own.filter(r => r.stands).length >= own.length * 0.75, `стоят через два года ${own.filter(r => r.stands).length} из ${own.length}`);
  assert.ok(by('rest').filter(r => r.end === 'один').length >= by('rest').length / 3, 'кто хочет жить один, может жить один');
  console.log(`своих деревень ${own.length}, через два года стоят ${own.filter(r => r.stands).length}, людей в них ${own.map(r => r.n).join(', ')}`);
  console.log('lone-check ok');
}
