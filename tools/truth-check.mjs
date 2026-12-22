// СХ.5 «Правда картинки»: слова карточек не спорят с картой. Сначала npm run build.
// Запуск: node tools/truth-check.mjs [островов=12] [лет=3] [--report]
// Герой ставит свою избу (на деле сезона выбирает «roof», на прочем — что предлагает игра). Проверяем:
// — «Ближний лес вырублен» приходит, только когда у деревни нет своего зрелого леса ближе порога (WOOD_NEAR) и лес
//   соседа правда вдвое ближе, чем свой; расстояния карта меряет сама, мимо движка;
// — и приходит, когда это правда: на сиде 20838 свой лес деревни вырублен нарочно;
// — в названиях общин нет чужих этому миру слов.
// ИВ0 «Правда экрана» — экран не говорит неправды о герое:
// — вопрос «Своей избы пока нет» не висит (и не виден странице), когда у героя уже есть крыша;
// — «Вы остаётесь в шалаше» не говорится тому, у кого есть дом;
// — изба героя идёт одной дорогой (SIM.heroRoof): брёвна → леса хватает → сруб → готова → свой дом; при своём доме стройки нет,
//   сруб — тот, что движок ставит семье героя (site.forH);
// — совет сезона по умолчанию предлагает дело, которым герой занят (если оно ещё открыто ему);
// — соперник или враг не «по душе» в строках вопроса;
// — в странице нет чужого текста демо-сцены Рохи и Миро в итоге дня и падежа «родом с Стольный Берег».
// --report: только печатает замер, без порогов (для цифр «до»).
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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

// ИВ0: one hero per island lives through several years; he builds his own house, answers the rest by the rule's word,
// and once a year turns a roof down to see what the answer says
const STAGE = { logs: 0, enough: 1, frame: 2, ready: 3 };
const iv = { days: 0, stale: 0, shack: 0, ownBuild: 0, wrongSite: 0, back: 0, defs: 0, defWrong: 0, liked: 0, stages: {}, owns: 0 };
function liveIV(seed, years) {
  const S = M.newWorld(seed, {});
  const h = S.agents.filter(a => a.age >= 18 && a.age < 30 && a.group && a.role !== 'leader' && !a.spouse).sort((a, b) => a.id - b.id)[0];
  if (!h) return;
  M.setHero(S, h.id);
  let n = 0, best = -1, wasOwn = false, said = null;
  const q = (kind, a) => assert.ok(M.queueDayIntent(S, { id: 'iv' + ++n, day: S.tick, revision: 1, kind, args: a }));
  q('decide', { on: true });
  const seen = new Set();
  while (S.tick < years * 360 && S._a.has(h.id) && !S.hero.dead) {
    const a = S._a.get(h.id), g = a.group && S._g.get(a.group);
    iv.days++;
    const v = M.heroAsks(S);
    // the page never sees a request for a roof once there is one
    if (a.house && v.asks.some(x => x.k === 'lodge')) iv.stale++;
    // what the last answer said
    if (v.last && v.last !== said && v.last.t === S.tick - 1) { said = v.last; if (said.txt === 'Вы остаётесь в шалаше' && a.house && iv.prevHouse) iv.shack++; }
    iv.prevHouse = !!a.house;
    // one road for the house
    if (a.group !== iv.at) { iv.at = a.group; best = -1; wasOwn = false; } // the family moved to another village: the house there is begun anew
    const r = M.heroRoof(S);
    if (r && r.live === 'own') { if (r.build) iv.ownBuild++; if (!wasOwn) iv.owns++; wasOwn = true; }
    if (r && r.build) {
      iv.stages[r.build.stage] = (iv.stages[r.build.stage] || 0) + 1;
      if (r.build.stage === 'frame' && !(g && g.site && g.site.kind === 'house' && g.site.x === r.build.x && g.site.y === r.build.y)) iv.wrongSite++;
      const k = STAGE[r.build.stage];
      if (k < best) iv.back++;
      best = Math.max(best, k);
    }
    for (const x of v.asks) {
      if (seen.has(x.id)) continue;
      seen.add(x.id);
      // a rival or an enemy is not «по душе»
      const o = x.who != null && S._a.get(x.who), b = o && ((a.bonds && a.bonds[o.id]) || (o.bonds && o.bonds[a.id]));
      if (b && (b[0] === 'rival' || b[0] === 'enemy') && (x.why || []).some(w => /по душе|ладите/.test(w) && w.includes(o.name))) iv.liked++;
      if (x.k === 'season') {
        const last = (S.hero.seasons || []).slice(-1)[0];
        if (last && last.key === S.hero.seasonAsked - 1 && last.k !== 'help' && x.opts.some(p => p[0] === last.k) && !x.opts.some(p => p[0] === 'rule')) { iv.defs++; if (x.def !== last.k) iv.defWrong++; }
      }
      const opt = x.k === 'season' ? (x.opts.some(p => p[0] === 'roof') && !(r && r.live === 'own') ? 'roof' : x.def) : x.k === 'lodge' && S.tick % 360 < 180 ? 'no' : x.def;
      q('answer', x.k === 'season' ? { ask: x.id, opt, keep: false } : { ask: x.id, opt });
    }
    M.step(S);
  }
}
const ivIslands = Math.max(4, islands);
for (let i = 0; i < ivIslands; i++) liveIV(5000 + 7919 * i, Math.max(3, years + 1));
const page = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
const pageLies = ['Миро трудился на общем поле один', 'Миро работал на поле один', 'Полный день рубки на свою избу', 'родом с ${esc(boat.shore)}', '/6 возов'].filter(t => page.includes(t));
console.log(`truth ИВ0: ${ivIslands} героев, ${iv.days} дней; висящих «Своей избы пока нет» при крыше ${iv.stale}; «остаётесь в шалаше» при доме ${iv.shack}`);
console.log(`truth ИВ0: изба — дней по стадиям ${JSON.stringify(iv.stages)}, своих домов ${iv.owns}; стройка при своём доме ${iv.ownBuild}, сруб не тот ${iv.wrongSite}, шагов назад ${iv.back}`);
console.log(`truth ИВ0: советов с прошлым делом ${iv.defs}, по умолчанию не оно ${iv.defWrong}; соперник «по душе» ${iv.liked}; чужой текст в странице: ${pageLies.length ? pageLies.join(' | ') : 'нет'}`);
if (!report) {
  assert.equal(lies.length, 0, 'карточка о вырубленном лесе при лесе рядом');
  assert.ok(forced.length > 0, 'карточка не приходит, даже когда своего леса правда нет');
  assert.equal(bad.length, 0, 'чужие слова в названиях общин');
  assert.equal(iv.stale, 0, 'вопрос о постое при своей крыше');
  assert.equal(iv.shack, 0, '«остаётесь в шалаше» при доме');
  assert.equal(iv.ownBuild + iv.wrongSite + iv.back, 0, 'изба героя идёт не одной дорогой');
  assert.ok(iv.owns > 0 && iv.stages.frame > 0, 'ни один герой не дошёл до своего сруба и дома — проверка ничего не видит');
  assert.ok(iv.defs > 0, 'ни одного совета с прошлым делом — проверка ничего не видит');
  assert.equal(iv.defWrong, 0, 'совет сезона по умолчанию предлагает не текущее дело');
  assert.equal(iv.liked, 0, 'соперник или враг «по душе»');
  assert.equal(pageLies.length, 0, 'чужой текст на странице');
  console.log('truth: ok');
}
