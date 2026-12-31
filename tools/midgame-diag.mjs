// «День сурка», five lives of twenty years (docs/playtest/midgame-diag.md, раздел «Проверка»): node tools/midgame-diag.mjs [другой/sim.cjs] [--full]
// The same five islands and the same player as in the diagnosis: he answers by default, founds a shop, hires a helper. It is a
// measure, not a check: nothing here fails. Run it on two builds to see before and after. About a minute and a half on four cores.
import { createRequire } from 'node:module';
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { mapOrder } from './by-map.mjs';
const LINES = [[5000, 'resident'], [12919, 'owner'], [20838, 'chief'], [84190, 'heir'], [36757, 'heirshop']], args = process.argv.slice(2), sim = resolve(args.find(x => /\.cjs$/.test(x)) || fileURLToPath(new URL('../dist/sim.cjs', import.meta.url)));

function life(seed, role) {
  const M = createRequire(import.meta.url)(sim), S = M.newWorld(seed, {}), cards = [], seen = new Set(), stops = new Set(), home = a => S._g.get(a.group);
  while (S.tick < (role === 'owner' ? 1080 : role.startsWith('heir') ? 9000 : 6)) M.step(S);
  const kids = id => S.agents.filter(a => (a.mother === id || a.father === id) && a.age >= 16).sort((a, b) => b.age - a.age || a.id - b.id), left = a => a.life - a.age;
  const fit = a => a.age >= 18 && home(a) && home(a).home && !a.captive && !a.thrall && !a.bond && !a.car && !a.war, plain = S.agents.filter(a => fit(a) && home(a).leader !== a.id);
  const founder = L => L.find(a => { M.setHero(S, a.id); S.hero.decide = 1; return M.businessCanFound(S).some(x => x.cmd); });
  const h = role === 'owner' ? founder(plain.sort((a, b) => b.wealth - a.wealth || a.id - b.id)) : role === 'heirshop' ? founder(plain.filter(a => kids(a.id).length && left(a) >= 2 && left(a) <= 12).sort((a, b) => left(a) - left(b) || a.id - b.id))
    : role === 'heir' ? S.agents.filter(a => fit(a) && kids(a.id).length).sort((a, b) => left(a) - left(b) || a.id - b.id)[0] : S.agents.filter(a => a.group && a.age >= 18 && a.age < 34 && (role === 'chief' ? a.role === 'leader' : a.role !== 'leader' && a.spouse)).sort((a, b) => a.age - b.age || a.id - b.id)[0];
  M.setHero(S, h.id); let n = 0, start = S.tick, end = start + 7200, tried = false, passed = false;
  const cmd = (kind, a) => M.queueDayIntent(S, { id: `diag${++n}`, day: S.tick, revision: 1, kind, args: a }); cmd('decide', { on: true });
  while (S.tick < end) {
    const H0 = S.hero; if (!H0.dead && !S._a.has(H0.id)) M.step(S);
    if (S.hero.dead) { const k = kids(S.hero.id)[0]; if (!k) break; M.setHero(S, k.id, true); cmd('decide', { on: true }); if (role.startsWith('heir') && !passed) { passed = true; start = S.tick; end = start + 7200; } }
    const a = S._a.get(S.hero.id), g = home(a), H = S.hero; for (const t of H.halts || []) stops.add(t);
    for (const x of M.heroAsks(S).asks) {
      if (x.sent) continue; const sc = S.scenes && S.scenes.open.find(q => q.ask === x.id), id = `${H.id}:${x.id}`; if (!seen.has(id)) { seen.add(id); cards.push({ t: S.tick, key: sc ? sc.key : x.k, title: x.title }); }
      const o = x.opts.find(o => o[0] === (x.k === 'season' ? 'roof' : x.def)) || x.opts[0]; if (o) cmd('answer', { ask: x.id, opt: o[0], keep: x.k === 'season' });
    }
    if (H.decide && (S.tick % 30 === 12 || role === 'owner' && !tried)) {
      const v = M.heroBusiness(S), own = v.owned.filter(b => b.state !== 'building');
      if (!v.owned.length && g && g.home) { tried = true; const r = M.businessCanFound(S).filter(x => x.cmd).sort((p, q) => q.income - p.income)[0]; if (r) cmd(r.cmd.kind, r.cmd.args); }
      else if (own.length) { const b = own.find(b => !b.manager && b.hands.some(m => m.share)) || own.find(b => b.expand), c = b && (b.expand || (b.hands.find(m => m.share) || {}).share); if (c) cmd(c.kind, c.args); }
    }
    if (H.decide && S.tick % 90 === 48 && g && g.home) { const c = mapOrder(M, S); if (c) { if (g.leader !== a.id && a.wealth > 8) c.grain = 1; cmd('raise', c); } }
    M.step(S);
  }
  return { seed, role, start, cards: cards.filter(c => c.t >= start), halts: [...stops].filter(t => t >= start + 1080).length };
}
if (args[0] === '--job') { process.send(life(+args[1], args[2]), () => process.exit(0)); await new Promise(() => {}); }

const R = await new Promise(done => { const out = []; let next = 0, n = 0; const go = () => { if (next >= LINES.length) return; const i = next++, p = fork(fileURLToPath(import.meta.url), ['--job', ...LINES[i].map(String), sim]); p.on('message', m => { out[i] = m; }); p.on('exit', () => { if (++n === LINES.length) done(out); else go(); }); }; for (let k = 0; k < Math.min(LINES.length, availableParallelism()); k++) go(); });
// what a case is about, whoever comes with it
const theme = t => [['мёд', /бочонок мёда/], ['разведка', /сколько зерна и людей|сколько зерна у вас/], ['просит хлеба', /просит хлеба|пустым мешком/], ['хворь', /занемог/], ['стройка', /поручает вам стройку/], ['угроза', /с угрозой/], ['просить зерна', /просить зерна/]].reduce((s, [k, re]) => s || (re.test(t) ? k : ''), '') || (/спорят (о.*)$/.exec(t) || [])[1] || t.replace(/«[^»]*»/g, '«»').replace(/[А-ЯЁ][а-яё]+/g, '#');
const pc = (a, b) => `${a}/${b} = ${b ? (100 * a / b).toFixed(1) : 0} %`, keys = {}, craft = {}, titles = {}, spine = {}, bare = t => t.replace(/«[^»]*»/g, '«»').replace(/[А-ЯЁ][а-яё]+(?:-[а-яё]+)?/g, (m, i) => (i ? '#' : m.length > 2 && !/[а-яё]/.test(t[m.length + 1] || '') ? m : '#')), S0 = { t3: 0, r3: 0, t: 0, r: 0, c3: 0, cr3: 0, c: 0, cr: 0 };
for (const [i, o] of R.entries()) {
  if (!o) { console.log(`${LINES[i].join(' ')}: жизнь не доиграна`); continue; } const said = new Set(), about = new Set();
  for (const c of o.cards) {
    const late = c.t >= o.start + 1080, old = said.has(c.title); said.add(c.title); S0[late ? 't' : 't3']++; if (old) S0[late ? 'r' : 'r3']++;
    if (!late) (spine[bare(c.title)] ||= new Set()).add(i);
    if (late) { (keys[c.key] ||= [0, 0, 0, 0, 0])[i]++; (titles[c.title] ||= [0, 0, 0, 0, 0])[i]++; } if (/^craft\.|^heir\.craft/.test(c.key)) (craft[c.key] ||= [0, 0, 0, 0, 0])[i]++;
    if (c.key === 'case') { const k = theme(c.title), was = about.has(k); about.add(k); S0[late ? 'c' : 'c3']++; if (was) S0[late ? 'cr' : 'cr3']++; }
  }
  console.log(`${o.seed} ${o.role}: карточек ${o.cards.length}, остановок за 4–20 годы ${o.halts} (${(o.halts / 17).toFixed(1)} в год)`);
}
const top = (M, n) => Object.entries(M).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0), v.join(' ')]).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => `  ${String(x[1]).padStart(3)}  ${x[2].padEnd(16)} ${x[0]}`).join('\n'), full = args.includes('--full');
console.log(`дословные заголовки повторились: годы 1–3 ${pc(S0.r3, S0.t3)}; 4–20 ${pc(S0.r, S0.t)}\nтемы дел (case) повторились: годы 1–3 ${pc(S0.cr3, S0.c3)}; 4–20 ${pc(S0.cr, S0.c)}`);
const S3 = Object.values(spine), many = S3.filter(q => q.size >= 3); console.log(`первые три года, те же слова без имён: в трёх и более жизнях из пяти — ${many.length} карточек из ${S3.length} разных${full ? '\n' + Object.entries(spine).filter(([, q]) => q.size >= 3).map(([t, q]) => `  ${q.size}  ${t}`).join('\n') : ''}`);
console.log(`своё дело за 20 лет: ${Object.keys(craft).length} видов сцен, ${Object.values(craft).flat().reduce((a, b) => a + b, 0)} карточек\n${top(craft, 20)}\nкарточки, 4–20 годы\n${top(keys, full ? 80 : 14)}\nзаголовки, 4–20 годы\n${top(titles, full ? 40 : 10)}`);
