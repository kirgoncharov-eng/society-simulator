// «Без вас — не вы» (58-will): node tools/will-check.mjs [островов=8] [лет=6]
// Герой не делает ничего важного без слова игрока. Проверяем:
// 1. Вопрос понятен: есть причины, у каждого ответа сказано, чем он кончится; карточка останавливает время.
// 2. Каждый ответ делает то, что обещает; осторожный ответ — тот, что выбирается сам, — ничего у героя не отнимает.
// 3. Сход против главы: сказанные шансы равны выпавшим; зерно куплено ровно за названное; уступка без мести.
// 4. В обычных жизнях герой не уходит, не дерётся, не заводит тайн, не пишет законов и не идёт в поход, если его не спросили.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const N = +(process.argv[2] || 8), Y = +(process.argv[3] || 6), T = {}, OPT = {}, count = (o, k) => { o[k] = (o[k] || 0) + 1; };
const clean = (s, w) => { assert.ok(s && !/undefined|NaN|null|\[object|[{}<>|]|  |«»/.test(s), `${w}: «${s}»`); assert.ok(!/(вы|Вы) (не )?(сам|сама|один|одна|остановил|пошёл)[ ,.]/.test(s), `${w}: род у «вы»: «${s}»`); return s; };
const card = (x, w) => { clean(x.title, w); assert.ok(x.why.length, `${w}: нет причин`); x.why.forEach(t => clean(t, w)); assert.ok(x.urgent, `${w}: не остановит время`); assert.ok(x.opts.length >= 2 && x.opts.some(o => o[0] === x.def), `${w}: нет осторожного ответа`); for (const o of x.opts) { clean(o[1], w); clean(o[2], w); assert.ok(o[2].length > 20, `${w}/${o[0]}: не сказано, чем кончится: «${o[2]}»`); } assert.equal(new Set(x.opts.map(o => o[0])).size, x.opts.length, `${w}: два ответа под одним именем`); };
const grown = (S, a) => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 45 && !a.bond && S._g.get(a.group).members.filter(id => S._a.get(id).age >= 16).length >= 7;
const WHO = { man: (S, a) => a.sex === 'm' && a.spouse && S._a.get(a.spouse)?.group === a.group && ![a.id, a.spouse].includes(S._g.get(a.group).leader), woman: (S, a) => a.sex === 'f' && a.spouse && S._a.get(a.spouse)?.group === a.group && ![a.id, a.spouse].includes(S._g.get(a.group).leader), single: (S, a) => !a.spouse && S._g.get(a.group).leader !== a.id, chief: (S, a) => S._g.get(a.group).leader === a.id, wife: (S, a) => a.spouse && a.spouse === S._g.get(a.group).leader };
const SCENES = [['leave'], ['spouse'], ['wood'], ['call', 'pay'], ['call', 'split'], ['call', 'hire'], ['brawl'], ['brawl', 'me'], ['affair'], ['crown'], ['march'], ['elope'], ['cast'], ['faith'], ['betrayed'], ['thief'], ['peace'], ['priest'], ['shop', 'tavern'], ['shop', 'inn'], ['shop', 'mill'], ['last'], ['rise'], ...['reform', 'code', 'land', 'assembly', 'dissolve', 'custom', 'debts'].map(s => ['law', s])];
const ONLY = { dissolve: 'chief', reform: 'chief', debts: 'chief', crown: 'chief', elope: 'single', thief: 'chief', priest: 'chief' };
const act = (snap, x, opt, n) => { const S = SIM.restore(snap); S.hero.chN = n; assert.ok(SIM.queueDayIntent(S, { id: `w${n}`, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt } })); SIM.step(S); return S; };

let heroes = 0;
for (let seed = 7000; heroes < N && seed < 7400; seed += 13) {
  const base = SIM.newWorld(seed, {}); for (let d = 0; d < 500; d++) SIM.step(base);
  const snap0 = SIM.serialize(base); let any = false;
  for (const [who, f] of Object.entries(WHO)) {
    const pick = base.agents.find(a => grown(base, a) && f(base, a)); if (!pick) continue; any = true;
    const H = SIM.restore(snap0); SIM.setHero(H, pick.id); SIM.queueDayIntent(H, { id: 'd', day: H.tick, revision: 1, kind: 'decide', args: { on: true } }); SIM.step(H); if (!H._a.has(pick.id)) continue; H._a.get(pick.id).wealth = Math.max(14, H._a.get(pick.id).wealth); H.hero.asks = [];
    const hsnap = SIM.serialize(H);
    for (const [what, sub] of SCENES) {
      if ((ONLY[sub] || ONLY[what] || who) !== who) continue;
      const S = SIM.restore(hsnap), g = S._g.get(S._a.get(pick.id).group); if (sub === 'dissolve') g.gov = 'assembly'; if (sub === 'code') g.code = null; if (sub === 'reform') g.members.map(id => S._a.get(id)).filter(m => m.id !== pick.id && m.id !== S._a.get(pick.id).spouse).slice(0, 2).forEach(m => { m.trust[pick.id] = -0.3; }); if (sub === 'land') g.land = 'common';
      const x = SIM.willStage(S, what, sub), w = `${seed}/${who}/${what}${sub ? '.' + sub : ''}`; if (!x) continue; count(T, sub ? `${what}.${sub}` : what); card(x, w);
      const snap = SIM.serialize(S), a0 = S._a.get(pick.id);
      for (const [opt] of x.opts) for (let r = 0; r < 3; r++) {
        const W = act(snap, x, opt, r * 5), a = W._a.get(pick.id), l = W.hero.last1; assert.ok(l && l.k === 'will', `${w}/${opt}: ответ не дал исхода`); clean(l.txt, `${w}/${opt}`); count(OPT, `${what}.${opt}`); if (!a) continue;
        assert.ok(!SIM.heroAsks(W).asks.some(y => y.id === x.id), `${w}/${opt}: вопрос остался`);
        const late = /^Поздно/.test(l.txt);
        // the careful answer takes nothing of his
        if (opt === x.def && ['leave', 'wood', 'affair', 'elope', 'law', 'brawl'].includes(what) || opt === 'keep' && what === 'call') { assert.equal(a.group, a0.group, `${w}/${opt}: ушёл из деревни`); assert.ok(!late || what === 'law', `${w}/${opt}: ${l.txt}`); }
        if (what === 'leave' && opt === 'walk') assert.notEqual(a.group, a0.group, `${w}: не ушёл`);
        if (what === 'spouse' && opt === 'go') assert.equal(a.group || 0, W._a.get(a0.spouse)?.group || 0, `${w}: ушли врозь`);
        if (what === 'brawl' && opt === 'walk') assert.ok(!a.rite || a.rite.until < S.tick + 6 || a0.rite, `${w}: ушёл и всё же слёг`);
        if (what === 'brawl' && /очнулись|А потом/.test(l.txt)) assert.ok(a.rite && a.rite.until >= S.tick + 6, `${w}/${opt}: сказано «сляжете на неделю», а он на ногах`);
        if (what === 'affair' && opt !== 'go') assert.ok(!(W.ev || W.events || []).some(e => e.secret === 'affair' && e.t >= S.tick && (e.guilty || []).includes(a.id)), `${w}/${opt}: тайна сама собой`);
        if (what === 'march' && opt !== 'go') { assert.ok(!a.war, `${w}/${opt}: всё же в походе`); const q = W.wars.find(z => z.id === x.w1); assert.ok(!q || !q.fighters.includes(a.id), `${w}/${opt}: всё же в строю`); }
        if (what === 'crown') assert.equal(W._g.get(x.g1).leader === a.id, opt === 'yes' || late, `${w}/${opt}: место`);
        if (what === 'cast' && opt === 'walk') assert.ok(!(a.exiled || {})[x.g1], `${w}: ушёл сам, а изгнан`);
        if (what === 'faith' && !late) assert.equal(a.faith === x.fid, opt === 'go', `${w}/${opt}: вера`);
        if (what === 'betrayed' && !late) { assert.equal(!!a.spouse, opt !== 'walk', `${w}/${opt}: брак`); if (opt === 'hit') assert.equal((a.bonds[x.lover] || [])[0], 'enemy', `${w}: побил, а не враг`); }
        if (what === 'thief' && !late) assert.equal(!!(W._a.get(x.who)?.exiled || {})[x.g1], opt === 'stand', `${w}/${opt}: ворота`);
        if (what === 'peace') assert.equal((a.bonds[x.who] || [])[0] === 'enemy', opt === 'keep', `${w}/${opt}: мир`);
        if (what === 'priest' && opt !== 'stand') assert.equal(W._g.get(x.g1).leader === a.id, opt === 'pay', `${w}/${opt}: место`);
        if (what === 'last' && !late) { const q = W._g.get(x.g1); assert.ok(!q || q.dead, `${w}/${opt}: деревня не опустела`); if (opt !== 'walk') assert.equal(a.group, opt === 'go' ? x.g2 : x.g3, `${w}/${opt}: не там`); else assert.ok(a.group !== x.g2, `${w}: ушёл со всеми`); }
        if (what === 'rise' && !late) { const q = W._g.get(x.g1); if (['feed'].includes(opt)) { assert.equal(q.leader, x.L, `${w}: накормил, а место потеряно`); assert.ok(Math.abs(a0.wealth - a.wealth - x.cost) < 2.5, `${w}: взято не то: ${a0.wealth} → ${a.wealth}, сказано ${x.cost}`); } if (['cede', 'hush', 'join'].includes(opt)) assert.equal(q.leader, x.who, `${w}/${opt}: место не перешло`); if (opt === 'cede') { const b = (W._a.get(x.L).bonds || {})[x.who]; assert.ok(!b || b[0] !== 'enemy', `${w}: уступка кончилась враждой`); } }
      }
      if (what === 'rise') { let n = 0; const R = 60; for (let r = 0; r < R; r++) { const W = act(snap, x, 'stand', r * 9); if (W._g.get(x.g1).leader === x.L) n++; } count(OPT, 'rise.шансы'); assert.ok(Math.abs(n / R - x.p) < 0.24, `${w}: сказано ${x.p.toFixed(2)}, выпало ${(n / R).toFixed(2)}`); T.riseDiff = (T.riseDiff || 0) + n / R - x.p; }
    }
  }
  if (any) heroes++;
}
for (const [what, sub] of SCENES) assert.ok(T[sub ? `${what}.${sub}` : what], `сцена не проверена: ${what} ${sub || ''}`);
if (OPT['rise.шансы'] >= 8) assert.ok(Math.abs(T.riseDiff / OPT['rise.шансы']) < 0.06, `шансы схода в среднем не те: ${(T.riseDiff / OPT['rise.шансы']).toFixed(3)}`);

// ordinary lives, every question answered by its careful answer: nothing of weight is done by him unasked
const OWN = /^(Уходит из|Уводит|Бежит с|Убивает|Пишет закон|Записывает|Распускает|Созывает|Делит|Прощает|Устроил|Снимает)/, BAD = { quit: 1, brawl: 1, elope: 1 }; let lives = 0, asked = 0, days = 0;
for (let i = 0; i < N; i++) for (const lead of [false, true]) {
  const S = SIM.newWorld(6400 + 31 * i, {}), L = S.agents.filter(a => a.age >= 18 && a.age < 35 && a.group && (S._g.get(a.group).leader === a.id) === lead).sort((p, q) => p.id - q.id), h = L[(i * 5) % Math.max(1, L.length)]; if (!h) continue;
  lives++; SIM.setHero(S, h.id); let n = 0, last = -9; const seen = new Set(), old = new Set(h.bio.map(b => b.slice(0, 3).join())), q = (kind, args) => SIM.queueDayIntent(S, { id: 'l' + ++n, day: S.tick, revision: 1, kind, args }); q('decide', { on: true }); let ev = S.evId || 0;
  while (S.tick < Y * 360 && !S.hero.dead && S._a.has(h.id)) {
    const war = h.war; for (const x of SIM.heroAsks(S).asks) { if (seen.has(x.id)) continue; seen.add(x.id); if (x.k === 'will') { asked++; card(x, `${S.seed}/${x.what}`); } last = S.tick; q('answer', { ask: x.id, opt: x.def }); } SIM.step(S); days++;
    for (const b of h.bio) { const k = b.slice(0, 3).join(); if (old.has(k)) continue; old.add(k); if (S.tick - last > 2 && (BAD[b[1]] || OWN.test(b[2]))) assert.fail(`${S.seed}/${h.name}, день ${b[0]}: сделал сам, без вопроса: «${b[2]}»`); }
    if (h.war && !war && S._g.get(h.group || 0)?.leader !== h.id) assert.ok(S.tick - last <= 2 || SIM.heroAsks(S).asks.some(x => x.what === 'march') || h.patron, `${S.seed}/${h.name}, день ${S.tick}: ушёл на войну без вопроса`);
    for (let e = ev + 1; e <= (S.evId || 0); e++) { const E = SIM.eventById(S, e); if (E && E.secret && (E.guilty || []).includes(h.id)) assert.ok(S.tick - last <= 2, `${S.seed}/${h.name}: тайна без вопроса: «${E.text}»`); } ev = S.evId || 0;
  }
}
console.log(`will: ${heroes} островов; ${Object.keys(T).filter(k => k !== 'riseDiff').length} видов вопросов, ${Object.values(OPT).reduce((s, v) => s + v, 0)} ответов; шансы схода: в среднем мимо на ${(T.riseDiff / OPT['rise.шансы']).toFixed(3)}; ${lives} жизней, ${(days / 360).toFixed(0)} лет, таких вопросов ${asked} (один на ${(days / 360 / Math.max(1, asked)).toFixed(1)} года)`);
console.log('will-check: ok');
