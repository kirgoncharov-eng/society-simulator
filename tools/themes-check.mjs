// «Не день сурка» (58-season-turns, 58-season-cases, 58-will, 58-oaths-due): node tools/themes-check.mjs [жизней=4] [лет=8]
// 1. every continuation of an old case (a quarrel that came back, the answer from the neighbours, the one who was fed) is staged
//    and answered in every way: the texts are filled, every answer is carried out, no grain is made or lost;
// 2. in lives of some years the same theme does not come again before its rest, a story is not told twice, and of the cases
//    after the third year most are new ones;
// 3. a house that has called him in vain is silent for two years, calls again only with news, and three times at the most;
// 4. the reminder of a word says what was promised and to whom, and not the same words each time;
// 5. all of it is kept through a save, and passes to the heir.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
const M = createRequire(import.meta.url)('../dist/sim.cjs'), nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), LIVES = nums[0] ?? 4, YEARS = nums[1] ?? 8;
const BAD = /undefined|NaN|null|\[object|\$\{|[{}]|  |\.\.|,,| ,| \.|\?\|/, clean = (t, w) => assert.ok(t && !BAD.test(t), `${w}: «${t}»`), copy = S => M.restore(M.serialize(S));

/* 2–4: one life, answered by a hash of the question */
function life(i) {
  const seed = 5000 + i * 7919, S = M.newWorld(seed, {}); while (S.tick < 720) M.step(S);
  const a = S.agents.filter(m => m.group && S._g.get(m.group).home && m.age >= 18 && m.age < 27 && !m.captive && !m.thrall && (i % 3 === 2) === (S._g.get(m.group).leader === m.id)).sort((p, q) => p.age - q.age || p.id - q.id)[0] || S.agents.find(m => m.group && m.age >= 18 && m.age < 30);
  M.setHero(S, a.id); let n = 0; const go = (kind, args) => M.queueDayIntent(S, { id: `t${++n}`, day: S.tick, revision: 1, kind, args }), t0 = S.tick, R = { seed, cases: 0, late: 0, again: 0, turns: 0, calls: 0, oath: 0, bad: [] }, seen = new Set(), last = {}, call = {}, said = new Set(), oaths = new Map(), known = new Set(); go('decide', { on: true });
  while (S.tick < t0 + YEARS * 360 && !S.hero.dead && S._a.has(a.id)) {
    for (const x of M.heroAsks(S).asks) {
      if (seen.has(x.id)) continue; seen.add(x.id); const raw = (S.hero.asks || []).find(q => q.id === x.id) || x, w = `${seed} д${S.tick} ${x.k} «${x.title}»`;
      if (x.k === 'case') {
        const late = S.tick - t0 >= 1080; clean(x.title, w); R.cases++; if (late) R.late++;
        if (raw.arc) { R.turns++; const id = `${raw.c}:${raw.arc.t}:${raw.arc.k}`; if (known.has(id)) R.bad.push(`${w}: то же продолжение второй раз`); known.add(id); }
        const k = raw.c === 'dispute' ? `dispute:${raw.quarrel}` : raw.c === 'errand' ? `errand:${raw.msg}` : raw.c, rest = { dispute: 3600, errand: 3600, hungry: 3600, foreman: 3600, sickKin: 2520 }[raw.c]; if (rest && raw.c !== undefined) { if (last[k] !== undefined && S.tick - last[k] < rest) R.bad.push(`${w}: тема «${k}» снова через ${S.tick - last[k]} дней`); last[k] = S.tick; }
        const bare = x.title.replace(/«[^»]*»/g, '«»').replace(/[А-ЯЁ][а-яё]+/g, '#'); if (late && said.has(bare)) R.again++; said.add(bare);
      }
      if (x.k === 'will' && raw.what === 'call') { R.calls++; clean(x.title, w); const c = call[raw.g2] || (call[raw.g2] = []); if (!/работ|хлеба/.test(x.title)) { if (c.length && S.tick - c.at(-1)[0] < 720) R.bad.push(`${w}: тот же дом зовёт через ${S.tick - c.at(-1)[0]} дней`); if (c.some(q => q[1] === x.title)) R.bad.push(`${w}: зовут теми же словами`); c.push([S.tick, x.title]); if (c.length > 3) R.bad.push(`${w}: зовут ${c.length}-й раз`); } }
      if (x.k === 'oath') { R.oath++; clean(x.title, w); if (/Подходит срок вашего слова/.test(x.title)) R.bad.push(`${w}: ни кому, ни что`); const o = S.oaths.find(q => q.id === raw.oath), to = S._a.get(o.to), g = o.what.g && S._g.get(o.what.g); if (o.k === 'grain' && !(x.title.includes(to.name.slice(0, 3)) && /мер/.test(x.title))) R.bad.push(`${w}: не сказано, сколько и кому`); if (o.k === 'vow' && o.what.do === 'grain' && g && !x.title.includes(`«${g.name}»`) && !(g.members.includes(S.hero.id) && /амбар/.test(x.title))) R.bad.push(`${w}: не сказано, в чей амбар`); oaths.set(x.title, (oaths.get(x.title) || 0) + 1); }
      let h = 2166136261; for (const ch of `${seed}|${x.id}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); const L = x.k === 'will' ? [x.opts.at(-1)] : x.opts; go('answer', { ask: x.id, opt: L[(h >>> 0) % L.length][0], keep: x.k === 'season' });
    }
    M.step(S);
  }
  R.oathSame = Math.max(0, ...oaths.values()); const H = S.hero; R.saved = JSON.stringify([copy(S).hero.themes, copy(S).hero.arcs, copy(S).hero.calls]) === JSON.stringify([H.themes, H.arcs, H.calls]); return R;
}
if (process.argv[2] === '--job') { process.send(life(+process.argv[5]), () => process.exit(0)); await new Promise(() => {}); }

/* 1: every continuation, every answer */
const TOPICS = ['mezha', 'crop', 'grain', 'watch', 'dog', 'axe', 'tree', 'smoke', 'net', 'cock', 'path', 'apple', 'feast'], VAR = [];
TOPICS.forEach((id, i) => VAR.push(['row', { id, out: ['a', 'b', 'none', 'peace'][i % 4] }])); VAR.push(['row', { id: 'dog', out: 'peace' }], ['row', { id: 'net', out: 'none' }], ['rowEnd', { id: 'watch' }], ['rowEnd', { id: 'path' }]);
for (const m of ['gift:ok', 'gift:bad', 'look:ok', 'look:bad', 'threat:word', 'threat:soft', 'beg:ok', 'beg:no']) VAR.push(['errand', { msg: m.split(':')[0], out: m.split(':')[1], v: 3 }]);
for (const out of ['gave', 'no']) for (const rich of [0, 1]) VAR.push(['hungry', { out, rich }]); for (const out of ['sat', 'left']) VAR.push(['sick', { out }]); for (const out of ['good', 'hard', 'no']) VAR.push(['foreman', { out }]);
const met = {}, grain = S => S.agents.reduce((t, a) => t + a.wealth, 0) + S.groups.reduce((t, g) => t + g.treasury, 0); let answers = 0, turn = 0;
for (const seed of [5000, 20838]) {
  const W = M.newWorld(seed, {}); while (W.tick < 900) M.step(W); const str = M.serialize(W);
  for (const [k, d] of VAR) {
    const S = M.restore(str), sex = turn++ % 2 ? 'm' : 'f', h = S.agents.find(a => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 40 && S._g.get(a.group).leader !== a.id && S._g.get(a.group).members.length >= 8 && a.sex === sex); if (!h) continue;
    M.setHero(S, h.id); S.hero.decide = 1; h.wealth = 6; const g = S._g.get(h.group), ad = g.members.map(i => S._a.get(i)).filter(m => m.age >= 18 && m !== h && m.id !== g.leader && m.id !== h.spouse), p = ad[0], q = ad.find(m => m !== p && m.id !== p.spouse && m.mother !== p.id && m.father !== p.id && p.mother !== m.id && p.father !== m.id), o = S.groups.find(x => x !== g && x.home && !x.dead && S._a.get(x.leader)), D = { ...d };
    if (k === 'row' || k === 'rowEnd') { D.p = p.id; D.q = q.id; if (k === 'rowEnd') (p.bonds ||= {})[q.id] = ['rival', S.tick, 'спор', 0.5]; }
    if (k === 'errand') { D.g2 = o.id; if (d.msg === 'beg') { g.grain = g.treasury = g.members.length * (d.out === 'ok' ? 3 : 5) + (d.out === 'ok' ? 10 : 0); if (d.out === 'no') o.treasury = o.members.length; } }
    if (k === 'hungry') { D.p = p.id; p.wealth = d.rich ? 4 : 0.2; q.wealth = 0.1; } if (k === 'sick') { const m = S._a.get(h.spouse) || p; D.p = m.id; m.energy = 0.3; } if (k === 'foreman') g.site = { kind: 'barn', prog: 1, need: 10, x: g.home.x, y: g.home.y };
    const x = M.turnStage(S, k, D), w = `${seed} ${k} ${JSON.stringify(d)}`; if (!x) continue; met[`${k}${d.msg || ''}${d.id || ''}${d.out || ''}${d.rich ?? ''}`] = 1; const at = M.serialize(S), was = grain(S);
    for (const op of x.opts) { const Q = M.restore(at), r = M.answerNow(Q, x.id, op[0]); assert.ok(r.ok, `${w}:${op[0]}: ${r.why || r.said}`); for (const t of [x.title, ...x.why, op[1], op[2], Q.hero.last1.txt]) clean(t, `${w}:${op[0]}`); assert.ok(Math.abs(grain(Q) - was) < 1e-6, `${w}:${op[0]}: зерно не сошлось: ${grain(Q) - was}`); answers++; }
  }
}
const lost = VAR.filter(([k, d]) => !met[`${k}${d.msg || ''}${d.id || ''}${d.out || ''}${d.rich ?? ''}`]).map(([k, d]) => `${k} ${JSON.stringify(d)}`); assert.deepEqual(lost, [], 'продолжения, которых не поставить');

const L = await new Promise(done => { const out = []; let next = 0, n = 0; const go = () => { if (next >= LIVES) return; const i = next++, p = fork(fileURLToPath(import.meta.url), ['--job', String(LIVES), String(YEARS), String(i)]); p.on('message', m => { out[i] = m; }); p.on('exit', c => { assert.equal(c, 0, `жизнь ${i} не доиграна`); if (++n === LIVES) done(out); else go(); }); }; for (let k = 0; k < Math.min(LIVES, availableParallelism()); k++) go(); });
assert.deepEqual(L.flatMap(r => r.bad), []); for (const r of L) assert.ok(r.saved, `${r.seed}: память тем не пережила сохранение`);
const sum = k => L.reduce((s, r) => s + r[k], 0), share = sum('again') / Math.max(1, sum('late')); assert.ok(sum('late') < 12 || share <= 0.35, `после третьего года повторов тем ${Math.round(share * 100)} %`); assert.ok(YEARS < 6 || sum('turns') > 0, 'ни одно дело не получило продолжения');
console.log(`themes: продолжений ${VAR.length}, ответов ${answers}, зерно сошлось; жизней ${LIVES} по ${YEARS} лет: дел ${sum('cases')} (продолжений ${sum('turns')}), после третьего года повторов тем ${Math.round(share * 100)} %; зовов ${sum('calls')}, напоминаний о слове ${sum('oath')} (одними словами не больше ${Math.max(...L.map(r => r.oathSame))})`);
