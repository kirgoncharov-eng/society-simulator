// Входы с титула: «Первая крыша» и «Утро Рохи и Миро» — это известный день известного острова и известные люди.
// Правила мира меняются, и люди живут иначе: проверка берёт остров, день и людей из самого экрана и смотрит, что сцена
// начнётся и скажет правду. («Одну зиму» так же проверяет winter-check.)   Запуск: node tools/title-check.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), src = f => readFileSync(new URL(`../src/ui/${f}`, import.meta.url), 'utf8');
const konst = (text, name) => { const m = new RegExp(`const ${name} = (\\{[^}]*\\})`).exec(text); assert.ok(m, `${name} не нашли`); return Function(`return ${m[1]}`)(); };
const to = (S, d) => { while (S.tick < d) SIM.step(S); return S; };

// «Первая крыша»: взрослый без дома, в шалаше, и в деревне есть изба, куда его пустят
{
  const F = konst(src('48-first-roof.js'), 'FIRST_ROOF'), S = to(SIM.newWorld(F.seed, {}), F.day), a = S._a.get(F.hero), g = a && S._g.get(a.group);
  assert.ok(a && g && g.home && a.age >= 18 && a.shelter && !a.house && !a.spouse, 'герой «Первой крыши» живёт один в шалаше');
  const deal = g.houses.map(h => ({ h, o: S._a.get(h.owner) })).filter(({ h, o }) => o && o.id !== a.id && o.group === g.id && o.house === h.id)
    .map(({ h, o }) => ({ kind: 'lodge', from: a.id, to: o.id, house: h.id, rent: F.rent, years: 1 })).find(d => SIM.judgeDeal(S, d).ok);
  assert.ok(deal, 'в деревне героя «Первой крыши» некому пустить его на постой'); assert.ok(a.wealth > F.rent, 'герою есть чем платить за постой');
  // both answers on copies: he moves in, or stays where he was
  const str = SIM.serialize(S), go = ask => { const T = SIM.restore(str); SIM.setHero(T, a.id); const send = (kind, args) => SIM.queueDayIntent(T, { id: `${kind}-t`, day: T.tick, revision: 1, kind, args }); send('decide', { on: true }); if (ask) send('ryad', deal); to(T, F.day + 2); return T._a.get(a.id); };
  const yes = go(true), no = go(false); assert.ok(yes.lodger && yes.house === deal.house, 'попросился — живёт в избе хозяина'); assert.ok(no.shelter && !no.house, 'остался — ночует в шалаше');
  console.log(`«Первая крыша»: ${a.name}, ${g.name}, пустит ${S._a.get(deal.to).name}`);
}
// «Утро Рохи и Миро»: Роха рубит лес на свою избу, Миро один готовит общее поле
{
  const F = konst(src('67-day-scene.js'), 'ROHA_SCENE'), S = to(SIM.newWorld(F.seed, {}), F.setupDay); SIM.setHero(S, F.heroId);
  const send = (kind, args) => SIM.queueDayIntent(S, { id: kind + S.tick, day: S.tick, revision: 1, kind, args }); send('decide', { on: true });
  while (S.tick < F.day) { const q = SIM.heroAsks(S).asks[0]; if (q) send('answer', { ask: q.id, opt: q.k === 'season' ? 'roof' : q.def, keep: true }); SIM.step(S); }
  const a = S._a.get(F.heroId), m = S._a.get(F.miroId), g = S._g.get(a.group);
  assert.equal(a.name, 'Роха'); assert.equal(m.name, 'Миро'); assert.equal(m.group, a.group, 'они из одной деревни'); assert.equal(a.job, 'wood', 'Роха рубит лес'); assert.ok(S.hero.logs > 0, 'на избу уже что-то срублено');
  assert.ok(g.site && g.site.kind === 'field' && m.job === 'build', 'Миро готовит общее поле');
  console.log(`«Утро Рохи и Миро»: ${g.name}, брёвен на избу ${S.hero.logs.toFixed(1)}`);
}
console.log('title-check: ok');
