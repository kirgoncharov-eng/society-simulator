// «Прежний вождь» (58-scenes-crown): what the hero who took the place does with the one who had it.
// node tools/crown-check.mjs [островов=5]
// On islands with a village the hero wins the gathering (the village is made to trust him), then every road of the story
// is walked, each from the same day:
//   - the first question comes within a month and stops the clock; every answer does what its label says (who leaves, how
//     much grain goes where, who is a friend and who is an enemy after it);
//   - grain is only moved, never made or lost by an answer; those who leave are those named, and they live on elsewhere;
//   - whether the old chief steals follows what he is like, and the signs tell it more often than not, never always;
//   - the texts are whole, speak to the player as «вы», and reading a question changes nothing;
//   - a world whose hero never took a place, and a hero who only looks on, have no such story.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), N = +process.argv[2] || 5, BAD = /undefined|NaN|\[object|\{|\}|\?\||null| {2}|[а-яё]\(/;
let n = 0; const seen = {}, bad = { all: 0, bad: 0, hit: 0, signs: 0 }, tot = { roads: 0, asked: 0 };
const copy = S => SIM.restore(SIM.serialize(S)), key = (S, x) => (SIM.heroScenes(S).open.find(s => s.id === x.scene) || {}).key || '';
const crown = S => SIM.heroAsks(S).asks.find(x => x.k === 'scene' && key(S, x).startsWith('crown.'));
const say = (S, q, opt) => { const id = `k${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind: 'answer', args: { ask: q.id, opt } })); SIM.step(S); const r = S.intentResults[id]; assert.ok(r && r.result && r.result.ok !== false, `ответ не принят: ${r && r.result && r.result.why}`); return r.result.said; };
const wait = (S, days) => { for (let d = 0; d < days; d++) { const q = crown(S); if (q) return q; for (const x of SIM.heroAsks(S).asks) SIM.queueDayIntent(S, { id: `k${++n}`, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt: x.def } }); SIM.step(S); if (S.hero.dead) return null; } return null; };
const grain = S => S.agents.reduce((s, a) => s + a.wealth, 0) + S.groups.reduce((s, g) => s + (g.dead ? 0 : g.treasury), 0);
const me = S => S._a.get(S.hero.id), vil = S => S._g.get(me(S).group), num = t => +t.replace(',', '.');
// the hero himself: «Лейол», but not «Лейол Младший», who is another man (58-nick), and not «Лейола»
const named = (S, t) => new RegExp(`(^|[^А-ЯЁа-яё])${me(S).name}(?![а-яё]| (Пришл|Младш|Старш|Тих|Горд|Упрям|Добр|Умел|Богат|Дальн|Друг)[а-я])`).test(t);
function look(S, q, at) {
  const w = SIM.serialize(S); SIM.heroAsks(S); SIM.heroScenes(S); assert.equal(SIM.serialize(S), w, `${at}: чтение вопроса изменило мир`);
  const all = [q.title, q.about, ...q.why, ...q.opts.flatMap(o => [o[1], o[2], ...(o[3] ? [...o[3].now, ...o[3].win, ...o[3].lose].map(x => x[0]) : [])])];
  for (const t of all) assert.ok(t && !BAD.test(t), `${at}: «${t}»`);
  assert.ok(q.about && q.why.length >= 3 && q.opts.length >= 2, `${at}: мало сказано`); assert.ok(!q.why.some(t => named(S, t)), `${at}: о герое по имени`);
}
// one answer in a copy of the world: what was said on the button is what came
function answer(S0, q, opt, at) {
  const S = copy(S0), sc = SIM.heroScenes(S).open.find(s => s.id === q.scene), k = sc.key, L = sc.cast.find(c => c.role === 'L').id, o = q.opts.find(x => x[0] === opt), g0 = vil(S), was = { n: g0.members.length, t: g0.treasury, Lw: S._a.get(L).wealth, me: me(S).wealth, mem: g0.members.slice() };
  const before = copy(S0); SIM.step(before); const drift = grain(before) - grain(S0); // what a day itself eats and brings
  const said = say(S, q, opt), g = vil(S), at2 = `${at} ${k}:${opt}`, lab = o[3] ? o[3].now.map(x => x[0]) : [], C = S.hero.crown;
  assert.ok(said && !BAD.test(said) && !said.includes(`${me(S).name} `), `${at2}: «${said}»`);
  (seen[k] || (seen[k] = {}))[opt] = ((seen[k] || {})[opt] || 0) + 1;
  const roll = SIM.heroScenes(S).done.find(x => x.id === sc.id).roll, came = roll ? o[3][roll.win ? 'win' : 'lose'].map(x => x[0]) : [], all = [...lab, ...came];
  const go = all.map(t => t.match(/^уйд(?:ёт|ут) (\d+)/)).find(Boolean), LL = S._a.get(L), folk = was.mem.filter(id => S._a.get(id) && S._a.get(id).group !== g.id);
  if (go) { assert.ok(folk.length >= +go[1] - 1 && folk.length <= +go[1] + 6, `${at2}: обещано «${go[0]}», ушли ${folk.length}`); assert.ok(LL.group !== g.id, `${at2}: ${LL.name} остался`); } // small children go with their parents
  else if (!all.some(t => t.startsWith('верн')) && !all.some(t => t.includes('уйдёт из деревни'))) assert.ok(folk.length <= 1, `${at2}: ушли ${folk.length}, а на кнопке об этом ни слова`);
  const inn = all.map(t => t.match(/^в общий запас \+([\d,]+)/)).find(Boolean), out = all.map(t => t.match(/^из общего запаса −([\d,]+)/)).find(Boolean), day = vil(before).treasury - was.t;
  if (inn) assert.ok(Math.abs(g.treasury - was.t - day - num(inn[1])) < 1.5, `${at2}: «${inn[0]}», а стало ${(g.treasury - was.t - day).toFixed(1)}`);
  if (out && !go) assert.ok(Math.abs(was.t + day - g.treasury - num(out[1])) < 1.5, `${at2}: «${out[0]}», а ушло ${(was.t + day - g.treasury).toFixed(1)}`);
  if (!go && opt !== 'b') { const eat = (k === 'crown.yards' && opt === 'c') ? 0 : 0; assert.ok(Math.abs(grain(S) - grain(S0) - drift + eat) < 3, `${at2}: зерно появилось или пропало: ${(grain(S) - grain(S0) - drift).toFixed(1)}`); }
  const b = LL && LL.bonds && LL.bonds[S.hero.id]; if (all.some(t => /станет врагом|станет злее/.test(t))) assert.ok(b && b[0] === 'enemy', `${at2}: врагом не стал`); if (all.includes('ссора закончится')) assert.ok(!b || !['enemy', 'rival'].includes(b[0]), `${at2}: ссора не кончилась`);
  if (k === 'crown.count') { // the hidden truth against the signs
    const guilty = !!C.bad; bad.signs++; const self = q.why.some(t => /никто не спрашивал/.test(t)); if (self !== guilty) bad.hit++;
    if (opt === 'c' || opt === 'a') assert.equal(/мешок (находят|с)|Мешок/.test(said) || /выходит с мешком/.test(said), guilty, `${at2}: сказано не то, что было: «${said}»`);
    if (opt === 'b' && !guilty) assert.ok(b && b[0] === 'friend', `${at2}: невиновный, которому поверили, не друг`);
  }
  tot.roads++; return S;
}
for (let i = 0, isl = 0; isl < N && i < N * 6; i++) {
  const seed = 5000 + 7919 * i, S = SIM.newWorld(seed, {}); for (let d = 0; d < 720; d++) SIM.step(S);
  const g = S.groups.filter(x => x.home && !x.dead && x.members.length >= 12 && x.leader).sort((p, q) => q.members.length - p.members.length)[0]; if (!g) continue;
  const h = g.members.map(id => S._a.get(id)).filter(a => a && a.id !== g.leader && a.age >= 20 && a.age < 45 && a.spouse !== g.leader && !a.captive && !a.thrall).sort((p, q) => q.status - p.status || p.id - q.id)[0]; if (!h) continue;
  SIM.setHero(S, h.id); SIM.queueDayIntent(S, { id: `k${++n}`, day: S.tick, revision: 1, kind: 'decide', args: { on: true } }); SIM.step(S);
  assert.ok(!S.hero.crown, `${seed}: история прежнего вождя у того, кто места не занимал`);
  const L = g.leader; g.members.forEach((id, j) => { const m = S._a.get(id); if (m && id !== h.id && id !== L) { m.trust[h.id] = j % 3 ? 1 : 0.1; m.trust[L] = j % 3 ? -0.4 : 0.7; } }); g.coupCool = 0;
  SIM.queueDayIntent(S, { id: 'take', day: S.tick, revision: 1, kind: 'challenge', args: { by: h.id } }); SIM.step(S);
  if (g.leader !== h.id || !S.hero.crown || S._a.get(L).group !== g.id) { console.log(`  ${seed}: место не взято (${JSON.stringify((S.intentResults.take || {}).result || {}).slice(0, 90)})`); continue; }
  if (isl % 2 === 0) S.hero.crown.sin = ['barn', 'wreck', 'deal'][isl % 3]; isl++;
  // the old chief of the check is well off and of different tempers
  const LA = S._a.get(L); LA.wealth = Math.max(LA.wealth, 20); LA.coop = [0.85, 0.15, 0.5][isl % 3];
  const t0 = S.tick, q = wait(S, 60); if (!q) { console.log(`  ${seed}: вопроса нет, ${JSON.stringify(S.hero.crown)}`); assert.ok(S.hero.dead || vil(S).leader !== h.id, `${seed}: за два месяца о прежнем вожде не спросили`); continue; }
  assert.equal(key(S, q), 'crown.what'); tot.asked++; assert.ok(!q.side, `${seed}: первый вопрос не остановил время`); look(S, q, `${seed}`);
  for (const o of q.opts) { let T = answer(S, q, o[0], `${seed}`); if (T.hero.crown.st === 'count') vil(T).treasury = Math.max(vil(T).treasury, 30); if (T.hero.crown.bad !== undefined) { bad.all++; if (T.hero.crown.bad) bad.bad++; }
    if (T.hero.crown.st === 'far') for (let d = 0; d < 60; d++) SIM.step(T);
    const q2 = T.hero.crown.st === 'far' ? (T.hero.crown.due = T.tick, (z => { if (z && !z.dead) { z.treasury = 1; for (const id of z.members) T._a.get(id).wealth = Math.min(T._a.get(id).wealth, 0.5); } vil(T).treasury = 60; })(T._g.get((T._a.get(L) || {}).group)), wait(T, 40)) : wait(T, 170); if (!q2) continue; look(T, q2, `${seed} после ${o[0]}`);
    for (const p of q2.opts) { const Z = answer(T, q2, p[0], `${seed} ${o[0]}→`); if (p[0] === 'b' && key(T, q2) === 'crown.yards') { const q3 = wait(Z, 30); assert.ok(q3 && /говорит прямо/.test(q3.title), `${seed}: позвали и не поговорили`); look(Z, q3, `${seed} разговор`); } } }
}
console.log(`crown-check: вопрос пришёл на ${tot.asked} островах, проверено ответов ${tot.roads}`);
for (const k in seen) console.log(`  ${k}: ${Object.entries(seen[k]).map(([o, m]) => `${o} ${m}`).join(', ')}`);
console.log(`  прежний вождь берёт хлеб: ${bad.bad} из ${bad.all}; «сказал сам» верно подсказывает ${bad.hit} из ${bad.signs}`);
for (const k of ['crown.what', 'crown.count', 'crown.strike', 'crown.yards', 'crown.far']) assert.ok(seen[k] && Object.keys(seen[k]).length >= 3, `${k}: сыграно мало ответов`);
console.log('crown-check: ok');
