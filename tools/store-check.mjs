// «Полный амбар» and «Ничего не кончается молча»: node tools/store-check.mjs [islands=6] [years=6] [--print]
// Heads of villages live and answer the full store in every way:
// 1. The question comes only when the common store holds more than it can keep, only to the chief, and not twice in three years.
// 2. The grain is real: what leaves the common store comes to the yards, to the neighbour or to the hero; nothing appears from nowhere.
// 3. A building he ordered: the day it stands he hears of it once, and the order leaves his hands.
// 4. «Просит в долг»: at most once in a year and a half; «кончается еда» is said only where the common store does not feed people.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mapOrder } from './by-map.mjs';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const num = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), N = num[0] || 6, YEARS = num[1] || 6, PRINT = process.argv.includes('--print');
const C = { full: 0, a: 0, b: 0, c: 0, d: 0, won: 0, built: 0, borrow: 0, fed: 0, years: 0, isles: new Set() };
const total = S => S.groups.reduce((n, g) => n + (g.dead ? 0 : g.treasury), 0) + S.agents.reduce((n, a) => n + a.wealth, 0);
const cap = g => g.members.length * (g.granary ? 22 : 10) * ((g.pots || 0) >= g.members.length * 0.5 ? 1.3 : 1);
for (let i = 0; i < N; i++) {
  const seed = 5000 + 7919 * i, S = SIM.newWorld(seed, {}); while (S.tick < 720) SIM.step(S);
  const g0 = S.groups.filter(g => g.home && !g.dead && S._a.has(g.leader)).sort((x, y) => y.members.length - x.members.length || x.id - y.id)[0];
  SIM.setHero(S, g0.leader); let n = 0;
  const send = (kind, args) => { const id = `s${++n}`; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  send('decide', { on: true }); SIM.step(S);
  const seen = new Set(), t0 = S.tick; let page = S.hero.lifeId || 0, lastFull = -1e9, lastBorrow = -1e9;
  while (S.tick < t0 + YEARS * 360 && !S.hero.dead) {
    const a = S._a.get(S.hero.id), g = S._g.get(a.group);
    for (const x of SIM.heroAsks(S).asks) {
      if (seen.has(x.id)) continue; seen.add(x.id);
      const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id), ks = x.opts.map(o => o[0]);
      if (sc && sc.key === 'ties.borrow') {
        C.borrow++; assert.ok(x.t - lastBorrow >= 270, `${seed}: просят в долг снова через ${x.t - lastBorrow} дней`); lastBorrow = x.t;
        const fed = g.treasury > g.members.length * 3; if (fed) C.fed++;
        assert.equal(/кончается еда/.test(x.about), !fed, `${seed}: в общем запасе ${g.treasury.toFixed(0)} на ${g.members.length}, а сказано «${x.about}»`);
        assert.equal(ks.includes('d'), fed && g.leader === a.id, `${seed}: из общего амбара даёт только вождь`);
      }
      if (sc && sc.key === 'store.full') {
        C.full++; C.isles.add(i); assert.equal(g.leader, a.id); assert.ok(x.t - lastFull >= 540, `${seed}: полный амбар снова через ${x.t - lastFull} дней`); lastFull = x.t;
        assert.ok(g.treasury > cap(g), `${seed}: в амбаре ${g.treasury.toFixed(0)}, а вмещает ${cap(g).toFixed(0)}`);
        const opt = ks[(C.full + i) % ks.length], o = x.opts.find(q => q[0] === opt), P = SIM.restore(SIM.serialize(S)), before = total(P), gt = P._g.get(g.id).treasury, w = P._a.get(a.id).wealth;
        // the answer by itself, on a copy of the world: the same day with it and without it
        const Q = SIM.restore(SIM.serialize(S)), id = 'z1'; SIM.queueDayIntent(Q, { id, day: Q.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt } }); SIM.step(Q); SIM.step(P);
        const said = Q.intentResults[id].result; assert.ok(said.ok, `${seed}: ${opt}: ${said.why || said.said}`);
        const dG = Q._g.get(g.id).treasury - P._g.get(g.id).treasury, dA = Q._a.get(a.id).wealth - P._a.get(a.id).wealth; C[opt]++;
        assert.ok(Math.abs(total(Q) - total(P)) < 0.5, `${seed}: ${opt}: зерна в мире стало ${(total(Q) - total(P)).toFixed(1)} (${before.toFixed(0)}, ${gt.toFixed(0)}, ${w.toFixed(0)})`);
        if (opt === 'd') assert.ok(Math.abs(dG) < 0.01); else assert.ok(dG < -5, `${seed}: ${opt}: из амбара ушло ${(-dG).toFixed(1)}`);
        if (opt === 'c') assert.ok(dA > 5, `${seed}: себе ${dA.toFixed(1)}`); if (opt === 'a') { const told = +((o[2].match(/по ([\d,]+) мер/) || [])[1] || '1').replace(',', '.'); assert.ok(Math.abs(dA - told) < 0.3, `${seed}: по дворам ${dA.toFixed(1)}, а обещали ${told}`); } // his own share is what the button says
        if (PRINT) console.log(`— ${x.title}\n   ${x.about}\n   ${x.why.join('; ')}\n${x.opts.map(q => `   ${q[0]}) ${q[1]} — ${q[2]} ${JSON.stringify(q[3])}`).join('\n')}\n   → ${o[1]} → ${said.said}`);
        send('answer', { ask: x.id, opt }); continue;
      }
      send('answer', { ask: x.id, opt: x.k === 'season' && ks.includes('build') ? 'build' : x.def });
      if (x.k === 'season' && g.leader === a.id) { const m = mapOrder(SIM, S); if (m) send('raise', m); }
    }
    const open = new Set((S.hero.orders || []).filter(O => O.k === 'build' && O.end == null).map(O => O.n));
    SIM.step(S); C.years += 1 / 360; if (S.hero.dead) break;
    const done = (S.hero.orders || []).filter(O => open.has(O.n) && O.st === 'done' && g && O.g === g.id).length; // one cast out hears nothing of what is finished in the village he has left
    let told = 0; for (let id = page - 1; id >= (S.hero.lifeId || 0); id--) if (S.hero.mem[id].type === 'built' && /по вашему слову/.test(S.hero.mem[id].you)) told++; page = S.hero.lifeId || 0;
    if (g && S._a.get(S.hero.id).group === g.id) assert.equal(told, done, `${seed}: построено ${done}, сказано ${told}`); C.built += told;
    const B = S.hero.build; assert.ok(!B || !B.o || (S.hero.orders || []).some(O => O.n === B.o && O.end == null), `${seed}: распоряжение кончилось, а стройка всё «идёт»`);
  }
}
console.log(`store: ${C.years.toFixed(0)} лет вождя на ${N} островах: амбар полон ${C.full} раз на ${C.isles.size} островах (раздать ${C.a}, соседям ${C.b}, себе ${C.c}, пусть лежит ${C.d}); построено и сказано ${C.built}; просят в долг ${C.borrow}, из них при сытом амбаре ${C.fed}`);
assert.ok(C.isles.size >= Math.ceil(N / 3), 'полный амбар почти не случается'); assert.ok(C.built >= N, 'о построенном почти не слышно');
