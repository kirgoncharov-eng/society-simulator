// «Одна зима» when people do not live to its end: somebody the chief was going to see, a voice, a plotter dies or leaves
// between two weeks. The page of the winter must open on every week all the same, and every act must be taken. Found by
// living whole lives through (docs/playtest/review-9.md): the page fell on a name that was no more.
// node tools/winter-loss-check.mjs   (≈ 15 с)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { move, die } from './winter-players.mjs';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'); let winters = 0, gone = 0;
for (const seed of [12919, 27, 5000]) {
  const S0 = SIM.newWorld(seed, {}); while (S0.tick < 380) SIM.step(S0); const pack = SIM.serialize(S0);
  for (const a of S0.agents.filter(m => m.age >= 20 && m.age < 60).slice(0, 26)) {
    let S = SIM.restore(pack); SIM.setHero(S, a.id); S.hero.decide = true;
    for (let i = 0; i < 200; i++) { const c = SIM.winterCan(S); if (!c || c.ok || c.wait === undefined || c.wait > 200) break; for (const q of S.hero.asks || []) q.side = 1; SIM.step(S); }
    const c = SIM.winterCan(S); if (!c || !c.ok || !SIM.winterBegin(S).ok) continue; winters++; const R = die(a.id * 7 + seed);
    for (let i = 0; i < 90; i++) {
      const v = SIM.winterView(S); if (!v || v.ph === 'end') break;
      if (v.ph === 'over') {
        for (let d = 0; d < 7; d++) SIM.step(S); const l = Object.keys((S.hero.winter || { P: {} }).P).map(Number).filter(id => S._a.has(id));
        if (l.length > 3 && R() < 0.6) { const id = l[Math.floor(R() * l.length)], o = JSON.parse(SIM.serialize(S)), P = o.agents ? o : o.S; P.agents = P.agents.filter(x => x.id !== id); for (const g of P.groups) g.members = g.members.filter(x => x !== id); gone++; S = SIM.restore(JSON.stringify(o)); if (!SIM.winterView(S)) break; }
        SIM.winterView(S); SIM.winterWeek(S);
      } else if (v.ph === 'vote') SIM.winterFinish(S);
      else { const q = SIM.winterAct(S, move(v, R, 'clever')); assert.ok(q.ok, `остров ${seed}, ${a.id}, неделя ${i}: ${v.ph}: ${q.why}`); }
    }
  }
}
assert.ok(winters >= 30 && gone >= 60, `мало зим: ${winters}, умерло ${gone}`); console.log(`winter-loss ok: ${winters} зим, посреди зимы не стало ${gone} человек`);
