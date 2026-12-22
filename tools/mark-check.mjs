// Ш8 «Отголоски»: node tools/mark-check.mjs [миров] [лет жизни] [--report=путь.md]
// 1. Every echo of a tale is laid by hand in every shape its mark may have, for him and for her, for the one who lived it
//    and for his heir; every answer is given on a copy of the world, a throw both ways: it is carried out, its texts are
//    filled, it changes the world unlike the others, and the world's own dice stay where they were.
// 2. Lives with any answers: echoes come by themselves from the marks of tales, each mark once, not too often.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const BAD = /undefined|NaN|\{|\}|(^|[\s«(—])\?|null|\[object|\(а\)|  /;
const ok = (t, at) => assert.ok(t && !BAD.test(t), `${at}: незаполненный текст «${t}»`);
const hp = (s, n) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % n; };
let idn = 0;
const q = (S, kind, args) => { const id = 'm' + ++idn; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
const Y = 360;
// the shapes of a mark: who bears it and what is known of it
const free = m => !m.spouse && !m.vow && m.age >= 18 && m.age < 40;
const SHAPES = {
  wronged: [{ mine: 1 }, { mine: 0 }], spared: [{}], exiled: [{ far: 1 }],
  cradle: [{ v: 'sea', home: 'hero', fish: 1 }, { v: 'sea', home: 'hero', basket: 1 }, { v: 'sea', home: 'n', basket: 1 }, { v: 'girl', home: 'hero', mo: 'here' }, { v: 'girl', home: 'n', mo: 'here' }, { v: 'poor', home: 'hero', mo: 'far' }, { v: 'poor', home: 'hero', mo: 'dead' }],
  given: [{ how: 'given' }], sail: ['bought', 'stood', 'hidden', 'stayed', 'squared'].map(how => ({ how })), seer: ['true', 'cured', 'false'].map(how => ({ how })),
  pet: [{}], lovers: [{ how: 'hid', free: 1 }, { how: 'hid', wed: 1 }], digger: ['hid', 'howl', 'told'].map(how => ({ how })), skin: [{ how: 'in' }, { how: 'skin' }],
  fled: [{ old: 5 }, { old: 0 }, { old: 2, own: 1, help: 1 }, {}], jilted: [{ free: 1 }, { wed: 1 }], locked: [{}], grandkid: [{ own: 1 }, { own: 0 }], widow: [{ how: 'bad' }, { how: 'good' }],
  bowl: [{ how: 'fed' }, { how: 'lie' }], nobody: [{ how: 'true' }], bear: [{}], basket: [{ v: 'sea', home: 'hero', basket: 1 }, { v: 'poor', home: 'hero', basket: 0 }], shamed: [{}], spear: [{ kin: 'kid' }, { kin: 'par' }]
};
const KIND = { given: 'seaman', sail: 'seaman', skin: 'skinman', grandkid: 'feudwed', bowl: 'lamp', nobody: 'lamp', bear: 'spared-bear', basket: 'cradle', spear: 'beastdead' };
function world(i) {
  const sex = i % 2 ? 'f' : 'm', S = SIM.newWorld(47000 + i * 1511, {}); for (let d = 0; d < Y * [9, 14, 20, 12][i % 4]; d++) SIM.step(S);
  const L = S.agents.filter(a => a.group && S._g.get(a.group).home && a.sex === sex && a.age >= 22 && a.age < 42 && S._g.get(a.group).leader !== a.id && S._g.get(a.group).members.length >= 11).sort((a, b) => a.id - b.id); if (!L.length) return null;
  // the hero of a village by the sea, if there is one: two of the echoes begin on the beach
  const by = L.filter(a => { const C = SIM.restore(SIM.serialize(S)); SIM.setHero(C, a.id); q(C, 'decide', { on: true }); SIM.step(C); return !!SIM.taleCan(C, 'sea'); });
  SIM.setHero(S, (by[0] || L[0]).id); q(S, 'decide', { on: true }); SIM.step(S); S.noTales = true;
  return { S, sex };
}
function shapes(i) {
  const W = world(i); if (!W) return []; const { S, sex } = W, base = SIM.serialize(S), out = [];
  for (const key in SHAPES) SHAPES[key].forEach((sh, j) => {
    const C = SIM.restore(base), H = C._a.get(C.hero.id), at = `${key}/${JSON.stringify(sh)}/${sex}`; H.wealth = 20; H.energy = 0.9; C.hero.asks = []; C.scenes && (C.scenes.open = []);
    const own = C.agents.filter(m => m.group === H.group && m.id !== H.id && m.age >= 18 && m.id !== H.spouse && C._g.get(H.group).leader !== m.id && !SIM.kin(m, H) && m.name !== H.name).sort((a, b) => hp(`${key}${j}${a.id}`, 997) - hp(`${key}${j}${b.id}`, 997)), away = C.agents.filter(m => m.group && m.group !== H.group && C._g.get(m.group).home && m.age >= 18).sort((a, b) => a.id - b.id), dead = [...(C.legends || []), ...Object.values(C.shades || {})];
    if (own.length < 4) return;
    let w = own[0], x = {};
    if (sh.far) w = away[hp(at, away.length)]; w.wealth = Math.max(w.wealth, 12); C._g.get(H.group).treasury = Math.max(C._g.get(H.group).treasury, 40);
    if (key === 'cradle') { const mo = sh.mo === 'here' ? own.find(m => m !== w && m.sex === 'f') : sh.mo === 'far' ? away.find(m => m.sex === 'f') : sh.mo === 'dead' ? dead.find(m => m.sex === 'f' && m.name) : null; if (sh.mo && !mo) return; w.age = 15.4; x = { tid: 9001, kid: w.id, grown: C.tick - 60, name: w.name, f: w.sex === 'f' ? 1 : 0, who: mo ? mo.id : 0, dad: 0 }; }
    if (key === 'given') { const s = dead.find(m => m.name && m.id !== w.id && m.name !== w.name); if (!s) return; x = { s: s.id }; }
    if (key === 'lovers') { const o = own.find(m => m !== w && m.sex !== w.sex && !SIM.kin(m, w)); if (!o) return; for (const p of [w, o]) { const s = p.spouse && C._a.get(p.spouse); if (sh.free && s) s.spouse = null; if (sh.free) { p.spouse = null; p.vow = null; } } if (sh.wed && !w.spouse && !o.spouse) { const h = own.find(m => m !== w && m !== o && m.sex !== w.sex); if (!h) return; w.spouse = h.id; } if (w.spouse === o.id) return; x = { b: o.id, aff: 0 }; }
    // the second ten: pairs of two villages, small children, the kin of the dead
    const single = m => { const s = m.spouse && C._a.get(m.spouse); if (s) s.spouse = null; m.spouse = null; m.vow = null; }, couple = (p, o) => { single(p); single(o); p.spouse = o.id; o.spouse = p.id; };
    const baby = (mo, fa, yrs, o = {}) => { const k = { t: C.tick - Math.round(yrs * Y) - 40, mo: mo.id, fa: fa ? fa.id : null, lin: mo.lineage || mo.id, g: mo.group, sex: hp(at, 2) ? 'f' : 'm', x: mo.x, y: mo.y, ...o }; C.kids = (C.kids || []).filter(z => z.mo !== mo.id && z.fa !== mo.id).concat(k); return k; };
    const led = m => C._g.get(m.group).leader === m.id, opp = (L, m) => L.find(z => z !== m && z.sex !== m.sex && !SIM.kin(z, m) && z.name !== m.name && !led(z) && z.name !== H.name);
    if (key === 'fled') { w = away.find(m => !led(m) && m.age < 45 && m.name !== H.name && opp(away.filter(z => z.group === m.group), m)); if (!w) return; const o = opp(away.filter(z => z.group === w.group), w); couple(w, o); C.kids = (C.kids || []).filter(z => ![z.mo, z.fa].some(v => v === w.id || v === o.id)); if (sh.old !== undefined) baby(w, o, sh.old); w.father = w.mother = o.father = o.mother = null; if (sh.own) w[H.sex === 'f' ? 'mother' : 'father'] = H.id; if (j % 2 === 0) o.father = own[2].id; x = { b: o.id, help: sh.help || 0, own: sh.own || 0 }; }
    if (key === 'jilted' || key === 'locked') { w = own.find(m => m.age < 45); const o = w && opp(away, w); if (!o) return; single(w); single(o); if (sh.wed) { const h = opp(away.filter(z => z.group === o.group), o); if (!h) return; couple(o, h); } x = { b: o.id }; }
    if (key === 'grandkid') { w = own.find(m => m.age < 45); const o = w && opp(own, w); if (!o) return; couple(w, o); baby(w, o, 4); w.father = w.mother = o.father = o.mother = null; const R = own.filter(z => z !== w && z !== o); if (R.length < 2) return; o.mother = R[0].id; w[sh.own ? (H.sex === 'f' ? 'mother' : 'father') : 'father'] = sh.own ? H.id : R[1].id; x = { b: o.id, own: sh.own }; }
    if (key === 'widow') { const o = own.find(m => m !== w && m.id !== w.spouse); w.wealth = 15; o.wealth = 3; x = { cred: o.id }; }
    if (key === 'nobody') { const L = (C.kids || []).filter(k => k.g === H.group); while (L.length < 3) { const k = { t: 0, mo: own[L.length].id, fa: null, lin: own[0].id, g: H.group, sex: 'm', x: H.x, y: H.y }; C.kids.push(k); L.push(k); } L.slice(0, 3).forEach(k => { k.t = C.tick - Y * 7; }); }
    if (key === 'basket') { baby(H, null, 7, { tale: 9001, name: own[3].name, mo0: null, fa0: null }); baby(own[0], null, 7); x = { tid: 9001, who: 0, dad: 0, name: own[3].name }; }
    if (key === 'spear') { const d = dead.find(m => m.name && m.name !== H.name && !own.some(z => z.name === m.name)); if (!d) return; const s = own.filter(m => m.age < 60)[0]; for (const m of own) { if (m.mother === d.id) m.mother = null; if (m.father === d.id) m.father = null; } s.name === d.name || (s[d.sex === 'f' ? 'mother' : 'father'] = sh.kin === 'kid' ? d.id : null); if (sh.kin === 'par') d[s.sex === 'f' ? 'mother' : 'father'] = s.id; w = d; }
    const { mo, far, free: fr, wed, old, kin: kn, ...rest } = sh, M = { k: KIND[key] || key, t: C.tick - Y * ((key === 'basket' ? 7 : 3) + j), hid: H.id, from: 9001, who: w.id, g: H.group, ...rest, ...x };
    // half of them were lived by the hero's father or mother
    if ((i + j) % 2) { const p = dead.find(m => m.name && m.name !== w.name); if (p) { C.hero.line = [{ id: p.id, since: 0, dead: C.tick - 400 }]; M.hid = p.id; } }
    const rng = C.rng, sc = SIM.markStage(C, key, M); if (!sc) return out.push({ key, sex, at, miss: 1 });
    assert.equal(C.rng, rng, `${at}: вопрос не бросает кость мира`); assert.ok(C.tales.marks[0].used || C.tales.marks[0].y5, `${at}: отметка потрачена`);
    const a = SIM.heroAsks(C).asks.find(x => x.id === sc.ask); for (const t of [a.title, ...a.why, ...a.opts.flatMap(o => [o[1], o[2]])]) ok(t, at);
    const row = { key, sex, at, title: a.title, why: a.why, opts: a.opts, ans: [] }, here = SIM.serialize(C), sig = new Set();
    for (const o of a.opts) { const got = {}; let sides = 1;
      for (let n = 0; n < 30 && Object.keys(got).length < sides; n++) {
        const D = SIM.restore(here); D.drama ||= { n: {} }; D.drama.n[`${sc.key}:${sc.t}:${o[0]}`] = n; const id = q(D, 'answer', { ask: a.id, opt: o[0] }); SIM.step(D);
        const r = D.intentResults[id].result; assert.ok(r.ok, `${at}.${o[0]}: ${r.why}`); ok(r.said, `${at}.${o[0]}`);
        const e = SIM.heroScenes(D).done.find(s => s.id === sc.id), side = e.roll ? e.roll.win : 'x'; if (e.roll) sides = 2; if (got[side]) continue; got[side] = 1;
        const h = D._a.get(D.hero.id), P = D._a.get(sc.cast[Object.keys(sc.cast)[0]]); if (!h || !P) continue;
        sig.add(JSON.stringify([h.wealth.toFixed(2), (h.rep || 0).toFixed(3), h.energy.toFixed(3), (P.trust[h.id] || 0).toFixed(3), (P.rep || 0).toFixed(3), P.wealth.toFixed(2), P.group, D._g.get(h.group).treasury.toFixed(2), D._g.get(h.group).members.length]));
        row.ans.push({ opt: o[0], side, p: e.roll ? e.roll.p : null, said: r.said });
      } }
    assert.ok(sig.size >= Math.min(3, row.ans.length), `${at}: ответы разные по следствиям (${sig.size} из ${row.ans.length})`);
    out.push(row);
  });
  return out;
}
function live(i, YEARS) {
  const seed = 52000 + i * 877, S = SIM.newWorld(seed, {}); for (let d = 0; d < Y * [4, 9, 16][i % 3]; d++) SIM.step(S);
  const L = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 19 && a.age < 34 && S._g.get(a.group).leader !== a.id).sort((a, b) => a.id - b.id); if (!L.length) return null;
  SIM.setHero(S, L[hp('h' + seed, L.length)].id); q(S, 'decide', { on: true }); SIM.step(S);
  const t0 = S.tick, seen = new Set(), got = []; let lives = 1, n = 0;
  while (S.tick < t0 + YEARS * Y) {
    if (S.hero.dead || !S._a.get(S.hero.id)) { const k = S.agents.filter(m => (m.mother === S.hero.id || m.father === S.hero.id) && m.age >= 16).sort((x, y) => y.age - x.age || x.id - y.id)[0]; if (!k) break; lives++; SIM.setHero(S, k.id, 'heir'); q(S, 'decide', { on: true }); SIM.step(S); continue; }
    for (const x of SIM.heroAsks(S).asks) { const k = `${S.hero.id}:${x.id}`; if (seen.has(k)) continue; seen.add(k); if (x.k === 'scene') n++;
      const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id); if (sc && sc.key.startsWith('mark.')) { for (const t of [x.title, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) ok(t, `${seed} ${sc.key}`); const M = S.tales.marks.find(m => m.from === (S.scenes.open.find(s => s.id === sc.id) || {}).c.mark); got.push([sc.key.slice(5), S.tick, M ? M.from : 0, Math.round((S.tick - t0) / 36) / 10]); }
      q(S, 'answer', { ask: x.id, opt: x.opts[hp(seed + k, x.opts.length)][0] }); }
    SIM.step(S);
  }
  for (let j = 1; j < got.length; j++) assert.ok(got[j][1] - got[j - 1][1] >= 270, `${seed}: между отголосками есть время`);
  assert.equal(new Set(got.map(g => g[2] + g[0])).size, got.length, `${seed}: одна отметка — один вопрос`);
  return { seed, yrs: (S.tick - t0) / Y, lives, n, marks: S.tales ? S.tales.marks.length : 0, got: got.map(g => [g[0], g[3]]) };
}
if (process.send) process.on('message', ([k, i, y]) => { try { process.send({ r: k === 'shape' ? shapes(i) : live(i, y) }); } catch (e) { process.send({ err: `${k} ${i}: ${e.stack}` }); } });
else {
  const NUM = process.argv.slice(2).filter(x => /^\d+$/.test(x)), WORLDS = +(NUM[0] ?? 4), YEARS = +(NUM[1] ?? 14), LIVES = +(NUM[2] ?? 4), rep = process.argv.find(x => x.startsWith('--report=')), t = Date.now();
  const jobs = [...Array(LIVES).keys()].map(i => ['live', i, YEARS]).concat([...Array(WORLDS).keys()].map(i => ['shape', i])), R = [], kids = []; let next = 0;
  await new Promise(end => { for (let w = 0; w < Math.max(2, availableParallelism()); w++) {
    const p = fork(fileURLToPath(import.meta.url)); let cur; kids.push(p); const more = () => (next < jobs.length ? p.send(cur = jobs[next++]) : p.kill()); p.on('error', () => {});
    p.on('message', m => { if (m.err) { if (!process.exitCode) console.error(m.err); process.exitCode = 1; kids.forEach(k => k.kill()); return end(); } R.push({ job: cur, r: m.r }); if (R.length === jobs.length) end(); more(); }); more(); } });
  if (process.exitCode) process.exit(1);
  const V = R.filter(x => x.job[0] === 'shape').sort((a, b) => a.job[1] - b.job[1]).flatMap(x => x.r), L = R.filter(x => x.job[0] === 'live' && x.r).map(x => x.r), D = SIM.markDefs(), miss = [];
  for (const k in D) { const A = V.filter(v => v.key === k && !v.miss), opts = new Set(A.flatMap(v => v.ans.map(a => a.opt))), sexes = new Set(A.map(v => v.sex)), no = D[k].opts.filter(o => !opts.has(o)), heir = A.filter(v => v.why.some(w => w.startsWith('это было ещё при'))).length;
    console.log(`${k}: поставлен ${A.length} раз (${[...sexes].join(', ')}), ответов ${opts.size} из ${D[k].opts.length}${no.length ? ` (нет: ${no.join(', ')})` : ''}, у наследника ${heir}, не вышло поставить ${V.filter(v => v.key === k && v.miss).length}`); if (no.length || sexes.size < 2) miss.push(k); }
  if (rep) { const md = ['# Отголоски: все вопросы и ответы (СПОЙЛЕРЫ)', '']; for (const v of V) { if (v.miss) continue; md.push(`## ${v.at}`, `**${v.title}**`, ...v.why.map(w => `- ${w}`), ''); for (const [id, l, th] of v.opts) { md.push(`${id}) ${l} — _${th}_`); for (const a of v.ans.filter(a => a.opt === id)) md.push(`   - ${a.p === null ? '' : `(${a.side ? 'вышло' : 'не вышло'}, ${Math.round(a.p * 100)}%) `}${a.said}`); } md.push(''); } writeFileSync(rep.slice(9), md.join('\n')); }
  let yrs = 0, n = 0; for (const r of L) { yrs += r.yrs; n += r.got.length; console.log(`${r.seed}: ${r.yrs.toFixed(0)} лет, жизней ${r.lives}, вопросов ${r.n}, отметок ${r.marks} :: ${r.got.map(g => `${g[1]}г ${g[0]}`).join('; ') || '—'}`); }
  if (yrs) { const by = {}; L.forEach(r => r.got.forEach(g => { by[g[0]] = (by[g[0]] || 0) + 1; })); console.log(`Всего: ${yrs.toFixed(0)} лет, отголосков ${n} (${(n / yrs * 10).toFixed(1)} за десять лет), вопросов в год ${(L.reduce((x, r) => x + r.n, 0) / yrs).toFixed(1)}: ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(', ')}`); };
  console.log(`${Math.round((Date.now() - t) / 1000)} с`);
  if (WORLDS >= 4) assert.deepEqual(miss, [], 'каждый отголосок и каждый ответ опробованы, для него и для неё');
  if (LIVES >= 4 && YEARS >= 14) assert.ok(n > 0, 'отголоски приходят сами');
  console.log('mark-check: ок');
}
