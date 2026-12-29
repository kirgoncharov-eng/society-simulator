// The short real campaign opening that used to skip a question (a wedding, m87) inside a fast batch. Since m88 the first
// question on this seed is another (a neighbour's errand); the clock must stop at its dawn all the same.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import SIM from '../dist/sim.cjs';

const source = readFileSync(new URL('../src/ui/01-world-runner.js', import.meta.url), 'utf8');
const playback = runInNewContext(source.split('\nfunction backgroundWorlds(')[0] + '\nstepPlayback', { SIM, performance });
const S = SIM.newWorld(5000, {});
const a = S.agents.find(p => p.name === 'Нумэха');
assert.ok(a);
SIM.setHero(S, a.id);
assert.ok(SIM.queueDayIntent(S, { id: 'start', day: 0, revision: 1, kind: 'decide', args: { on: true } }));
for (let d = 0; d < 30; d++) SIM.step(S);

const baseline = SIM.restore(SIM.serialize(S));
for (let d = 0; d < 30; d++) SIM.step(baseline);
assert.equal(SIM.heroAsks(baseline).last?.late, 1, 'fixture must really time out inside a single batch');

const result = playback(S, 30, null, null);
const ask = SIM.heroAsks(result.world).asks.find(x => x.id === result.ask);
assert.ok(ask, 'the batch stopped on no question');
assert.ok(result.world.tick < 60, 'the batch ran past the question');
assert.equal(ask.t, result.world.tick);
if (ask.k === 'wed') assert.equal(result.world._a.get(a.id).spouse, null);
const stopAt = result.world.tick, other = (ask.opts.find(o => o[0] !== ask.def) || ask.opts[0])[0];

// A postponed question need not stop the next day, but a queued answer must be applied before resuming.
const postponed = playback(SIM.restore(SIM.serialize(S)), 1, null, null);
assert.equal(postponed.world.tick, stopAt + 1);
assert.notEqual(postponed.ask, ask.id); // another question of its own may stop that day
assert.ok(SIM.queueDayIntent(S, { id: 'refuse', day: S.tick, revision: 1, kind: 'answer', args: { ask: ask.id, opt: other } }));
const prepared = SIM.prepareDay(S);
const done = playback(S, 1, null, SIM.commitPreparedDay(S, prepared.end)).world;
assert.equal(SIM.heroAsks(done).last?.opt, other);
assert.equal(SIM.heroAsks(done).last?.late, 0);
if (ask.k === 'wed') assert.equal(done._a.get(a.id).spouse, null);
console.log(`campaign-clock: the first question (${ask.k}) stops at dawn ${stopAt}; an explicit answer is applied`);

// First Roof, m89. Branch the same dawn and use only the normal day queue.
// The island and its people: a homeless villager on day 210, a neighbour with a house and room in it. When the model moves
// and they are not there any more, take others (CLOCK="seed,who,host,house" and CLOCK2="seed,who" try them without editing).
const [ISLE, HERO, HOST, HOUSE] = (process.env.CLOCK || '38928,47,49,54:138').split(',').map((v, i) => (i < 3 ? +v : v));
const dawnOf = seed => { const w = SIM.newWorld(seed); while (w.tick < 210) SIM.step(w); return w; };
let dawn = dawnOf(ISLE), ME = HERO;
const copy = w => SIM.restore(SIM.serialize(w));
const send = (w, kind, args) => assert.ok(SIM.queueDayIntent(w, {
  id: kind + w.tick, day: w.tick, revision: 1, kind, args
}));
const first = w => SIM.heroAsks(w).asks[0];
function playTo(w, day, stop) {
  while (w.tick < day) {
    const x = first(w);
    if (x && x.c === stop && stop) break;
    if (x) send(w, 'answer', { ask: x.id, opt: x.k === 'wed' ? 'no' : x.def }); // a bride moves out: this is about the lodging
    SIM.step(w);
  }
}
function opening(opt, pair = true) {
  const w = copy(dawn), lodge = opt === 'hostWork';
  SIM.setHero(w, ME);
  send(w, 'decide', { on: true });
  if (lodge) send(w, 'ryad', { kind: 'lodge', from: ME, to: HOST, house: HOUSE, rent: 1.5, years: 1 });
  SIM.step(w); SIM.step(w);
  const x = first(w);
  assert.equal(x.k, 'season');
  assert.equal(x.opts.some(([k]) => k === 'hostWork'), lodge);
  if (pair) assert.equal(x.opts.some(([k]) => k === 'pairRoof'), !lodge);
  send(w, 'answer', { ask: x.id, opt, keep: true });
  SIM.step(w);
  return w;
}
const visit = opening('hostWork');
playTo(visit, 260, 'winterStay');
assert.equal(first(visit)?.c, 'winterStay');
assert.equal(visit.hero.task.helpDays, 30);
const lease = w => w.deals.find(d => d.from === ME && d.kind === 'lodge');
for (const opt of ['a', 'b']) {
  const w = copy(visit);
  send(w, 'answer', { ask: first(w).id, opt });
  SIM.step(w);
  playTo(w, 360);
  const d = lease(w), hero = w._a.get(ME);
  assert.equal(d.paid, 1.5);
  assert.equal(d.until, opt === 'a' ? 690 : 330);
  assert.equal(w.rights.find(r => r.id === d.rights[0]).years, opt === 'a' ? 2 : 1);
  if (opt === 'a') assert.equal(hero.house, d.house);
  else assert.ok(!hero.house && hero.shelter);
}
const stale = copy(visit);
stale._a.get(HOST).trust[ME] = 0;
send(stale, 'answer', { ask: first(stale).id, opt: 'a' });
SIM.step(stale);
assert.equal(lease(stale).until, 330);

const solo = opening('roof'), paid = opening('pairRoof');
playTo(paid, 215);
assert.ok(paid.hero.task.bought > 0 && paid.hero.task.bought < 2);
const pair = copy(paid), cutter = pair.hero.task.cutter;
const close = (n, target) => assert.ok(Math.abs(n - target) < 1e-8, n + ' != ' + target);
let together, alone, met;
for (let day = 216; day <= 245; day++) {
  playTo(pair, day); playTo(solo, day);
  if (pair.hero.logs >= SIM.heroSeason(pair).now.need) together ??= day;
  if (solo.hero.logs >= SIM.heroSeason(solo).now.need) alone ??= day;
  if (!met && pair.hero.task.bought === 2 && !together && !alone) { // the cutter has brought all he was paid for
    met = day;
    close(pair.hero.logs - solo.hero.logs, 2);
    close(solo._a.get(ME).wealth - pair._a.get(ME).wealth, 2);
    close(pair._a.get(cutter).wealth - solo._a.get(cutter).wealth, 2);
  }
}
assert.ok(met, 'the cutter never brought the two trunks'); assert.ok(together < alone);
// The timber is ready, the house waits for its turn: another season of felling would go for nothing. So the habit does not
// answer for him: he is asked anew, told why, and felling is not on the list; the deal with the cutter is over.
while (pair.tick < 300 && first(pair)?.k !== 'season') playTo(pair, pair.tick + 1);
const anew = first(pair);
assert.equal(anew?.k, 'season', 'a new season was chosen for him without a question');
assert.ok(anew.why.some(w => w.includes('брёвен на избу хватает')), 'he is not told why the work is over');
assert.ok(!anew.opts.some(([k]) => k === 'roof' || k === 'pairRoof'), 'felling is offered though the timber is ready');
playTo(pair, pair.tick + 1);
assert.equal(pair.hero.task.k, anew.def);
assert.equal(pair.hero.task.cutter, undefined);
playTo(pair, 450);
assert.ok(pair._a.get(ME).house && !pair._a.get(ME).lodger, 'the timber was ready, but the house was never raised');
console.log('Первая крыша, зимовка и отказ проверены. Лес собран вдвоём и одному, дни', together, alone);

// Change today's plan without losing the yard queue or rerolling the hunt.
const turn = opening('roof');
playTo(turn, 222); // some of the timber is felled, not all: he may leave the felling and come back to it
const snapshot = SIM.serialize(turn);
assert.ok(SIM.heroWork(turn).opts.some(p => p.opt === 'hunt'));
assert.equal(SIM.serialize(turn), snapshot, 'viewing the menu must not change the world');
const change = (w, opt) => send(w, 'work', { by: ME, since: w.hero.task.t, opt });
change(turn, 'hunt');
assert.equal(turn._a.get(ME).job, 'wood');
const saved = copy(turn), cancelled = copy(turn);
SIM.cancelDayIntent(cancelled, { id: 'work222', day: 222, revision: 2 });
for (const w of [turn, saved, cancelled]) SIM.step(w);
assert.equal(cancelled._a.get(ME).job, 'wood');
assert.equal(turn._a.get(ME).job, 'gather');
assert.equal(turn.hero.habit, undefined);
assert.equal(turn.hero.logs, cancelled.hero.logs);
const timber = turn.hero.logs;
assert.ok(timber >= 2 && timber < SIM.heroSeason(cancelled).now.need, `timber ${timber}`);
playTo(turn, 240); playTo(saved, 240);
assert.equal(turn.hero.logs, timber);
assert.ok(turn.hero.task.got > 0);
assert.deepEqual(saved.hero.task, turn.hero.task);
const invalid = copy(turn);
change(invalid, 'field');
SIM.step(invalid);
assert.equal(invalid.intentResults.work240.status, 'rejected');
assert.equal(invalid.hero.task.k, 'hunt');
const duty = copy(turn);
duty._a.get(ME).job = 'water';
assert.ok(SIM.heroWork(duty).opts.length, 'somebody free can carry the water for him, and still he may not choose his work');
for (const m of duty.agents) if (m.group === duty._a.get(ME).group && m.id !== ME) m.job = 'guard'; // nobody is free: the duty comes first
assert.match(SIM.heroWork(duty).why, /воду/);
assert.equal(SIM.heroWork(duty).opts.length, 0);
const pending = copy(turn);
(pending.hero.asks ||= []).push({ k: 'case' });
assert.equal(SIM.heroWork(pending).opts.length, 0);
const ready = copy(turn); // with all the timber at home there is nothing to come back to: the menu does not offer it
ready.hero.logs = 40; assert.ok(SIM.heroWork(turn).opts.some(p => p.opt === 'roof') && !SIM.heroWork(ready).opts.some(p => p.opt === 'roof'));
const luck = turn.hero.task.luck; // as he leaves the hunt: a case of the hunt itself may have changed it before
change(turn, 'roof'); SIM.step(turn);
assert.equal(turn._a.get(ME).job, 'wood');
assert.equal(turn.hero.logs, timber);
playTo(turn, 246);
assert.ok(turn.hero.logs > timber);
const back = copy(turn);
// a question about the work that opened this morning is answered first (on m96 one opens on day 246)
const open = first(turn); if (open) { send(turn, 'answer', { ask: open.id, opt: open.def }); SIM.step(turn); }
change(turn, 'hunt'); SIM.step(turn);
assert.equal(turn.hero.task.luck, luck);
playTo(saved, 259);
assert.equal(SIM.heroWork(saved).opts.length, 0);
playTo(saved, 360);
assert.ok(saved.hero.logs === timber || saved._a.get(ME).house && !saved._a.get(ME).lodger, 'the timber of the one who hunts now is gone and there is no house');
// he who comes back to the felling ends with a house of his own (whose house is raised first is the village's own affair)
for (let d = 270; d <= 1080 && !(back._a.get(ME).house && !back._a.get(ME).lodger); d += 15) playTo(back, d);
assert.ok(back._a.get(ME).house && !back._a.get(ME).lodger, 'the house is built even after switching away');
console.log('work: roof → hunt → roof, queued save, cancel, duties and house passed');

// Same morning with no order, ninety minutes on the common field, and a turn on the path.
// Another island: here the village has a common field under way that day.
[dawn, ME] = (process.env.CLOCK2 || '60672,58').split(',').map((v, i) => (i ? +v : dawnOf(+v)));
const workday = opening('roof', false); // whether somebody will fell with him is not what this part is about
playTo(workday, 220);
workday.minute = 540;
const untouched = SIM.serialize(workday);
const near = id => SIM.dayWorkOption(workday, { day: 220, minute: 540, kind: 'helpField', who: id });
const folk = workday._g.get(workday._a.get(ME).group).members.filter(id => id !== ME), mate = folk.find(id => near(id).ok && near(id).minutes === 90), idle = folk.find(id => !near(id).ok);
assert.ok(mate && idle, 'nobody to help in the field, or nobody who is not in it');
const help = { day: 220, minute: 540, kind: 'helpField', who: mate };
const preview = SIM.dayWorkOption(workday, help);
assert.ok(preview.ok, preview.why);
assert.equal(preview.minutes, 90);
assert.equal(SIM.serialize(workday), untouched);
assert.equal(SIM.dayWorkOption(workday, { ...help, who: idle }).ok, false);
assert.equal(SIM.dayWorkOption(workday, { ...help, minute: 539 }).ok, false);
assert.equal(SIM.dayWorkOption(workday, { ...help, minute: 720 }).ok, false);

const previousForecast = SIM.prepareDay(workday);
assert.deepEqual(SIM.orderDayWork(workday, help), preview);
assert.equal(SIM.commitPreparedDay(workday, previousForecast.end), null);
const stayed = SIM.restore(untouched), turned = copy(workday);
const halfway = Math.floor((preview.arrive + help.minute) / 2);
const beforeTurn = SIM.prepareDay(turned);
const returnOrder = SIM.orderDayWork(turned, { day: 220, minute: halfway, kind: 'resumeWood' });
assert.ok(returnOrder.ok, returnOrder.why);
assert.equal(returnOrder.minutes, 0);
const afterTurn = SIM.prepareDay(turned);
const readAt = (forecast, minute) => {
  const position = {};
  SIM.routinePosition(forecast.plans.get(ME), minute, position);
  return position;
};
for (const minute of [539, 540, halfway - 1])
  assert.deepEqual(readAt(beforeTurn, minute), readAt(afterTurn, minute));
assert.equal(SIM.routineDoing(beforeTurn.plans.get(ME), 545), 'walk');
const helped = beforeTurn.end;
const field = w => w._g.get(workday._a.get(ME).group).site.prog;
SIM.step(stayed); SIM.step(turned);
assert.ok(stayed.hero.logs > turned.hero.logs && turned.hero.logs > helped.hero.logs);
assert.equal(field(stayed), field(turned));
assert.ok(field(helped) > field(stayed));
assert.equal(turned.hero.fieldHelp, undefined);
const { effort: fieldEffort, ...credit } = helped.hero.fieldHelp;
assert.deepEqual(credit, { day: 220, who: mate, minutes: 90 });
close(fieldEffort, field(helped) - field(stayed));
assert.equal(helped.dayWork, undefined);
const loadedOnPath = copy(workday);
loadedOnPath.minute = halfway;
const direct = copy(loadedOnPath);
SIM.step(direct);
assert.equal(SIM.serialize(direct), SIM.serialize(helped));
SIM.advanceMinutes(loadedOnPath, SIM.DAY_MINUTES - halfway);
assert.equal(SIM.serialize(loadedOnPath), SIM.serialize(helped));
const currentForecast = SIM.prepareDay(workday);
assert.equal(SIM.serialize(SIM.commitPreparedDay(workday, currentForecast.end)), SIM.serialize(direct));
console.log('Работа в течение дня, лес и поле на следующее утро',
  [stayed, helped, turned].map(w => [w.hero.logs.toFixed(3), field(w).toFixed(3)]));

// Leaving partway retains earned help. The neighbour spends his own following morning in the woods.
const partDay = SIM.restore(untouched);
assert.ok(SIM.orderDayWork(partDay, help).ok);
const leftField = SIM.orderDayWork(partDay, { day: 220, minute: preview.arrive + 49, kind: 'resumeWood' });
assert.equal(leftField.minutes, 49);
SIM.step(partDay);
assert.equal(partDay.hero.fieldHelp.minutes, 49);
assert.ok(field(partDay) > field(stayed) && field(partDay) < field(helped));
assert.equal(SIM.helpBackView(partDay).state, 'pledged');
assert.match(SIM.helpBackView(partDay).why, /сегодня/);
const opened = SIM.prepareDay(partDay), worker = opened.plans.get(mate);
const [toWood, cutting, toField] = worker.workSegments;
assert.equal(cutting.kind, 'wood');
assert.equal(cutting.end - cutting.start, 49);
assert.equal(toWood.end, cutting.start);
assert.equal(toField.start, cutting.end);
assert.equal(SIM.routineDoing(worker, (toWood.start + toWood.end) / 2), 'walk');
const onShift = {};
SIM.routinePosition(worker, cutting.start + 1, onShift);
assert.deepEqual(onShift, cutting.place);
assert.ok(Math.hypot(onShift.x - worker.destination.x, onShift.y - worker.destination.y) > 50);
const returned = {};
SIM.routinePosition(worker, toField.end, returned);
assert.deepEqual(returned, worker.destination);
const stepTomorrow = copy(partDay), stepBaseline = copy(stayed);
SIM.step(stepTomorrow); SIM.step(stepBaseline);
assert.equal(SIM.serialize(stepTomorrow), SIM.serialize(opened.end));
assert.equal(SIM.helpBackView(stepTomorrow).state, 'paid');
const normalField = field(stepBaseline) - field(stayed);
assert.ok(field(stepTomorrow) - field(partDay) < normalField);
assert.ok(stepTomorrow.hero.logs - partDay.hero.logs > stepBaseline.hero.logs - stayed.hero.logs);
console.log('Ответная помощь на 49 минут: дорога, рубка, возврат на поле и совпадение после сохранения');

// A click on another forest tile uses it, leaves the old forest after the earned work,
// and reaches the village store once, even when saved on the way.
const choseWood = SIM.restore(untouched);
const home = choseWood._a.get(ME).group, usual = choseWood._g.get(home).woodCell, place = c => ({ x: c % 50 * 20 + 10, y: Math.floor(c / 50) * 20 + 10 });
const cell = choseWood.wood.map((v, c) => c).filter(c => c !== usual && choseWood.wood[c] > 4).sort((p, q) => Math.hypot(place(p).x - place(usual).x, place(p).y - place(usual).y) - Math.hypot(place(q).x - place(usual).x, place(q).y - place(usual).y) || p - q)
  .find(c => SIM.dayWorkOption(choseWood, { day: 220, minute: 540, kind: 'cutWood', ...place(c) }).ok);
assert.ok(cell != null, 'no other forest to go to');
const woodOrder = { day: 220, minute: 540, kind: 'cutWood', ...place(cell) };
const forestPreview = SIM.dayWorkOption(choseWood, woodOrder);
assert.ok(forestPreview.ok, forestPreview.why);
assert.equal(forestPreview.spot.cell, cell);
assert.notEqual(forestPreview.spot.cell, choseWood._g.get(home).woodCell);
assert.equal(SIM.serialize(choseWood), untouched);
assert.equal(SIM.dayWorkOption(choseWood, { ...woodOrder, x: -1 }).ok, false);
assert.equal(SIM.dayWorkOption(choseWood, { ...woodOrder, minute: 1180 }).ok, false);
const barred = copy(choseWood);
const otherGroup = barred.groups.find(g => g.id !== home);
barred.own[cell] = otherGroup.id;
assert.match(SIM.dayWorkOption(barred, woodOrder).why, /чужой/);
const tooSoon = SIM.prepareDay(choseWood);
assert.deepEqual(SIM.orderDayWork(choseWood, woodOrder), forestPreview);
assert.equal(SIM.commitPreparedDay(choseWood, tooSoon.end), null);
const woodForecast = SIM.prepareDay(choseWood);
const woodPlan = woodForecast.plans.get(ME), pieces = woodPlan.workSegments;
assert.deepEqual(pieces.map(p => p.kind), ['walk', 'wood', 'delivery', 'walk']);
assert.deepEqual(readAt(tooSoon, 539), readAt(woodForecast, 539));
assert.deepEqual(readAt(woodForecast, pieces[1].start + 1), pieces[1].place);
assert.equal(SIM.routineDoing(woodPlan, pieces[1].start + 1), 'work');
assert.equal(SIM.routineDoing(woodPlan, pieces[2].start + 1), 'walk');
const woodSaved = copy(choseWood);
woodSaved.minute = forestPreview.arrive + 1;
SIM.advanceMinutes(woodSaved, SIM.DAY_MINUTES - woodSaved.minute);
assert.equal(SIM.serialize(woodSaved), SIM.serialize(woodForecast.end));
assert.deepEqual(woodSaved.hero.woodWork, {
  day: 220, cell, minutes: forestPreview.minutes, logs: forestPreview.logs
});
close(stayed.wood[cell] - woodSaved.wood[cell], forestPreview.logs);
close(woodSaved._g.get(home).wood - stayed._g.get(home).wood, forestPreview.logs);
assert.ok(woodSaved.hero.logs > +JSON.parse(untouched).hero.logs);
console.log('Рубка с карты:', forestPreview.spot.cell, forestPreview.arrive, forestPreview.until, forestPreview.back, forestPreview.logs.toFixed(3));

// Normal saga: no seasonal roof order or hand-built scene is needed to help on a real construction site.
{
  let w, id, who; const minute = 540; // the first fishing boat on the stocks where one villager can come and help another
  for (const seed of [5000, 12919, 20838, 31, 77]) if (!id) for (w = dawnOf(seed); !id && w.tick < 720; id || SIM.step(w)) for (const g of w.groups) {
    if (!g.home || g.dead || !g.site || g.site.kind !== 'fboat' || !g.site.materials || g.site.prog >= g.site.need * 0.16 || id) continue;
    for (const m of g.members.filter(m => g.leader !== m && !w._a.get(m).htask).slice(0, 6)) { if (id) break; const T = copy(w); SIM.setHero(T, m); T.hero.decide = true;
      const o = g.members.find(q => { const v = q !== m && SIM.dayWorkOption(T, { day: T.tick, minute, kind: 'helpBuild', who: q, site: g.site.id }); if (!v || !v.ok || v.minutes < 30) return false;
        // a day's load of his own he gives up for it, and the other has both the need and the time to give it back tomorrow
        const X = copy(T); SIM.orderDayWork(X, { day: T.tick, minute, kind: 'helpBuild', who: q, site: g.site.id }); const E = SIM.prepareDay(X).end; if (!(E._a.get(m).load < SIM.prepareDay(T).end._a.get(m).load) || SIM.helpBackView(E)?.state !== 'pledged') return false;
        const Z = copy(E); SIM.step(Z); return SIM.helpBackView(Z).state === 'paid'; }); if (o) { id = m; who = o; } }
  }
  assert.ok(id, 'no boat to help with');
  SIM.setHero(w, id);
  w.hero.decide = true;
  const a = w._a.get(id), g = w._g.get(a.group);
  assert.equal(a.htask, undefined);
  const order = { day: w.tick, minute, kind: 'helpBuild', who, site: g.site.id };
  const before = SIM.serialize(w);
  const option = SIM.dayWorkOption(w, order);
  assert.ok(option.ok, option.why);
  assert.equal(SIM.serialize(w), before);
  assert.ok(option.arrive > minute && option.minutes >= 30 && option.back > option.until);
  assert.equal(option.lost, option.back - minute);
  assert.equal(SIM.dayWorkOption(w, { ...order, site: 'old' }).ok, false);
  assert.equal(SIM.dayWorkOption(w, { ...order, who: id }).ok, false);
  assert.equal(SIM.dayWorkOption(w, { ...order, minute: 60 }).ok, false);

  const waiting = copy(w);
  waiting._g.get(g.id).site.prog = g.site.need * 0.16 + 0.01;
  assert.match(SIM.dayWorkOption(waiting, order).why, /ждёт припасов/);
  assert.deepEqual(SIM.orderDayWork(w, order), option);
  assert.equal(SIM.orderDayWork(w, order).ok, false);
  w.minute = option.arrive - 1;
  const saved = copy(w), forecast = SIM.prepareDay(w), plan = forecast.plans.get(id);
  assert.deepEqual(SIM.prepareDay(saved).plans.get(id), plan);
  const mid = {};
  SIM.routinePosition(plan, option.arrive + 1, mid);
  assert.deepEqual(mid, option.segments[1].place);
  SIM.routinePosition(plan, option.back, mid);
  assert.deepEqual(mid, plan.destination);
  const after = forecast.end, ordinary = SIM.prepareDay(SIM.restore(before)).end;
  close(after._g.get(g.id).site.prog - ordinary._g.get(g.id).site.prog, option.effort);
  assert.ok(after._a.get(id).load < ordinary._a.get(id).load);
  assert.equal(after.hero.fieldHelp.building.id, g.site.id);
  assert.equal(after.hero.fieldHelp.effort, option.effort);
  assert.equal(after._a.get(who).bonds[id][0], 'debt');
  assert.equal(SIM.helpBackView(after).who, who);
  SIM.advanceMinutes(saved, SIM.DAY_MINUTES - saved.minute);
  assert.equal(SIM.serialize(saved), SIM.serialize(after));
  assert.equal(SIM.helpBackView(after).state, 'pledged');
  const paid = copy(after);
  SIM.step(paid);
  assert.equal(SIM.helpBackView(paid).state, 'paid');
  assert.ok(SIM.helpBackView(paid).logs > 0);
  console.log(`helpBuild: ${a.name} helped ${w._a.get(who).name}, ${option.minutes} min, +${option.effort.toFixed(3)} work; save replayed`);
}
