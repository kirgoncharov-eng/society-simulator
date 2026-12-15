// СХ.5 «Правда картинки»: слова карточек не спорят с картой. Сначала npm run build.
// Запуск: node tools/truth-check.mjs [островов=12] [лет=3] [--report]
// Герой ставит свою избу (на деле сезона выбирает «roof», на прочем — что предлагает игра). Проверяем:
// — «Ближний лес вырублен» приходит, только когда у деревни нет своего зрелого леса ближе порога (WOOD_NEAR) и лес
//   соседа правда вдвое ближе, чем свой; расстояния карта меряет сама, мимо движка;
// — и приходит, когда это правда: на сиде 20838 свой лес деревни вырублен нарочно;
// — в названиях общин нет чужих этому миру слов.
// --report: только печатает замер, без порогов (для цифр «до»).
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const M = require('../dist/sim.cjs');
const args = process.argv.slice(2).filter(x => !x.startsWith('--'));
const islands = +(args[0] || 12), years = +(args[1] || 3), report = process.argv.includes('--report');
const N = 50, CS = 20, MATURE = 5, WOOD_NEAR = 170;
const FOREIGN = /Синдикат|Корпорац|Компани|Банк|Холдинг|Клан\b/;
const cellX = c => (c % N) * CS + 10, cellY = c => Math.floor(c / N) * CS + 10;

// the nearest mature wood a village may cut, as the map shows it: unowned or its own, not built on, not closed
function woodDist(S, g, owner) {
  let best = Infinity;
  const ban = g.forestBan ? new Set(g.forestBan.cells) : null;
  for (let c = 0; c < S.forest.length; c++) {
    if (S.forest[c] !== MATURE || S.wood[c] <= 0.25 || S.occ[c]) continue;
    const o = S.own ? S.own[c] : 0;
    if (owner ? o !== owner.id : (o && o !== g.id)) continue;
    if (!owner && ((ban && ban.has(c)) || (S.groves && S.groves[c]))) continue;
    const d = Math.hypot(cellX(c) - g.home.x, cellY(c) - g.home.y);
    if (d < best) best = d;
  }
  return best;
}

const cards = [], names = new Set();
// one hero's life; strip: on the first day the village's own wood is cut out on the whole island (the card must come)
function play(seed, years, strip) {
  const S = M.newWorld(seed, {}), out = [];
  const h = S.agents.filter(a => a.age >= 18 && a.age < 32 && a.group && a.role !== 'leader').sort((a, b) => a.id - b.id)[0];
  if (!h) return out;
  M.setHero(S, h.id);
  let n = 0;
  const q = (kind, a) => assert.ok(M.queueDayIntent(S, { id: 't' + ++n, day: S.tick, revision: 1, kind, args: a }));
  q('decide', { on: true });
  const seen = new Set();
  let stripped = !strip;
  while (S.tick < years * 360 && S._a.has(h.id)) {
    if (!stripped) {
      const a = S._a.get(h.id), g = a && S._g.get(a.group);
      if (g && g.home) { stripped = true; for (let c = 0; c < S.forest.length; c++) if (S.forest[c] === MATURE && (!S.own[c] || S.own[c] === g.id)) S.wood[c] = 0; }
    }
    for (const x of M.heroAsks(S).asks) {
      if (seen.has(x.id)) continue;
      seen.add(x.id);
      if (x.title === 'Ближний лес вырублен') {
        const a = S._a.get(h.id), g = a && S._g.get(a.group), o = S._g.get(x.g2);
        if (g && g.home && o) out.push({ seed, t: S.tick, own: woodDist(S, g, null), theirs: woodDist(S, g, o), g: g.name, o: o.name, why: x.why.join('; ') });
      }
      const opt = x.k === 'season' && x.opts.some(p => p[0] === 'roof') ? 'roof' : x.def;
      q('answer', x.k === 'season' ? { ask: x.id, opt, keep: true } : { ask: x.id, opt });
    }
    M.step(S);
  }
  for (const g of S.groups) names.add(g.name);
  return out;
}
for (let i = 0; i < islands; i++) cards.push(...play(5000 + 7919 * i, years, false));
// the card still comes when it is true: seed 20838 with the village's own wood cut out (a neighbour has its own forest)
const forced = play(20838, 2, true);
cards.push(...forced);

const r = d => (d === Infinity ? 'нет' : Math.round(d));
const lies = cards.filter(c => c.own < WOOD_NEAR || !(c.theirs * 2 <= c.own));
console.log(`truth: ${islands} × ${years} г.: карточек «Ближний лес вырублен» ${cards.length - forced.length} (и ${forced.length} нарочно), из них неправда ${lies.length} (свой лес ближе ${WOOD_NEAR} или чужой не вдвое ближе)`);
for (const c of cards) console.log(`  сид ${c.seed} · день ${c.t} · «${c.g}»: свой лес ${r(c.own)}, лес «${c.o}» ${r(c.theirs)}${lies.includes(c) ? '  ← неправда' : ''}`);
console.log(`truth: свой лес вырублен нарочно (сид 20838): карточка ${forced.length ? `пришла на день ${forced[0].t} — ${forced[0].why}` : 'не пришла'}`);
const bad = [...names].filter(x => FOREIGN.test(x));
console.log(`truth: названий общин ${names.size}, чужих слов: ${bad.length ? bad.join(', ') : 'нет'}`);
if (!report) {
  assert.equal(lies.length, 0, 'карточка о вырубленном лесе при лесе рядом');
  assert.ok(forced.length > 0, 'карточка не приходит, даже когда своего леса правда нет');
  assert.equal(bad.length, 0, 'чужие слова в названиях общин');
  console.log('truth: ok');
}
