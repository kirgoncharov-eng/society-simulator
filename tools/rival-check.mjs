// КМ10.4 «Претендент виден заранее»: тот, кто поднимет переворот, назван на странице до него. Сначала npm run build.
// Запуск: node tools/rival-check.mjs [островов=12] [лет=15] [--old=путь/к/старому/sim.cjs]
// Герой — глава своей деревни (на одних островах) или простой общинник (на других); решает сам, на вопросы отвечает
// тем, что предлагает игра. Каждый день читаем SIM.heroRival. Проверяем:
// — каждый переворот в деревне героя по правилу мира (61-monthly) поднимает тот, кого страница называла претендентом,
//   и называла заранее; накануне переворота за него больше, чем нужно («ready»);
//   если герой — вождь, соперник идёт на сход («Против вас»), и страница называет день: место отнимают не раньше;
// — чтение ничего не меняет: мир, где страница читается каждый день, побайтно как мир, где не читается;
// — за претендента только те, кто правда к нему склоняется, а число и порог — те же, что у правила;
// — с --old мир без героя побайтно как в старой сборке.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const M = require('../dist/sim.cjs');
const args = process.argv.slice(2).filter(x => !x.startsWith('--'));
const islands = +(args[0] || 12), years = +(args[1] || 15);
const oldPath = (process.argv.find(x => x.startsWith('--old=')) || '').slice(6);
const md5 = s => createHash('md5').update(s).digest('hex');
const tot = { days: 0, named: 0, quiet: 0, ready: 0, near: 0, far: 0, coups: 0, foreseen: 0, other: 0, leads: [], can: {} };

function life(seed, chief, read) {
  const S = M.newWorld(seed, {});
  const g0 = S.groups.filter(g => g.members.length >= 8).sort((a, b) => b.members.length - a.members.length || a.id - b.id)[0];
  if (!g0) return null;
  const h = chief ? S._a.get(g0.leader) : g0.members.map(id => S._a.get(id)).filter(a => a.age >= 18 && a.age < 40 && a.id !== g0.leader).sort((a, b) => a.id - b.id)[0];
  if (!h) return null;
  M.setHero(S, h.id);
  let n = 0, lastEv = S.evId || 0;
  const q = (kind, a) => assert.ok(M.queueDayIntent(S, { id: 'r' + ++n, day: S.tick, revision: 1, kind, args: a }));
  q('decide', { on: true });
  const seen = new Set(), first = new Map(); let prev = null;
  while (S.tick < years * 360 && S._a.has(h.id)) {
    for (const x of M.heroAsks(S).asks) if (!seen.has(x.id)) { seen.add(x.id); q('answer', x.k === 'season' ? { ask: x.id, opt: x.def, keep: true } : { ask: x.id, opt: x.def }); }
    const R = read ? M.heroRival(S) : null;
    if (R) {
      tot.days++;
      if (R.quiet) tot.quiet++;
      else {
        tot.named++; tot[R.level]++;
        if (!first.has(R.ch)) first.set(R.ch, S.tick);
        // the same rule as the world: the backers lean to him, their number against the threshold
        assert.equal(R.n, R.yards.length);
        assert.ok(R.yards.every(y => M.leanOf(S, S._a.get(R.L), S._a.get(R.ch), S._a.get(y.id)) > 0), 'за претендента только склонные к нему');
        assert.equal(R.level === 'ready', R.frac > R.need, 'ready — когда поддержки больше порога');
        for (const c of R.can || []) tot.can[c.k] = (tot.can[c.k] || 0) + 1;
      }
    }
    const g = S._g.get(S._a.get(h.id).group);
    M.step(S);
    // a coup in the hero's village since yesterday
    if (read && g) for (const ev of S.events) {
      if (ev.id <= lastEv) break;
      if (ev.type !== 'coup' || !(ev.gs || []).includes(g.id)) continue;
      const by = (ev.who || [])[0];
      if (!/^Переворот в/.test(ev.text)) { tot.other++; continue; } // a priest's coup in the name of faith: another rule
      tot.coups++;
      assert.ok(prev && !prev.quiet && prev.ch === by, `сид ${seed}: переворот поднял тот, кого страница назвала накануне (${ev.text})`);
      // «Против вас» (58-mut): against the hero who is chief he goes to a gathering, and the page names its day
      if (prev.meet != null) assert.ok(prev.meet <= 1, `сид ${seed}: место отняли за ${prev.meet} дн. до названного дня`);
      else assert.equal(prev.level, 'ready', `сид ${seed}: накануне переворота за претендента больше, чем нужно`);
      tot.foreseen++; tot.leads.push(S.tick - first.get(by));
    }
    lastEv = S.evId || 0;
    prev = read ? M.heroRival(S) : null;
  }
  return md5(M.serialize(S));
}

for (let i = 0; i < islands; i++) {
  const seed = 5000 + 7919 * i, chief = i % 2 === 0;
  const a = life(seed, chief, true);
  if (a == null) continue;
  if (i < 4) assert.equal(life(seed, chief, false), a, `сид ${seed}: чтение страницы не меняет мир`);
}
if (oldPath) {
  const O = require(oldPath.startsWith('/') ? oldPath : process.cwd() + '/' + oldPath);
  for (let i = 0; i < Math.min(islands, 4); i++) {
    const run = X => { const W = X.newWorld(5000 + 7919 * i, {}); for (let d = 0; d < 10 * 360; d++) X.step(W); return md5(X.serialize(W)); };
    assert.equal(run(M), run(O), `мир без героя побайтно прежний, остров ${i}`);
  }
  console.log(`rival: мир без героя побайтно как в ${oldPath}`);
}
const L = tot.leads.slice().sort((p, q) => p - q), med = L.length ? L[L.length >> 1] : 0;
console.log(`rival: ${islands} × ${years} г.: дней ${tot.days}; претендент назван ${tot.named} (далеко ${tot.far}, близко ${tot.near}, хватает ${tot.ready}), тихо ${tot.quiet}`);
console.log(`rival: переворотов в деревне героя ${tot.coups}, названы заранее ${tot.foreseen}${L.length ? `; назван за ${L[0]}–${L[L.length - 1]} дней, медиана ${med}` : ''}; иных (именем веры) ${tot.other}`);
console.log(`rival: что можно сделать (дней с советом): ${Object.entries(tot.can).map(([k, v]) => `${k} ${v}`).join(', ') || 'нет'}`);
console.log('rival: ok');
