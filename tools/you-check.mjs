// «Вы, а не Вимир»: node tools/you-check.mjs [миров] [лет]
// Летопись пишет о герое в третьем лице («Вимир платит»), а игроку итог его ответа говорят прямо: «Вы платите».
// 1. В исходниках: у каждого глагола при {hero} есть форма для игрока ({you?платит|платите}).
//    И у каждого, о ком или чьими устами говорят, глагол согласован по роду: «{x} пришёл» без пары «пришла» — ошибка.
// 2. В жизни: на каждую открывшуюся сцену даём все ответы. Итог не называет героя по имени, согласован с «вы», без дыр.
//    И обещание: сказано «вы дадите обещание» — слово дано; не сказано — слова нет.
// 3. Ни один вопрос (заголовок, причины, ответы) и ни один итог других вопросов не говорит о герое по имени, разве что в чужих словах, в кавычках.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), N = +(process.argv[2] || 4), YEARS = +(process.argv[3] || 6), dir = new URL('../src/engine/', import.meta.url);
const NOUN = /^(нет|лет|свет|ответ|совет|цвет|привет|обет|запрет|живот|счёт|след|отчёт|расчёт|народ|кредит|щит|мост|рост|хвост|гость|кость|лист|пост|хребет|предмет)$/, V3 = '(?:не )?([а-яё]+(?:ет|ёт|ит|ется|ётся|ится))(?![а-яё])';
let marks = 0;
for (const f of readdirSync(dir).filter(f => /^58-(scene|tale)/.test(f))) for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/'((?:\\.|[^'\\\n])*)'|`((?:\\.|[^`\\])*)`/g)) {
  const t = m[1] ?? m[2]; marks += (t.match(/\{you\?/g) || []).length;
  const bare = t.match(new RegExp(`\\{hero\\} (?:[а-яё]+ )?${V3}`)) || t.match(new RegExp(`(?:^|[^а-яё])${V3}(?: теперь| уже)? \\{hero\\}`));
  assert.ok(!bare || NOUN.test(bare[1]), `${f}: «${t}» — нет формы для игрока: {you?${bare && bare[1]}|…}`);
  const male = t.replace(/\{[^{}]*\?[^{}]*\}/g, '#').match(/(?:^|[^А-ЯЁа-яё])(?:[Тт]ы|[Яя]|\{\w+\}) (?:[а-яё]+ )?([а-яё]*(?:[аяиеёуыо]л|лся|нёс|вёз|лёг|мог|рос|спас|погиб|умер)|должен|обязан|готов|сам|рад|прав|виноват)(?![а-яё#{$\[<])/);
  assert.ok(!male || /^Из задних рядов/.test(t), `${f}: «${t}» — а если это женщина? «${male && male[1]}»`);
}
assert.ok(marks > 300, `помечено глаголов: ${marks}`);
const T = { scenes: 0, answers: 0, asks: 0, vows: 0, keys: new Set() }, samples = [];
for (let i = 0; i < N; i++) {
  const seed = 6100 + i * 1237, S = SIM.newWorld(seed, {}); for (let d = 0; d < 40; d++) SIM.step(S);
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age > 22 && a.age < 40 && a.sex === (i % 2 ? 'f' : 'm')).sort((p, q) => p.id - q.id)[0]; if (!h) continue;
  const go = (W, kind, args, k = '') => SIM.queueDayIntent(W, { id: `${kind}${W.tick}${args.ask || ''}${k}`, day: W.tick, revision: 1, kind, args });
  SIM.setHero(S, h.id); go(S, 'decide', { on: true }); SIM.step(S); const seen = new Set();
  // the hero by name, in any case, outside somebody's quoted words
  const mine = new RegExp(`(^|[^А-ЯЁа-яё])(${['', 'genitive', 'dative', 'accusative', 'instrumental', 'prepositional'].map(c => (c ? SIM.nameCase(h, c) : h.name)).join('|')})(?![а-яё]| (?:Пришл|Младш|Старш|Тих|Горд|Упрям|Добр|Умел|Богат|Дальн|Друг)[а-я])`); // «Лейол Младший» is another man (58-nick)
  const spoken = (t, w) => { for (let p = ''; p !== t;) { p = t; t = t.replace(/«[^«»]*»/g, '…'); } assert.ok(!mine.test(t), `${w}: игроку говорят о нём по имени: «${t}»`); };
  for (const end = S.tick + YEARS * 360; S.tick < end && !S.hero.dead && S._a.has(S.hero.id);) {
    for (const x of SIM.heroAsks(S).asks) {
      if (seen.has(x.id)) continue; seen.add(x.id);
      T.asks++; if (S.agents.filter(o => o.name === h.name).length < 2) for (const t of [x.title, ...(x.why || []), ...x.opts.flatMap(o => [o[1], o[2]])]) if (t) spoken(t, `${seed} вопрос ${x.k}`);
      const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id);
      if (sc) {
        T.scenes++; T.keys.add(sc.key); const snap = SIM.serialize(S), names = new Set(sc.cast.map(c => c.name));
        const words = X => Math.max(0, ...(X.oaths || []).filter(o => o.by === h.id).map(o => o.id)), w0 = words(S); // the last word he has given: a loan taken to keep a vow ends one word and gives another the same day
        for (const [opt, , , gives] of x.opts) {
          const W = SIM.restore(snap); go(W, 'answer', { ask: x.id, opt }); SIM.step(W); const l = W.hero.last1; if (!l || l.k !== 'scene' || l.title !== x.title) continue;
          const w = `${seed} ${sc.key}/${opt}`, t = l.txt; T.answers++;
          if (gives) { const say = l => (l || []).some(z => /^вы дадите обещание|^вернуть потом/.test(z[0])), got = words(W) > w0; if (say(gives.now)) { T.vows++; assert.ok(got, `${w}: обещание названо, а слова нет`); } else if (got) assert.ok(say(gives.win) || say(gives.lose), `${w}: слово дано, а игроку об этом не сказали`); }
          samples.push(`${sc.key}/${opt}: ${t}`);
          assert.ok(t && !/undefined|NaN|null|[{}|]|  /.test(t), `${w}: «${t}»`);
          if (![...names].some(n => n.startsWith(h.name.slice(0, 4)))) assert.ok(!new RegExp(`(^|[^А-ЯЁа-яё])${h.name}(?![а-яё]| (?:Пришл|Младш|Старш|Тих|Горд|Упрям|Добр|Умел|Богат|Дальн|Друг)[а-я])`).test(t), `${w}: герой назван по имени: «${t}»`);
          const bad = t.match(new RegExp(`(?:^|[^А-ЯЁа-яё])[Вв]ы ${V3}`)); assert.ok(!bad || NOUN.test(bad[1]), `${w}: не согласовано: «${t}»`);
          assert.ok(!/[.!?] +вы /.test(t), `${w}: с маленькой буквы: «${t}»`);
        }
      }
      go(S, 'answer', { ask: x.id, opt: sc ? x.opts[(S.tick + x.id) % x.opts.length][0] : x.def });
    }
    const l0 = S.hero.last1; SIM.step(S); const l1 = S.hero.last1; if (l1 && l1 !== l0 && l1.k !== 'scene' && l1.txt && S.agents.filter(o => o.name === h.name).length < 2) spoken(l1.txt, `${seed} итог ${l1.k}`);
  }
}
if (process.argv.includes('--all')) console.log([...new Set(samples)].sort().join('\n'));
assert.ok(T.answers > N * 20, `мало ответов: ${T.answers}`);
console.log(`you: помечено глаголов ${marks}; сцен ${T.scenes} (${T.keys.size} видов), ответов ${T.answers}; вопросов всего ${T.asks}, обещаний ${T.vows}`); console.log('you-check: ok');
