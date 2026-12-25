// «На краю» (58-danger): node tools/brink-check.mjs [островов=10] [лет=5]
// Смерть героя от реки, хвори, мора, моря и в бою не приходит без спроса. Проверяем:
// 1. Каждый ответ делает ровно то, что обещает карточка: брошенная ноша стоит названных мер и спасает; помощь соседа — долг;
//    тот, с кем герой в ссоре, либо кончает ссору, либо проходит мимо и становится врагом; знахарка берёт свою цену.
// 2. Гибнет герой только там, где риск был назван, и так часто, как сказано.
// 3. Отложенный вопрос решается осторожным ответом: река без ответа не топит.
// 4. В обычных жизнях никто не умирает от этого, не ответив на такой вопрос, и не уплывает с острова без своей воли.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const N = +(process.argv[2] || 10), Y = +(process.argv[3] || 5), T = { river: 0, sick: 0, cryFoe: { peace: 0, enemy: 0 }, sea: 0, war: 0, shield: 0, plague: 0, died: 0, lives: 0, asked: 0 };
const clean = (s, w) => { assert.ok(s && !/undefined|NaN|null|[{}<>|]|  /.test(s), `${w}: «${s}»`); assert.ok(!/(вы|Вы|выплывете|выплыли) сама?[ ,.]/.test(s), `${w}: «вы сам»: «${s}»`); return s; };
const hero = (seed, k) => { const S = SIM.newWorld(seed, {}); for (let d = 0; d < 200; d++) SIM.step(S); const L = S.agents.filter(a => a.age >= 18 && a.age < 40 && a.group && S._g.get(a.group).home && S._g.get(a.group).leader !== a.id).sort((p, q) => p.id - q.id), a = L[Math.floor(L.length * k)]; SIM.setHero(S, a.id); SIM.queueDayIntent(S, { id: 'd', day: S.tick, revision: 1, kind: 'decide', args: { on: true } }); SIM.step(S); return S; };
// the die as it will fall: thrown on a copy, for every throw moves it on
const die = (S, key) => SIM.dramaRoll(SIM.restore(SIM.serialize(S)), key);
const gone = S => S.hero.dead || !S._a.has(S.hero.id);
const answer = (S, x, opt) => { if (opt) assert.ok(SIM.queueDayIntent(S, { id: `b${x.id}`, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt } })); SIM.step(S); if (!opt && !gone(S) && SIM.heroAsks(S).asks.some(y => y.id === x.id)) SIM.step(S); return S.hero.last1; };
const card = (x, w) => { clean(x.title, w); x.why.forEach(t => clean(t, w)); assert.ok(x.why.length >= 2, `${w}: мало причин`); assert.ok(x.urgent, `${w}: не остановит время`); for (const o of x.opts) { clean(o[1], w); clean(o[2], w); } };

for (let i = 0; i < N; i++) for (const k of [0.1, 0.8]) {
  const seed = 5000 + 7919 * i, base = SIM.serialize(hero(seed, k)), fresh = (what, d, prep) => { const S = SIM.restore(base), a = S._a.get(S.hero.id); a.wealth = Math.max(a.wealth, 6); if (prep) prep(S, a); const x = SIM.brinkStage(S, what, d); assert.ok(x, `${seed}: вопроса нет`); card(x, `${seed} ${what}`); return { S, a, x }; };
  const near = (S, a, foe) => { const m = S.agents.filter(o => o !== a && o.group === a.group && o.age >= 15 && o.id !== a.spouse && ![a.mother, a.father].includes(o.id) && o.mother !== a.id && o.father !== a.id).sort((p, q) => p.id - q.id)[0]; if (!m) return; for (const o of S.agents) if (o !== a && o !== m && o.group === a.group) o.x += 4000; m.x = a.x; m.y = a.y; if (a.bonds) delete a.bonds[m.id]; m.bonds = m.bonds || {}; delete m.bonds[a.id]; m.trust[a.id] = 0; if (foe) m.bonds[a.id] = ['rival', S.tick, 0.5, 'из-за межи']; return m; };
  for (const loaded of [true, false]) for (const crossing of ['ice', 'flood', 'ford']) {
    T.river++;
    { const { S, a, x } = fresh('river', { loaded, crossing }), r0 = SIM.restore(base), a0 = r0._a.get(r0.hero.id); a0.wealth = Math.max(a0.wealth, 6); SIM.step(r0); const w = a0.wealth, r = answer(S, x, 'drop'); /* the same day without the river */ assert.ok(!gone(S), `${seed}: бросил ношу и утонул`); clean(r.txt, seed); assert.ok(Math.abs(w - a.wealth - x.load) < 0.8, `${seed}: обещано ${x.load}, ушло ${w - a.wealth}`); }
    { const { S, x } = fresh('river', { loaded, crossing }), will = die(S, 'brink:1:hold') < SIM.BRINK_Q.hold, r = answer(S, x, 'hold'); assert.equal(!!gone(S), will, `${seed}: исход не тот, что выпал`); clean(r.txt, seed); if (will) T.died++; }
    { const { S, x } = fresh('river', { loaded, crossing }); answer(S, x, null); assert.ok(!gone(S), `${seed}: река утопила без ответа`); assert.equal(S.hero.last1.opt, 'drop'); }
  }
  for (const foe of [0, 1]) for (let n = 0; n < 4; n++) {
    let m; const { S, a, x } = fresh('river', {}, (S, a) => { S.hero.brinkN = n; m = near(S, a, foe); }); if (!m) continue;
    assert.equal(x.who, m.id, `${seed}: на берегу не тот`); const r = answer(S, x, 'cry'); clean(r.txt, seed); assert.ok(!gone(S), `${seed}: позвал и утонул`);
    const b = a.bonds && a.bonds[m.id], back = m.bonds && m.bonds[a.id];
    if (!foe) assert.equal(b && b[0], 'debt', `${seed}: не в долгу`); else if (b[0] === 'enemy') { T.cryFoe.enemy++; assert.match(r.txt, /своей дорогой/); } else { T.cryFoe.peace++; assert.ok(b[0] === 'debt' && !(back && back[0] === 'rival'), `${seed}: ссора не кончилась`); }
  }
  for (const opt of ['heal', 'lie', 'work']) for (const old of [0, 1]) {
    const { S, a, x } = fresh('sick', {}, (S, a) => { if (old) a.age = 50; }); if (!x.opts.some(o => o[0] === opt)) continue; T.sick++;
    const q = SIM.BRINK_Q[opt] + (old ? 0.1 : 0), will = die(S, `brink:1:${opt}`) < q, said = x.opts.find(o => o[0] === opt)[2];
    assert.match(said, new RegExp(['', '', '', '', 'четверо', 'пятеро', 'шестеро', 'семеро', 'восемь', 'девять'][Math.round((1 - q) * 10)]), `${seed}: шансы не те: ${said}`);
    const h = opt === 'heal' && S._a.get(x.healer), w = a.wealth, hw = h ? h.wealth : 0, r = answer(S, x, opt); assert.equal(!!gone(S), will, `${seed}: ${opt}: исход не тот`); clean(r.txt, seed); if (will) T.died++;
    if (h) assert.ok(h.wealth - hw > 1.4 && (will || w - a.wealth > 1.4), `${seed}: знахарке не заплачено`);
    if (opt === 'lie' && !will) assert.ok(a.rite && a.rite.until > S.tick + 9, `${seed}: не лежит дома`);
  }
  const S1 = SIM.restore(base), a1 = S1._a.get(S1.hero.id); a1.wealth = Math.max(a1.wealth, 6); SIM.step(S1); const calm = a1.wealth; // the same day without the danger
  for (const alone of [false, true]) for (let n = 0; n < 5; n++) {
    for (const opt of ['drop', 'hold', 'cry']) { // the sea
      const { S, a, x } = fresh('sea', { alone }, S => { S.hero.brinkN = n; }); if (!x.opts.some(o => o[0] === opt)) { assert.ok(alone); continue; } T.sea++;
      const will = opt !== 'drop' && die(S, `brink:${n + 1}:hold`) < SIM.BRINK_Q.hold, mate = x.who, r = answer(S, x, opt); clean(r.txt, `${seed} море ${opt}`); assert.equal(!!gone(S), will, `${seed}: море ${opt}: исход не тот`); if (will) T.died++;
      if (mate) assert.equal(S._a.has(mate), opt === 'cry' && !will, `${seed}: море ${opt}: спутник ${S._a.has(mate) ? 'жив' : 'мёртв'}`);
      if (opt === 'drop') assert.ok(a.energy < 0.4, `${seed}: обещан месяц без сил`);
    }
    for (const opt of ['yield', 'fight', 'cry']) { // the battle
      const { S, a, x } = fresh('war', { alone }, S => { S.hero.brinkN = n; }); if (!x.opts.some(o => o[0] === opt)) { assert.ok(alone); continue; } T.war++;
      const will = opt === 'fight' && die(S, `brink:${n + 1}:fight`) < SIM.BRINK_Q.fight, falls = opt === 'cry' && die(S, `brink:${n + 1}:shield`) < SIM.BRINK_Q.shield, st = a.status, mate = x.who, r = answer(S, x, opt); clean(r.txt, `${seed} бой ${opt}`);
      assert.equal(!!gone(S), will, `${seed}: бой ${opt}: исход не тот`); if (will) T.died++; if (falls) T.shield++;
      if (opt === 'yield') assert.ok(Math.abs(calm - a.wealth - x.pay) < 0.8, `${seed}: выкуп ${x.pay}, ушло ${calm - a.wealth}`); if (opt === 'fight' && !will) assert.ok(a.status > st + 1, `${seed}: песни не сложили`);
      if (opt === 'cry') assert.equal(S._a.has(mate), !falls, `${seed}: товарищ ${falls ? 'должен был погибнуть' : 'погиб зря'}`);
    }
  }
  { const { S, x } = fresh('plague'); T.plague++; assert.match(x.title, /Мор/); const lie = x.opts.find(o => o[0] === 'lie')[2]; assert.match(lie, /семеро/, `${seed}: при море лежать так же безопасно: ${lie}`); clean(answer(S, x, 'lie').txt, `${seed} мор`); }
}
assert.ok(T.shield > 0, 'в бою за героя никто не погиб ни разу');
assert.ok(T.cryFoe.peace && T.cryFoe.enemy, `ссора на берегу кончается только одним: ${JSON.stringify(T.cryFoe)}`);
{ // the odds said are the odds met
  const S = SIM.newWorld(77, {}); for (const [k, q] of Object.entries(SIM.BRINK_Q)) { let n = 0; for (let i = 0; i < 6000; i++) if (SIM.dramaRoll(S, `brink:${i}:${k}`) < q) n++; assert.ok(Math.abs(n / 6000 - q) < 0.025, `${k}: сказано ${q}, выпадает ${n / 6000}`); }
}
for (let i = 0; i < N; i++) { // ordinary lives: no silent death
  const S = SIM.newWorld(5000 + 7919 * i, {}), L = S.agents.filter(a => a.age >= 18 && a.age < 40 && a.group).sort((p, q) => p.id - q.id), h = L[i % L.length].id; SIM.setHero(S, h); let n = 0, last = -1e9; const seen = new Set(), q = (kind, args) => SIM.queueDayIntent(S, { id: 'l' + ++n, day: S.tick, revision: 1, kind, args }); q('decide', { on: true }); T.lives++;
  while (S.tick < Y * 360 && !S.hero.dead && S._a.get(h)) { for (const x of SIM.heroAsks(S).asks) { if (seen.has(x.id)) continue; seen.add(x.id); if (x.k === 'brink') { last = S.tick; T.asked++; card(x, S.seed); } q('answer', { ask: x.id, opt: x.def }); } SIM.step(S); }
  const why = S.hero.dead && S.hero.will && S.hero.will.why; if (['sick', 'drown', 'plague', 'lostAtSea', 'emigr'].includes(why)) assert.ok(S.tick - last <= 2, `${5000 + 7919 * i}: умер (${why}) без вопроса`);
}
console.log(`brink: река ${T.river} раз по три ответа, хворь ${T.sick}, мор ${T.plague}, море ${T.sea}, бой ${T.war} (товарищ погиб ${T.shield}); погибло там, где риск был назван, ${T.died}; ссора на берегу: мир ${T.cryFoe.peace}, вражда ${T.cryFoe.enemy}; жизней ${T.lives} по ${Y} лет, вопросов ${T.asked}`);
console.log('brink-check: ok');
