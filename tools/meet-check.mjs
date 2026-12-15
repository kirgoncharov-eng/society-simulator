// КМ11.1 «К человеку надо дойти»: просьба к человеку — это визит. Сначала npm run build.
// Запуск: node tools/meet-check.mjs [островов] [лет] [--old=путь/к/старому/sim.cjs]
// Проверяем на настоящих мирах (ничего не подстраиваем, кроме одного случая «вы сами в пути» — на копии):
// — к тому, кто с караваном или в походе, герой не пойдёт: просьба не случается, причина — где он;
// — к соседу по деревне — просьба идёт как раньше (усталости нет);
// — к живущему в другой деревне — сходить и устать: сил у героя меньше, чем без похода (просьба опекунства);
// — просьба, отклонённая по своей причине (помогать можно только своим), не утомляет: никуда не ходили;
// — карточка человека (visitView) говорит то же, что сделает рассвет; чтение карточки мир не меняет;
// — serialize/restore даёт тот же мир; с --old мир без героя побайтно как в старой сборке.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const M = require('../dist/sim.cjs');
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 2, YEARS = nums[1] || 3;
const oldPath = (process.argv.find(x => x.startsWith('--old=')) || '').slice(6);
const md5 = s => createHash('md5').update(s).digest('hex');
let qn = 0;
const act = (S, kind, args) => {
  const id = 'm' + ++qn; assert.ok(M.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} не встал в очередь`);
  M.step(S); return M.dayIntentView(S, id).result;
};
const answerAll = S => { for (const x of M.heroAsks(S).asks) act(S, 'answer', x.k === 'season' ? { ask: x.id, opt: x.def, keep: true } : { ask: x.id, opt: x.def }); };
const away = o => o.war || o.car || o.scout || o.pilgrim || o.relocation || o.escape;

const T = { away: 0, here: 0, walk: 0, self: 0, noway: 0, tired: 0 };
for (let i = 0; i < ISL; i++) {
  const seed = 9100 + i * 37;
  const S = M.newWorld(seed, {});
  const g0 = S.groups.filter(g => g.members.length >= 4).sort((a, b) => b.members.length - a.members.length || a.id - b.id)[0];
  const hid = g0.members.map(id => S._a.get(id)).filter(a => a.age >= 20 && a.id !== g0.leader).sort((a, b) => a.id - b.id)[0].id;
  M.setHero(S, hid); act(S, 'decide', { on: true });
  const done = { away: 0, here: 0, walk: 0 };
  while (S.tick < YEARS * 360 && S._a.has(hid) && (done.away < 2 || done.here < 2 || done.walk < 2)) {
    answerAll(S);
    const a = S._a.get(hid);
    if (away(a)) { M.step(S); continue; }
    // кто сегодня где: в отъезде, свой, в другой деревне
    const far = S.agents.filter(o => o !== a && o.age >= 16).sort((x, y) => x.id - y.id);
    const pick = f => far.find(o => f(o) && M.visitView(S, o.id)) || null;
    const cases = [
      ['away', pick(o => away(o))],
      ['here', pick(o => !away(o) && o.group === a.group && o.age >= 18)],
      ['walk', pick(o => !away(o) && o.group && o.group !== a.group && o.age >= 18 && M.visitView(S, o.id).ok)]
    ];
    let did = false;
    for (const [k, o] of cases) {
      if (!o || done[k] >= 2 || did) continue;
      const V = M.visitView(S, o.id), h0 = md5(M.serialize(S));
      M.visitView(S, o.id); assert.equal(md5(M.serialize(S)), h0, 'чтение карточки не меняет мир');
      if (k === 'away') { assert.ok(!V.ok && V.away, `${seed}: карточка видит отъезд ${o.name}`); }
      if (k === 'here') { assert.ok(V.ok && V.here && !V.km, `${seed}: свой — дома, вечером`); }
      if (k === 'walk') { assert.ok(V.ok && !V.here && V.km > 0 && V.gname, `${seed}: чужой — N км пути`); }
      const snap = M.serialize(S), St0 = { ...(S.stats.meet || {}) };
      const B = M.restore(snap); // та же ночь без просьбы — для сравнения сил
      const r = act(S, k === 'away' ? 'favor' : 'guardian', { by: hid, to: o.id }); M.step(B);
      const St = S.stats.meet;
      if (k === 'away') {
        assert.ok(!r.ok && /нет дома/.test(r.why) && r.away, `${seed}: к ${o.name} в отъезде не ходят: ${r.why}`);
        assert.equal(St.away, (St0.away || 0) + 1);
        if (done.away === 0) console.log(`meet: ${seed}: «${r.why}»`);
      } else {
        assert.ok(r.ok, `${seed}: ${k}: визит состоялся: ${r.why}`);
        assert.equal(St[k], (St0[k] || 0) + 1, `${seed}: счётчик ${k}`);
        const e1 = S._a.get(hid).energy, e0 = B._a.get(hid).energy;
        if (k === 'here') assert.ok(Math.abs(e1 - e0) < 1e-9, `${seed}: к соседу ходить не устаёшь (${e0} → ${e1})`);
        if (k === 'walk') {
          // та же просьба о помощи к нему же — отклонена по своей причине, сил не тратит
          const C = M.restore(snap), D = M.restore(snap), r2 = act(C, 'favor', { by: hid, to: o.id }); M.step(D);
          assert.ok(!r2.ok && C._a.get(hid).energy === D._a.get(hid).energy, `${seed}: отклонённая просьба не утомляет: ${r2.why}`);
        }
        if (k === 'walk') { assert.ok(e1 < e0 - 0.019, `${seed}: дальний визит утомляет (${e0.toFixed(3)} → ${e1.toFixed(3)})`); T.tired++; if (done.walk === 0) console.log(`meet: ${seed}: к ${o.name} в «${V.gname}», ${V.km} км — силы ${e0.toFixed(2)} → ${e1.toFixed(2)}; ответ: ${r.agreed ? 'берётся быть опекуном' : 'не берётся'}`); }
      }
      done[k]++; T[k]++; did = true;
    }
    if (!did) M.step(S);
  }
  assert.ok(done.away && done.here && done.walk, `${seed}: все три случая встретились: ${JSON.stringify(done)}`);
  // герой сам в пути — на копии, только карточка
  { const C = M.restore(M.serialize(S)), a = C._a.get(hid); if (a) { a.pilgrim = { t: C.tick }; const o = C.agents.find(x => x !== a && !away(x)); const V = M.visitView(C, o.id); assert.ok(V && !V.ok && V.self && /вы сами/.test(V.why), 'сам в пути — никого не навестить'); T.self++; } }
  // restore даёт тот же мир
  { const snap = M.serialize(S), A = M.restore(snap), B = M.restore(snap); for (let d = 0; d < 30; d++) { M.step(A); M.step(B); } assert.equal(md5(M.serialize(A)), md5(M.serialize(B)), 'restore'); }
}
console.log(`meet: ${ISL} островов: в отъезде ${T.away}, свои ${T.here}, в другой деревне ${T.walk} (устал ${T.tired}), сам в пути ${T.self}`);

if (oldPath) {
  const O = require(oldPath.startsWith('/') ? oldPath : '../' + oldPath);
  for (let i = 0; i < ISL; i++) {
    const seed = 9100 + i * 37, A = M.newWorld(seed, {}), B = O.newWorld(seed, {});
    for (let d = 0; d < YEARS * 360; d++) { M.step(A); O.step(B); }
    assert.equal(md5(M.serialize(A)), md5(M.serialize(B)), `${seed}: мир без героя как в старой сборке`);
  }
  console.log(`meet: мир без героя побайтно как в старой сборке (${ISL} × ${YEARS} лет)`);
}
console.log('meet: ok');
