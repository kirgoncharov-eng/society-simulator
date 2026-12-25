// Свои названы своими: вопросы кампании о жене, муже, родителях и детях героя (в npm test, полминуты).
// Found by hand play: the chief of the village was the hero's own wife, and the card said «Староста Ромир просит ваши
// брёвна… Ромир вам по душе». Heroes married to a chief come first; every question and scene of their first years is read:
// one of his own house is never told of as a neighbour, and the wife who rules is called his wife.
// node tools/home-words-check.mjs [островов] [лет]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../dist/sim.cjs');
const ISL = +process.argv[2] || 12, YEARS = +process.argv[3] || 3, T = { lives: 0, wed: 0, asks: 0, home: 0, chief: 0 };
for (let i = 0; i < ISL; i++) {
  const seed = 5000 + 7919 * i, S = M.newWorld(seed, {}), chief = a => (S._a.get(a.spouse) || {}).role === 'leader';
  const h = S.agents.filter(a => a.age >= 18 && a.age < 45 && a.spouse && a.group && a.role !== 'leader').sort((a, b) => chief(b) - chief(a) || a.id - b.id)[0]; if (!h) continue;
  T.lives++; if (chief(h)) T.wed++; M.setHero(S, h.id); let n = 0; const seen = new Set(), q = (kind, args) => M.queueDayIntent(S, { id: 'w' + ++n, day: S.tick, revision: 1, kind, args }); q('decide', { on: true });
  while (S.tick < YEARS * 360 && S._a.has(h.id) && !S.hero.dead) {
    const a = S._a.get(h.id);
    for (const x of M.heroAsks(S).asks) {
      if (seen.has(x.id)) continue; seen.add(x.id); T.asks++;
      const text = [x.title, x.about || '', ...(x.why || []), ...x.opts.flatMap(o => [o[1], o[2]])].join(' | ');
      // she sends, asks or is cross with him herself: it is said who she is, also where only her post was named
      const head = S._a.get(a.spouse), rules = head && head.group === a.group && S._g.get(a.group).leader === head.id;
      if (rules && x.k !== 'scene' && (x.who === head.id || /[Сс]тароста (велит|посылает|поручает|просит|недовол)/.test(text))) { T.chief++; assert.match(text, /[Вв]аш(а жена|ей жены| муж|его мужа)/, `${seed}, день ${S.tick}: не сказано, что это жена или муж: ${text}`); }
      for (const o of [a.spouse, a.mother, a.father].map(id => id && S._a.get(id)).filter(Boolean)) {
        if (!text.includes(o.name)) continue; T.home++;
        for (const w of [`${o.name} вам по душе`, `${o.name} вам не по душе`, `${o.name} станет вам другом`, `вы почти не знаете ${o.name}`, `Староста ${o.name}`, `Вождь ${o.name}`, `пусть ${o.name} войдёт`]) assert.ok(!text.includes(w), `${seed}, день ${S.tick}: свой человек назван чужим: «${w}» — ${x.title}`);
      }
      q('answer', { ask: x.id, opt: x.k === 'season' ? 'roof' : x.def });
    }
    M.step(S);
  }
}
assert.ok(T.wed >= 2 && T.home >= 10 && T.chief >= 2, `мало случаев: ${JSON.stringify(T)}`);
console.log(`home-words: жизней ${T.lives}, из них в браке с главой ${T.wed}; вопросов ${T.asks}, о своих ${T.home}, от жены или мужа во главе ${T.chief}`); console.log('home-words-check: ok');
