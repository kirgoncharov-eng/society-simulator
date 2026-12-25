// Прозвища (58-nick): в деревне героя нет двух живых людей с одним именем, вожди острова не тёзки друг другу и герою,
// самого героя не переименовывают, прозвище держится всю жизнь и склоняется. Мир без героя сторожит world-same-check.
// node tools/nick-check.mjs [жизней=16] [лет=4]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), N = +(process.argv[2] || 16), Y = +(process.argv[3] || 4), T0 = Date.now();
const CASES = ['genitive', 'dative', 'accusative', 'instrumental', 'prepositional'], decl = (name, sex) => CASES.map(c => SIM.nameCase({ name, sex }, c)).join(', ');
assert.equal(decl('Таар Младший', 'm'), 'Таара Младшего, Таару Младшему, Таара Младшего, Тааром Младшим, Тааре Младшем');
assert.equal(decl('Таар Тихий', 'm'), 'Таара Тихого, Таару Тихому, Таара Тихого, Тааром Тихим, Тааре Тихом');
assert.equal(decl('Таар Пришлый', 'm'), 'Таара Пришлого, Таару Пришлому, Таара Пришлого, Тааром Пришлым, Тааре Пришлом');
assert.equal(decl('Лана Младшая', 'f'), 'Ланы Младшей, Лане Младшей, Лану Младшую, Ланой Младшей, Лане Младшей');
assert.equal(decl('Лана Гордая', 'f'), 'Ланы Гордой, Лане Гордой, Лану Гордую, Ланой Гордой, Лане Гордой');
assert.equal(decl('Лана Дальняя', 'f'), 'Ланы Дальней, Лане Дальней, Лану Дальнюю, Ланой Дальней, Лане Дальней');
let given = 0, days = 0; const seen = [];
for (let i = 0; i < N; i++) {
  const S = SIM.newWorld(11 + i * 7, {}); while (S.tick < 900) SIM.step(S);
  // the hero is one who has a namesake, if there is one: that is where the rule works
  const c = {}; for (const m of S.agents) c[m.name] = (c[m.name] || 0) + 1;
  const F = S.agents.filter(m => m.group && m.age > 18 && m.age < 40 && !m.captive), a = F.find(m => c[m.name] > 1) || F[0]; if (!a) continue;
  const name = a.name, nick = new Map(); SIM.setHero(S, a.id); S.hero.decide = 1;
  for (let d = 0; d < Y * 360; d++) {
    SIM.step(S); const h = S._a.get(a.id); if (!h || S.hero.id !== a.id) break; days++; assert.equal(h.name, name, 'героя не переименовали');
    for (const m of S.agents) { const w = nick.get(m.id); if (w) assert.equal(m.name, w, 'прозвище держится'); else if (m.name.includes(' ')) { nick.set(m.id, m.name); given++; seen.push(m.bio.filter(b => b[1] === 'named').pop()[2]); } }
    if (S.tick % 3) continue;
    const g = S._g.get(h.group), ids = new Set([...(g ? g.members : []), ...S.groups.filter(q => !q.dead && q.home && q.leader).map(q => q.leader)]), by = {};
    for (const id of ids) { const m = S._a.get(id); if (!m || (m.joined === S.tick)) continue; assert.ok(!by[m.name], `день ${S.tick}: двое по имени ${m.name}`); by[m.name] = 1; }
  }
}
console.log(`жизней ${N}, дней ${days}, прозвищ ${given}`); for (const s of seen.slice(0, 8)) console.log(' ', s);
assert.ok(given >= N / 4, 'прозвища дают'); console.log(`nick-check: ok (${Math.round((Date.now() - T0) / 1000)} с)`);
