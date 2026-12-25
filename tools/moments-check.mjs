// Надписи над деревней (src/ui/29-village-moments.js): node tools/moments-check.mjs [островов=3] [лет=10] [--print]
// Without a browser: the notices are pure comparison of yesterday's village and today's. On each island a hero lives with
// his questions answered by default, and each day is compared the way the page does it. Checked:
// 1. every notice is a short whole phrase: no «undefined», no Latin letters, no numbers but an age, at most 60 letters;
// 2. it is true: the dead are dead, the newborn is among the children, the married are married, the house stands;
// 3. it is not silent and not a crowd: from 2 to 30 notices a year, not more than a tenth of the days with more than one;
// 4. every death of a neighbour and every birth in the hero's village is told;
// 5. reading the village changes nothing in the world.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), ISL = nums[0] || 3, YEARS = nums[1] || 10, PRINT = process.argv.includes('--print');
const src = f => readFileSync(new URL(`../src/ui/${f}`, import.meta.url), 'utf8');
const state = src('18-model-registry.js').match(/function normalizeBuildState[\s\S]*?\n}\n/)[0];
const { vmLook, vmChanges } = new Function('SIM', `${state}\n${src('29-village-moments.js')}\nreturn { vmLook, vmChanges };`)(SIM);
const bad = [], kinds = {}; let years = 0, all = 0, crowd = 0, days = 0;
for (let i = 0; i < ISL; i++) {
  const S = SIM.newWorld(5000 + 7919 * i); while (S.tick < 420) SIM.step(S);
  const h = S.agents.filter(a => a.age >= 18 && a.age <= 29 && a.group && S._g.get(a.group).home && a.role !== 'leader').sort((a, b) => S._g.get(b.group).members.length - S._g.get(a.group).members.length || a.id - b.id)[0];
  if (!h || SIM.setHero(S, h.id) === false) { bad.push(`остров ${i}: нет героя`); continue; }
  let was = null, gid = null, told = 0; const from = S.tick;
  while (S.tick < from + YEARS * 360 && S.hero && !S.hero.dead) {
    SIM.step(S);
    const a = S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group);
    if (!g || !g.home) { was = null; continue; }
    const mark = days % 200 === 0 ? SIM.serialize(S) : null, now = vmLook(S, g);
    if (was && gid === g.id) {
      const list = vmChanges(S, was, now, a.id), at = `остров ${i}, день ${S.tick}`; days++;
      if (list.length > 1) crowd++;
      for (const m of list) {
        told++; all++; kinds[m.k] = (kinds[m.k] || 0) + 1; if (PRINT) console.log(at, m.k, m.text);
        if (/undefined|NaN|null|\[object|[a-z]/i.test(m.text) || m.text.length > 60 || (/\d/.test(m.text) && m.k !== 'death' && !/^Пришли переселенцы/.test(m.text))) bad.push(`${at}: «${m.text}»`);
        if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) bad.push(`${at}: «${m.text}» нигде`);
        if (m.k === 'death' && !m.kid && !/(\d+ (год|года|лет)|моря|утонула?|в бою|убита?)$/.test(m.text)) bad.push(`${at}: возраст «${m.text}»`);
        if (m.k === 'wedding' && !S._a.get(m.id)?.spouse) bad.push(`${at}: свадьба без брака «${m.text}»`);
        if (m.id && !S._a.has(m.id)) bad.push(`${at}: «${m.text}» открывает карточку того, кого нет`);
      }
      const died = [...was.people.keys()].filter(id => !S._a.has(id)).length, gone = list.filter(m => (m.k === 'death' && !m.kid) || (m.k === 'leave' && !m.id) || (m.k === 'leave' && !S._a.has(m.id))).length;
      if (died !== gone) bad.push(`${at}: ушли из жизни ${died}, сказано про ${gone}`);
      const born = (S.kids || []).filter(k => k.g === g.id && !was.kids.has(`${k.t}/${k.mo}`) && k.t >= was.tick && (now.people.has(k.mo) || now.people.has(k.fa))).length;
      if (born !== list.filter(m => m.k === 'birth').length) bad.push(`${at}: родились ${born}, сказано про ${list.filter(m => m.k === 'birth').length}`);
    }
    if (mark && SIM.serialize(S) !== mark) bad.push(`остров ${i}: чтение деревни изменило мир`);
    was = now; gid = g.id;
  }
  const y = (S.tick - from) / 360; years += y; console.log(`остров ${5000 + 7919 * i}: ${y.toFixed(1)} лет, надписей ${told}, в год ${(told / y).toFixed(1)}`);
}
if (all / years < 2 || all / years > 30) bad.push(`в год ${(all / years).toFixed(1)} надписей: нужно от 2 до 30`);
if (crowd > days * 0.1) bad.push(`слишком часто сразу по нескольку: ${crowd} дней из ${days}`);
for (const b of bad.slice(0, 20)) console.log('✗', b);
console.log(bad.length ? `moments-check: ${bad.length} ошибок` : `moments-check: ok (${JSON.stringify(kinds)}, в год ${(all / years).toFixed(1)})`);
process.exit(bad.length ? 1 : 0);
