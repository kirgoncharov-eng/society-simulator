// СХ.3 «Совет сезона»: вопросы без спешки ждут сбоку и на совете. Сначала npm run build.
// Запуск: node tools/council-check.mjs [островов=2] [лет=3] [--old=путь/к/старому/sim.cjs]
// Герой решает сам; игрок отвечает сразу только на то, что останавливает время, а на вопросы сбоку — на совете
// (когда настал его день) или не отвечает вовсе. Проверяем:
// — сбоку дело сезона, постой и ряды, дружина и вера, суд главы, руки и старший на стройке; свадьба, война, наследство,
//   место — по-прежнему останавливают время (сцены — в stops-check);
// — дело сезона ждёт не дольше конца своего сезона; просьба ждёт совета и ещё дни на ответ после него; заклад голодного
//   соседа совета не ждёт;
// — ни один вопрос не пропал: каждый решён ответом игрока или, когда срок вышел, ответом правила с пометкой «само»;
// — serialize/restore посреди ожидания даёт тот же мир; с --old мир без героя побайтно как в старой сборке.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const M = require('../dist/sim.cjs');
const islands = +(process.argv[2] || 2), years = +(process.argv[3] || 3);
const oldPath = (process.argv.find(x => x.startsWith('--old=')) || '').slice(6);
const md5 = s => createHash('md5').update(s).digest('hex');
const SIDE = new Set(['case', 'ryadIn', 'lodge', 'retainer', 'faith', 'court', 'hands', 'boss']); // a scene is aside or not by its own hurry (stops-check)
const GRAVE = new Set(['brink', 'kid', 'war', 'threat', 'fall', 'oath']);
const KINDS = new Set(['court', 'place', 'hands', 'boss', 'season', 'case', 'war', 'threat', 'exile', 'hered', 'band', 'wed', 'retainer', 'faith', 'lodge', 'pledge', 'ryadIn', 'feud', 'fall']);
const tot = { asks: 0, side: 0, council: 0, atCouncil: 0, late: 0, stops: 0, restore: 0 };

for (let i = 0; i < islands; i++) {
  const seed = 5000 + 7919 * i, S = M.newWorld(seed, {});
  const h = S.agents.filter(a => a.age >= 18 && a.age < 32 && a.group && a.role !== 'leader').sort((a, b) => a.id - b.id)[0];
  M.setHero(S, h.id);
  let n = 0, restored = false;
  const q = (kind, args) => assert.ok(M.queueDayIntent(S, { id: 'c' + ++n, day: S.tick, revision: 1, kind, args }));
  q('decide', { on: true });
  const seen = new Map(), answered = new Set();
  while (S.tick < years * 360 && S._a.has(h.id)) {
    for (const x of M.heroAsks(S).asks) {
      if (!seen.has(x.id)) {
        seen.set(x.id, x); tot.asks++;
        if (GRAVE.has(x.k)) assert.ok(!x.side, `${x.k}: беда не ждёт сбоку`); else if (x.side && x.k !== 'scene' && !SIDE.has(x.k)) assert.ok(x.left >= 10, `${x.k}: отложено директором ритма только на ${x.left} дн.`); // Фаза А: what may not stop the clock this month waits aside, and has time to be seen (58-chronicler paceMay)
        if (x.side) tot.side++; else tot.stops++;
        if (x.k === 'case' && x.urgent) assert.ok(!x.side && x.council == null && x.until - x.t <= 3, `срочный случай не ждёт неделями: ${x.title}`);
        else if (x.k === 'case') assert.ok(x.council == null && x.until - x.t <= 20, `дело сезона ждёт не дольше 20 дней: ${x.title}`);
        if (x.council != null) {
          tot.council++;
          assert.ok(x.council > x.t && x.until >= x.council + 6, `просьба ждёт совета и дни после него: ${x.title}`);
        }
      }
      if (answered.has(x.id)) continue;
      // the player: what stops time — at once; what waits for the council — on its day; the rest of the aside — never
      if (!x.side || (x.council != null && S.tick >= x.council)) {
        if (x.side) tot.atCouncil++;
        answered.add(x.id); q('answer', x.k === 'season' ? { ask: x.id, opt: x.def, keep: true } : { ask: x.id, opt: x.def }); // «держаться этого дела» — как в карточке по умолчанию
      }
    }
    // serialize/restore in the middle of a wait for the council gives the same world
    if (!restored && M.heroAsks(S).asks.some(x => x.council != null && x.council > S.tick)) {
      restored = true; tot.restore++;
      const R = M.restore(M.serialize(S)), A = M.restore(M.serialize(S));
      for (let d = 0; d < 120; d++) { M.step(R); M.step(A); }
      assert.equal(md5(M.serialize(R)), md5(M.serialize(A)), 'restore посреди ожидания совета');
    }
    M.step(S);
  }
  const st = S.stats.asks || {};
  for (const k in st) if (k.endsWith('_late')) tot.late += st[k];
  // nothing lost: every question seen is either still open or was resolved (the counters of the resolutions add up)
  // (S.stats.asks also keeps other counters — feasts, favours, habits — so only the kinds of questions are summed)
  const sum = f => Object.entries(st).filter(([k]) => f(k)).reduce((s, [, v]) => s + v, 0);
  const made = sum(k => KINDS.has(k)), done = sum(k => KINDS.has(k.split('_')[0]) && k.includes('_'));
  // a scene still open on the last day is no question of these kinds: both sides count the same ones
  assert.equal(done + M.heroAsks(S).asks.filter(x => KINDS.has(x.k)).length, made, `сид ${seed}: ни один вопрос не пропал`);
}

if (oldPath) {
  const O = require(oldPath.startsWith('/') ? oldPath : process.cwd() + '/' + oldPath);
  for (let i = 0; i < islands; i++) {
    const run = X => { const W = X.newWorld(5000 + 7919 * i, {}); for (let d = 0; d < 5 * 360; d++) X.step(W); return md5(X.serialize(W)); };
    assert.equal(run(M), run(O), `мир без героя побайтно прежний, остров ${i}`);
  }
  console.log(`council: мир без героя побайтно как в ${oldPath} (${islands} × 5 лет)`);
}
console.log(`council: ${islands} × ${years} г.: вопросов ${tot.asks}; останавливают время ${tot.stops}, сбоку ${tot.side} (из них ждут совета ${tot.council}, отвечено на совете ${tot.atCouncil}); решилось само ${tot.late}; restore посреди ожидания ${tot.restore}`);
console.log('council: ok');
