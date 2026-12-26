/* ---------- «За морем» on the screen (engine — 58-sea.js, scenes — 58-scenes-sea.js, the boat — 28-sea-boat.js) ---------- */
// The sea holds the time itself: from the fire on the horizon to the landing at home the campaign's own page is away, and
// what is seen is one story: the shore with the boat, who goes, the way over, the other island with its people and the
// places one may go to, and the way back. The other island is another world of the engine: at its shore the page changes
// worlds (SIM.seaCross / SIM.seaReturn) behind a drawn chart. The questions are the engine's own scenes, their card and the
// card of the outcome are the ones the campaign always shows (99-campaign-modals, 49-came); the walk, the light, the camera
// and the portraits over heads are lent from the winter's board (49-winter-town).
const SEA = { on: false, run: 0, step: '', x: null, g: 0, set: null, pose: null, cam: null, glow: null, thick: 0, wait: null, end: null, at: null, pick: null, grain: null, asked: '', tag: null, tagKey: '', err: '', keep: null, idle: new Map(), chart: null, thrown: 0 };
const seaIs3D = () => !!(S && V3.on && V3.ready && !V3.ctxLost && V3.houseById), seaAll = () => reduce || !!window.__winterFast && window.__winterFast !== 'film';
const seaPhone = () => innerWidth <= 820;
const seaAskNow = () => { const sc = S && S.scenes && S.scenes.open.find(o => /^(voy|isle|sail)\.|^sea\.(fire|home)$/.test(o.key)); return (sc && choiceAsks().find(x => x.id === sc.ask && (!x.side || SEA.open === x.id))) || null; };
// a scene of the sea that waits aside (a crowded year): it opens when he wishes
const seaAside = () => { const sc = S && S.scenes && S.scenes.open.find(o => o.key === 'sea.fire'); return (sc && choiceAsks().find(x => x.id === sc.ask && x.side)) || null; };
function seaAsideOpen(x) { if (SEA.on || !/^(sea|sail)\./.test(seaKeyOf(x))) return false; SEA.open = x.id; seaEnter(''); return true; }
const seaKeyOf = x => { const sc = x && S.scenes && S.scenes.open.find(o => o.ask === x.id); return sc ? sc.key : ''; };
const seaCap1 = s => (s ? s[0].toUpperCase() + s.slice(1) : s), seaCount = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c}`;
const SEA_REL_WORD = r => (r < -0.3 ? 'вам здесь не рады' : r < -0.05 ? 'на вас косятся' : r < 0.15 ? 'к вам присматриваются' : r < 0.45 ? 'вам здесь рады' : 'вы здесь свои');
const SEA_GOOD_WORD = { tools: ['инструмент', 'инструмента'], cloth: ['сукно', 'сукна'], iron: ['железо', 'железа'], salt: ['соль', 'соли'], grain: ['зерно', 'зерна'] };
const SEA_ICON = {
  kin: '<path d="M8 13.4C3.4 10 2 7.8 2 5.8 2 4 3.4 2.8 5 2.8c1.3 0 2.4.7 3 1.9.6-1.2 1.7-1.9 3-1.9 1.6 0 3 1.2 3 3 0 2-1.4 4.2-6 7.6z"/>',
  master: '<path d="M3 13.4l6-6.2M7 3.2l5.8 5.6 1.4-1.5L8.5 1.8zM7 3.2L5.300 5l2.2 2.100"/>',
  strong: '<circle cx="4.6" cy="3.4" r="1.5"/><circle cx="11.4" cy="3.4" r="1.5"/><path d="M4.6 5.2L7 8.2 4.4 10l-1.6 3.6M11.4 5.2L9 8.2l2.6 1.8 1.6 3.6M6 7l4 0"/>',
  fire: '<path d="M8 1.8c.6 2.4 3.6 3.8 3.6 7.2A3.6 3.6 0 018 12.6 3.6 3.6 0 014.4 9c0-1.6.9-2.4 1.5-3.4.5.9 1 1.300 1.5 1.300C7.6 5.4 7 3.6 8 1.8zM3 14.2h10"/>',
  bread: '<path d="M2.5 9.5C2.5 6.5 5 4.5 8 4.5s5.5 2 5.5 5c0 1-.7 1.5-1.5 1.5H4c-.8 0-1.5-.5-1.5-1.5zM5.6 6.4l.8 2M8 5.8v2.2M10.4 6.4l-.8 2"/>'
};
const seaIcon = k => { const i = (SEA_PLACE[k] || ['home'])[0]; return `<svg viewBox="0 0 16 16" aria-hidden="true">${SEA_ICON[i] || VM_ICON[i]}</svg>`; };
const SEA_PLACE = { hearth: ['kin', 'Там кого-то ждут из моря'], old: ['kin', 'Ваш человек на этом берегу'], hall: ['home', 'От вас там чего-то хотят'], mute: ['court', 'Положи своё рядом и отойди'], kids: ['words', 'Учат говорить всех, кто не убежал'], rite: ['fire', 'К ночи там соберутся все'],
  kin: ['kin', 'Дом, ради которого вы плыли'], grave: ['death', 'Камень на мысу'], promise: ['wedding', 'Вы обещали вернуться'], need: ['bread', 'Вы давали слово, и его помнят'], chief: ['home', 'О дружбе, торге и людях'], trade: ['court', 'Что здесь меняют на зерно'], bread: ['bread', 'Из трубы не идёт дым'], leave: ['leave', 'Хочет поговорить без чужих ушей'], master: ['master', 'Здесь умеют то, чего не умеете вы'], judge: ['court', 'Зовут чужого рассудить'], strong: ['strong', 'Гостя испытывают в борьбе'], cape: ['fire', 'Отсюда виден ваш остров'], woo: ['kin', 'Кто-то пришёл за водой'], woo2: ['kin', 'Вас ждут'] };

/* --- when the sea takes the screen --- */
// true: it has it. Called before every question of the campaign (49-choice)
function seaTick() {
  if (SEA.on) return true;
  if (!S || !heroOn() || !S.hero.decide || typeof SIM.seaView !== 'function' || document.body.classList.contains('title-screen') || document.body.classList.contains('camp-setup') || typeof roofRun !== 'undefined' && roofRun) return false;
  if (!S.sea) { const k = `${S.seed}:${S.hero.id}`; if (!window.__noSea && SEA.asked !== k && !S.hero.guest && (S.dayIntents || []).length < 40) { SEA.asked = k; mainRunner.queueIntent({ id: `sea${S.tick}`, day: S.tick, revision: 1, kind: 'sea', args: { by: S.hero.id, op: 'open' } }).then(v => { if (!v) SEA.asked = ''; }); } return false; }
  if (WIN.on || WOO.on || NINE.on || STG.on || S.hero.winter && winOpen(S.hero.winter) || S.hero.woo && wooOpen(S.hero.woo) || S.hero.nine && nineOpen(S.hero.nine)) return false;
  if (!(S.sea.guest || SIM.seaAway(S) || seaAskNow())) return false;
  seaEnter(''); return true;
}
function seaEnter(mode) {
  playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay(); if (typeof ffEnd === 'function' && CHOICE.ff) ffEnd();
  closeFocus(true); $('focus').hidden = true; CHOICE.open = null; focusEv = null; if (seaIs3D()) { winTownCam(true); if (V3.seed !== S.seed) rebuildStatic(S, performance.now()); rebuildObstacles3D(S); SEAB.cache = null; } winTownReset(); // a saga just loaded: the land first, then the places on it
  SEA.on = true; SEA.run++; SEA.err = ''; SEA.pose = SEA.sails = SEA.glow = SEA.at = SEA.end = SEA.x = SEA.set = null; SEA.thick = 0; SEA.root = seaRootSeed(); SEA.keep = { shown: new Set(CHOICE.shown), last: new Set(CHOICE.lastCall), seed: S.seed };
  document.body.classList.add('sea-on', 'stage-on'); seaRoot().hidden = false; seaLoop(mode, SEA.run);
}
function seaExit() {
  if (!SEA.on) return; const stay = SEA.keep; SEA.on = false; SEA.run++; SEA.pose = SEA.sails = SEA.mist = SEA.glow = SEA.set = SEA.x = SEA.end = null; SEA.thick = 0; SEA.step = ''; SEA.wait = null;
  if (stay && S && stay.seed === S.seed) { CHOICE.shown = stay.shown; CHOICE.lastCall = stay.last; }
  document.body.classList.remove('sea-on', 'stage-on', 'stage-dark', 'sea-film'); const el = seaRoot(); el.hidden = true; el.innerHTML = ''; const box = $('focus'); box.hidden = true; box.classList.remove('cm-wide'); CHOICE.open = null;
  SEAW.want = SEAW.k = 0; seaWaves(0); if (V3.actors) V3.actors.clear(); if (seaIs3D()) winTownCam(false); else WTN.eye = null; winTownReset(); routineWorld = null; projection = null; NEAR.key = ''; SEA.tagKey = '';
}
async function seaLoop(mode, run) {
  const live = () => SEA.on && SEA.run === run; let dead = 0;
  try {
    if (mode === 'prep') { const go = await seaPrep(); if (!live()) return; if (go) await seaLeave(); }
    while (live() && dead < 3) {
      const Z = S && S.sea, x = Z && seaAskNow(); if (!Z || !heroOn()) break;
      const V = sailNow(); if (x && V && SEA.met !== `${S.seed}:${V.t}`) { SEA.met = `${S.seed}:${V.t}`; if (V.boats && seaKeyOf(x) === `sail.${V.k}` && seaIs3D()) { await sailIn(); if (!live()) return; } }
      if (x) { await seaScene(x); continue; }
      if (V && !SIM.seaAway(S)) { if (V.next || !V.boats) await seaDark(true, 260); else await sailOut(); if (!live()) return; for (let i = 0; i < 4 && sailNow() && !seaAskNow(); i++) await seaDays(); if (sailNow() && !seaAskNow()) dead++; continue; } // the next talk, or they sail
      if (Z.guest && Z.st === 'leaving') { if (!await seaBack()) dead++; continue; }
      if (Z.guest) { await seaHub(); continue; }
      if (Z.st === 'landing') { if (!await seaThere()) dead++; continue; }
      if (SIM.seaAway(S)) { if (!await seaRoadDay()) dead++; continue; }
      break;
    }
  } catch (e) { console.error('sea', e); window.__seaErr = String(e && e.stack || e); }
  if (!live()) return;
  seaExit(); dayAdvanced(true); ui(true); if (mode === 'prep' && !SEA.sailed) { resumeTime(); return; } SEA.sailed = false; if (!stopForChoice()) resumeTime(); heroGuideRender(true);
}
/* --- the world goes on by a day, and orders go with it --- */
async function seaDays() {
  for (let i = 0; i < 3; i++) { if (mainRunner.busy) mainRunner.reset(); const ok = await new Promise(done => mainRunner.advance(1, done)); routineWorld = null; projection = null; if (ok) return true; }
  return false;
}
let seaCmdN = 0;
async function seaOrder(args) { const id = `sea${S.tick}-${++seaCmdN}`; const v = await mainRunner.queueIntent({ id, day: S.tick, revision: 1, kind: 'sea', args: { by: S.hero.id, ...args } }); return v ? id : ''; }
const seaDark = async (on, ms = 420) => { document.body.classList.toggle('stage-dark', on); await winWait(on ? ms : 60); };
const seaPress = () => new Promise(done => { SEA.wait = done; });
function seaGo(v) { const f = SEA.wait; if (!f) return; SEA.wait = null; f(v); }

/* --- the scenes: the card, the answer, what came of it --- */
async function seaScene(x) {
  const run = SEA.run, key = seaKeyOf(x), live = () => SEA.on && SEA.run === run; await seaDark(true, 260); if (!live()) return;
  SEA.x = x; SEA.end = null; SEA.step = 'ask'; seaCut(seaSet(key, x)); seaCard(x); seaDraw(); await seaDark(false);
  const opt = await seaPress(); if (!live()) return; const label = (x.opts.find(o => o[0] === opt) || [])[1] || opt, was = cameLook(SEA.set.cast), id = `sea${S.tick}-${++seaCmdN}`;
  SEA.step = 'sent'; const v = await mainRunner.queueIntent({ id, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt, keep: true } }); if (!live()) return; if (!v) { SEA.step = 'ask'; return; }
  await seaDark(true, 480); await seaDays(); if (!live()) return; const last = SIM.heroAsks(S).last;
  if (last && last.title === x.title) {
    CHOICE.saidT = last.t; const text = choiceSaid(last), now = cameLook(SEA.set.cast.filter(q => S._a.has(q))); if (was) for (const q of [...was.P.keys()]) if (q < 0 && !S.sea.guest && !S._a.has(q)) was.P.delete(q); // a guest who sailed, fled or stayed under a name of ours
    const moves = cameMoves(was, now); SEA.end = { text, moves, label, key, opt }; SEA.step = 'end'; if (SEA.set.after) SEA.set.after(opt, last);
    const box = $('focus'); box.innerHTML = cameHtml(label, text, was, now, moves, null).replace('data-came-next', 'data-came-next data-sea-next'); box.hidden = false; box.classList.add('cm-wide'); box.scrollTop = 0; seaForeign(box); CHOICE.open = null; seaDraw(); winSound(moves.some(m => m.d < 0) && !moves.some(m => m.d > 0) ? 'no' : 'yes'); await seaDark(false);
    box.querySelector('.sg-next').addEventListener('animationend', () => seaGo('next'), { once: true }); await seaPress(); if (!live()) return;
  }
  $('focus').hidden = true; $('focus').classList.remove('cm-wide'); SEA.end = null; SEA.x = null; SEA.step = 'road'; CHOICE.open = null;
}
function seaCard(x) { choiceCard(x); $('focus').classList.add('sea-card'); seaForeign($('focus')); }
document.addEventListener('click', ev => {
  if (!SEA.on || !ev.target.closest) return; const t = ev.target.closest('[data-ask-opt],[data-sea-next],[data-sea-act]'); if (!t) return; ev.stopPropagation(); ev.preventDefault();
  if (t.dataset.askOpt) { const [id, opt] = t.dataset.askOpt.split(':'); if (SEA.step === 'ask' && SEA.x && +id === SEA.x.id) seaGo(opt); return; }
  if (t.dataset.seaNext !== undefined) { if (SEA.step === 'end') seaGo('next'); return; }
  const act = t.dataset.seaAct; if (SEA.step === 'prep') seaPrepAct(act); else if (act === 'skip') { SEA.skip = true; } else if (t.getAttribute('aria-disabled') !== 'true') seaGo(act);
}, true);
document.addEventListener('click', ev => { const b = !SEA.on && ev.target.closest && ev.target.closest('[data-sea="open"]'); if (b && S && heroOn() && S.sea) { if (b.closest('#campNote') && typeof noteDone === 'function') noteDone(); const w = seaAside(); if (w) seaAsideOpen(w); else seaEnter('prep'); } });

/* --- the notice over the boat, for the days at home (29-village-near) --- */
function seaTag(W0) {
  if (!W0.sea || W0.sea.guest || SEA.on) return null; const key = `${W0.seed}|${W0.tick}|${W0.hero ? W0.hero.id : 0}`; if (SEA.tagKey === key) return SEA.tag; SEA.tagKey = key;
  const V = SIM.seaView(W0), w = seaAside(); SEA.tag = null; if (!V || !V.known && !w || !V.spot || V.away) return null; const B = V.boat;
  if (w && SEA.noted !== w.id) { SEA.noted = w.id; if (typeof campNote === 'function' && !CHOICE.ff) campNote(`<em>За морем</em><p>${esc(w.title)}.</p><button type="button" class="cn-more" data-sea="open">Посмотреть</button>`); }
  if (V.st === 'ready' && SEA.told !== `${W0.seed}:${W0.sea.n}` && !V.wait && !/зимой/.test(V.no)) { SEA.told = `${W0.seed}:${W0.sea.n}`; if (typeof campNote === 'function' && !CHOICE.ff) campNote(`<em>За морем</em><p>${W0.sea.n ? 'Лодка снова готова выйти в море.' : 'Лодка готова. Осталось решить, кто сядет на вёсла.'}</p><button type="button" class="cn-more" data-sea="open">Собраться</button>`); }
  const need = V.isle.need, text = need && (B ? V.st !== 'build' && !V.wait : 1) ? `За морем ждут хлеб, ещё ${dayWord(need.left)}` : !B ? (V.isle.met ? `За морем «${V.isle.name}»` : 'За морем горит огонь') : V.st === 'build' ? `Лодка: ${B.step}${B.left ? `, ещё ${dayWord(B.left)}` : ''}` : V.wait ? `Лодку конопатят, ещё ${dayWord(V.wait)}` : /зимой/.test(V.no) ? 'Лодка ждёт весны' : 'Лодка готова', word = w ? 'Посмотреть' : !B ? (V.isle.met ? 'Плыть к ним' : 'Решить') : V.st === 'build' ? 'Кто поплывёт' : V.wait || /зимой/.test(V.no) ? 'Посмотреть' : 'Собраться';
  return SEA.tag = { key: 'sea', k: 'sea', sea: { text, word }, x: B ? B.x : V.spot.x, y: B ? B.y : V.spot.y };
}

/* --- getting ready: the boat on the shore, who goes, what is in the hold --- */
async function seaPrep() {
  const run = SEA.run; SEA.step = 'prep'; SEA.sailed = false; const V = SIM.seaView(S); SEA.pick = new Set(V.crew); SEA.grain = null; SEA.at = V.spot; SEA.to = V.isle.id; await seaDark(true, 200); seaCut(seaPrepSet()); seaDraw(); await seaDark(false);
  const r = await seaPress(); if (SEA.run !== run) return false; return r === 'sail';
}
const seaPrepRows = () => SIM.seaMates(S, S._a.get(S.hero.id)).map(m => ({ ...m, on: SEA.pick.has(m.id) }));
async function seaPrepAct(act) {
  if (SEA.busy) return; const [k, v] = act.split(':'), V = SIM.seaView(S), a = S._a.get(S.hero.id);
  if (k === 'pick') { const id = +v; if (SEA.pick.has(id)) SEA.pick.delete(id); else if (SEA.pick.size < V.seats) SEA.pick.add(id); else SEA.err = 'В лодке больше нет места'; winSound('day'); seaCut(seaPrepSet(), true); seaDraw(); return; }
  if (k === 'to') { SEA.to = +v; SEA.grain = null; winSound('day'); seaDraw(); return; }
  if (k === 'grain') { SEA.grain = Math.max(0, Math.min(seaHold(V), seaGrain(V) + +v)); seaDraw(); return; }
  if (k !== 'sail' && k !== 'plan' && k !== 'close') return;
  SEA.busy = true; const run = SEA.run, old = new Set(V.crew);
  for (const id of [...old].filter(q => !SEA.pick.has(q)).concat([...SEA.pick].filter(q => !old.has(q)))) await seaOrder({ op: 'crew', id });
  if (k === 'plan') await seaOrder({ op: 'plan' });
  if (k !== 'sail') { SEA.busy = false; if (SEA.run === run) seaGo('close'); return; }
  const id = await seaOrder({ op: 'sail', v: seaGrain(V), to: seaGoal(V).id }); await seaDark(true, 300); await seaDays(); SEA.busy = false; if (SEA.run !== run) return;
  const r = S.intentResults && S.intentResults[id] && S.intentResults[id].result; if (r && r.ok) { SEA.sailed = true; seaGo('sail'); return; }
  SEA.err = r && r.why ? seaCap1(r.why) : 'Сегодня не вышло. Попробуйте завтра'; SEA.pick = new Set(SIM.seaView(S).crew); seaCut(seaPrepSet(), true); seaDraw(); await seaDark(false);
}
const seaPay = () => seaPrepRows().filter(m => m.on && m.pay).reduce((s, m) => s + m.pay, 0), seaHold = V => Math.max(0, V.hold - seaPay()), seaGrain = V => Math.min(seaHold(V), SEA.grain == null ? Math.min(Math.max(12, seaGoal(V).need ? seaGoal(V).need.v : 0), seaHold(V)) : SEA.grain);
function seaPrepHtml() {
  const V = SIM.seaView(S), B = V.boat, a = S._a.get(S.hero.id), K = V.kin, rows = seaPrepRows(), ready = V.st === 'ready' && !V.wait, I = seaGoal(V), been = I.visits, met = been || I.met, need = I.need, err = SEA.err; SEA.err = '';
  const about = I.far ? seaAboutFar(I) : met ? `${I.name ? `Там «${esc(I.name)}», ` : 'Там '}${esc(SEA_REL_WORD(I.rel))}.${I.pact === 'guest' ? ' Вы побратались: гость одного берега — гость и другого.' : I.pact === 'trade' ? ' У вас уговор о торге.' : ''}` : K && K.yn ? `Где-то там ${esc(K.your)}, ${esc(K.yn)}. ${K.ysex === 'f' ? 'Жива ли она, неизвестно' : 'Жив ли он, неизвестно'}.` : 'Там люди. Какие — неизвестно.';
  const row = m => { const p = S._a.get(m.id), can = m.ok || m.on; return `<button type="button" class="sea-man${m.on ? ' on' : ''}${can ? '' : ' no'}" data-sea-act="pick:${m.id}"${can ? '' : ' aria-disabled="true" disabled'} aria-pressed="${m.on}"><span class="wn-por">${winPort(m.id, 'q')}</span><span class="sea-man-t"><b>${esc(p.name)}</b>${m.gift ? `<i>${esc(m.gift)}</i>` : ''}<small>${esc(seaCap1(m.why))}${m.pay && !m.on ? `: ${seaCount(m.pay, 'мера', 'меры', 'мер')} зерна` : ''}</small></span><em>${m.on ? 'В лодке' : can ? 'Позвать' : ''}</em></button>`; };
  const list = rows.filter(m => m.on || m.ok), no = rows.filter(m => !m.on && !m.ok), n = SEA.pick.size, v = seaGrain(V), why = !B ? '' : ready ? (n ? (V.no && !/одно/.test(V.no) ? V.no : '') : 'Одной парой рук такую лодку не увести: позовите хоть кого-нибудь') : V.no;
  return `<div class="sea-side"><button type="button" class="cm-x" data-sea-act="close" aria-label="Закрыть">×</button><small class="cm-kicker">За морем</small><h2>${!B ? (met ? 'Плыть к ним самим' : 'Там горит огонь') : V.st === 'build' ? 'Лодка строится' : I.far && !been ? 'Туда, где говорят иначе' : been ? 'Снова за море' : met ? 'В гости за море' : 'Кто поплывёт'}</h2>${seaChoiceHtml(V)}<p>${about}</p>${I.far ? seaWordsHtml(I.words) : ''}${need ? `<p class="sea-rel">Вы дали слово привезти ${seaCount(need.v, 'меру', 'меры', 'мер')} зерна. Ждут ещё ${esc(dayWord(need.left))}.</p>` : ''}${I.promise ? `<p class="sea-rel">Там вас ждёт ${esc(I.promise.name)}.</p>` : ''}
    ${B ? `<div class="sea-prog"><i style="width:${Math.round(B.p * 100)}%"></i></div><p class="sea-note">${B.done ? (V.wait ? `Лодку конопатят после похода, ещё ${esc(dayWord(V.wait))}.` : 'Лодка на воде и не течёт. Это проверили трижды.') : `${esc(seaCap1(B.step))}. Ещё примерно ${esc(dayWord(B.left || 90))}. Кто поплывёт, тот и строит: чем вас больше, тем быстрее.`}</p>
    <h3>В лодке: вы и ещё ${n} из ${V.seats}</h3><div class="sea-men">${list.map(row).join('') || '<p class="sea-note">Пока никто не согласен. Помогайте людям, и согласятся.</p>'}${no.length ? `<details><summary>Не поплывут: ${no.length}</summary>${no.map(row).join('')}</details>` : ''}</div>
    ${B.done ? `<h3>Зерно на торг и в подарок</h3><div class="sea-grain"><button type="button" data-sea-act="grain:-4" aria-label="Меньше">−</button><b>${seaCount(v, 'мера', 'меры', 'мер')}</b><button type="button" data-sea-act="grain:4" aria-label="Больше">+</button><span>Дома останется ${esc(measW(Math.max(0, a.wealth - v - seaPay())))}</span></div>` : ''}` : '<p class="sea-note">Чтобы доплыть, нужна большая лодка. Её построят здесь, на берегу, за месяц или два. Дела при этом идут своим чередом.</p>'}
    ${err || why ? `<p class="sea-err">${esc(seaCap1(err || why))}.</p>` : ''}
    <div class="sea-acts">${!B ? '<button type="button" class="sea-go" data-sea-act="plan">Строить лодку</button>' : B.done ? `<button type="button" class="sea-go" data-sea-act="sail"${why ? ' disabled' : ''}>Отплыть</button>` : ''}<button type="button" class="sea-alt" data-sea-act="close">${B && !B.done ? 'Готово' : 'Не сейчас'}</button></div></div>`;
}

/* --- films: the way out, the way over, the first sight of land --- */
// t goes 0…1; frame(t) sets the pose and the camera; a click on «Пропустить» ends it
async function seaPlay(ms, cap, frame) {
  const run = SEA.run, t0 = performance.now(); SEA.skip = false; SEA.step = 'film'; SEA.cap = cap; document.body.classList.add('sea-film'); seaDraw(); frame(0); await seaDark(false);
  if (!seaAll() && seaIs3D()) while (SEA.on && SEA.run === run && !SEA.skip) { const t = (performance.now() - t0) / ms; if (t >= 1) break; frame(t); await new Promise(r => setTimeout(r, 16)); }
  if (SEA.run !== run) return false; frame(1); document.body.classList.remove('sea-film'); SEA.cap = ''; return true;
}
const seaEase = t => t * t * (3 - 2 * t), seaDirOf = P => { const n = Math.hypot(P.dx, P.dy) || 1; return { x: P.dx / n, y: P.dy / n }; };
function seaBerth(P) { return seaIs3D() ? seaBoatRest(P, 1) : { x: P.x, y: P.y, ang: Math.atan2(P.dy, P.dx), edge: 8, p: 1 }; }
function seaRoadPose(P, far, o = {}) { const u = seaDirOf(P), b = seaBerth(P), out = o.home || o.come ? -1 : 1; return { x: b.x + u.x * far, y: b.y + u.y * far, ang: Math.atan2(u.y * out, u.x * out), p: 1, sail: 1, go: 1, load: S.sea && (S.sea.trip ? S.sea.trip.grain > 1 || Object.keys(S.sea.trip.goods).length : S.sea.grain > 1), ...o }; }
async function seaLeave() {
  const P = SIM.seaView(S).spot || S.sea.boat, u = seaDirOf(P), b = seaBerth(P), side = { x: -u.y, y: u.x }, set = seaBase('leave', 9.2); set.afar = 1;
  seaWatch(set, P, 9); seaCut(set); winSound('gather');
  const T = S.sea.trip, far = T && T.way > 3, new2 = far && !(SIM.seaView(S).isles.find(q => q.id === T.isle) || {}).visits;
  return seaPlay(8200, new2 ? 'Четыре дня пути. Дальше отсюда ещё никто не плавал' : S.sea.n > 1 ? 'Берег уже знает, как вас провожать' : 'Вся деревня вышла посмотреть, как вы уходите', t => {
    const e = t * t * (1.6 - 0.6 * t), far = e * 150; SEA.pose = seaRoadPose(P, far, { sail: t > 0.22 ? 1 : 0, row: t < 0.3 ? 1 : 0, go: t > 0.12 });
    const cx = b.x + u.x * far * 0.8, cy = b.y + u.y * far * 0.8; SEA.cam = { x: cx, z: cy, d: 44 + 46 * seaEase(t), yaw: Math.atan2(-u.x, -u.y) + 0.62 - 0.4 * t, low: { x: 0, y: 0.3 + 0.12 * t, z: 0.95 } };
  });
}
// a day at sea: she goes on; what may happen, happens in the engine
async function seaRoadDay() {
  const P = S.sea.boat, back = S.sea.st === 'back', T = S.sea.trip, n = T.d + 1, u = seaDirOf(P), a0 = Math.atan2(-u.x, -u.y), far0 = back ? 620 - T.d * 190 : 260 + T.d * 190; if (!SEA.pose) await seaDark(true, 200); const set = seaBase('road', back ? [15.5, 9.5, 12][n % 3] : [10.5, 18.2, 13][n % 3]); set.sky = S.weather && S.weather.kind === 'storm' ? 'rain' : 'clear'; SEA.thick = 0; seaCut(set);
  await seaPlay(3600, n > 1 ? `${seaCap1(['', 'первый', 'второй', 'третий', 'четвёртый', 'пятый', 'шестой'][n] || `${n}-й`)} день в море` : back ? 'Чужой берег остаётся за кормой' : 'Родной берег стал полоской', t => { SEA.pose = seaRoadPose(P, back ? Math.max(120, far0 - t * 60) : far0 + t * 60, { home: back ? 1 : 0 }); SEA.cam = { x: SEA.pose.x, z: SEA.pose.y, d: 52 - 8 * t, yaw: a0 + (back ? 2.3 : 0.9) + t * 0.35, low: { x: 0, y: 0.26, z: 0.97 } }; });
  if (!SEA.on) return false; return seaDays();
}

/* --- the crossing: a chart is drawn while the worlds change --- */
async function seaThere() {
  const run = SEA.run; SEA.step = 'swap'; const home = seaOutline(S), was = S.tick, Z = S.sea, T = Z.trip, I = Z.isles.find(q => q.id === T.isle) || Z.isles[0], back = I.visits > 0, far = !!I.far; seaChart({ home, flip: far, title: back ? 'Знакомый путь' : far ? 'Там, где садится солнце' : 'Остров, которого нет на вашей карте', sub: seaDays4(T.way || 2) }); await seaDark(false); await winWait(700);
  const W = SIM.seaCross(S); if (!W) { SEA.chart = null; if (S.sea.st === 'landing') return false; mainRunner.reset(); await winWait(1200); return true; } // nobody lives there any more: the boat turns back
  seaSwap(W); SEA.chart.there = seaOutline(S); SEA.chart.name = back ? S.sea.isle && (S._g.get(S.sea.g) || {}).name : '?'; seaDraw(); await winWait(2600); if (SEA.run !== run) return false; await seaDark(true, 420); SEA.chart = null;
  const P = S.sea.at, u = seaDirOf(P), b = seaBerth(P), set = seaBase('arrive', S.sea.lit && !back ? 19.4 : 16.4); if (S.sea.lit && !back) set.fire = { x: P.x - u.x * 6 - u.y * 9, y: P.y - u.y * 6 + u.x * 9 }; seaWatch(set, P, 8, 1); seaCut(set);
  await seaPlay(7600, back ? 'Вашу лодку узнают издалека' : far ? 'Дым. Крыши. Люди выходят к воде и молчат' : 'Дым. Крыши. Люди бегут к воде', t => { const e = 1 - (1 - t) * (1 - t); SEA.pose = seaRoadPose(P, (1 - e) * 170, { come: 1, sail: t < 0.8 ? 1 : 0, row: t > 0.7 ? 1 : 0, go: t < 0.9 }); SEA.cam = { x: SEA.pose.x - u.x * 14, z: SEA.pose.y - u.y * 14, d: 66 - 14 * t, yaw: Math.atan2(u.x, u.y) + 0.5 - 0.35 * t, low: { x: 0, y: 0.34, z: 0.94 } }; });
  SEA.pose = null; return true;
}
async function seaBack() {
  const run = SEA.run, P = S.sea.at, u = seaDirOf(P), b = seaBerth(P), set = seaBase('leave', 8.6), there = seaOutline(S), name = (S._g.get(S.sea.g) || {}).name; await seaDark(true, 260); seaWatch(set, P, 8); seaCut(set);
  const far = S.sea.far, rel = S.sea.rel; await seaPlay(6400, far ? (rel > 0.15 ? 'Вам что-то кричат вслед. Одно слово вы узнаёте' : 'Чужой берег молчит вам вслед') : 'Огонь на мысу зажгли ещё засветло', t => { const e = t * t * (1.6 - 0.6 * t); SEA.pose = seaRoadPose(P, e * 140, { sail: t > 0.24 ? 1 : 0, row: t < 0.32 ? 1 : 0, go: t > 0.12 }); SEA.cam = { x: b.x + u.x * e * 110, z: b.y + u.y * e * 110, d: 46 + 40 * seaEase(t), yaw: Math.atan2(-u.x, -u.y) - 0.6 + 0.35 * t, low: { x: 0, y: 0.32 + 0.1 * t, z: 0.94 } }; });
  if (SEA.run !== run) return false; await seaDark(true, 320); SEA.step = 'swap'; const W = SIM.seaReturn(S); if (!W) return false; seaSwap(W); seaChart({ home: seaOutline(S), there, name, flip: far, title: 'Домой', sub: `Вас не было ${esc(dayWord(S.sea.trip.there + (S.sea.trip.way || 2)))}`, back: 1 }); await seaDark(false); await winWait(2200); if (SEA.run !== run) return false; await seaDark(true, 300); SEA.chart = null; return true;
}
// another world under the same page
function seaSwap(W) {
  S = W; mainRunner.reset(); D = new Map(); F = []; sel = followVillage = null; follow = false; resetPlayback(); seenEv = S.evId || 0; lastEvt = null; riverKey = terrKey = ''; routineWorld = null; projection = chronicle = directed = null; SCENE_UI.cacheKey = ''; SEA.idle.clear(); SEA.at = null; NEAR.key = '';
  if (V3.actors) V3.actors.clear(); if (V3.kidActors) V3.kidActors.clear(); winTownReset(); SEAB.cache = null; if (V3.on && V3.ready) { rebuildStatic(S, performance.now()); rebuildObstacles3D(S); }
}
// an island as a hand would draw it: its cells of land, softened
function seaOutline(W) { const n = Math.round(Math.sqrt(W.ter.length)); return { n, land: Uint8Array.from(W.ter, t => (t === 's' ? 0 : t === 'm' || t === 'h' ? 2 : 1)), at: W.groups.filter(g => g.home && !g.dead).map(g => [g.home.x / 1000, g.home.y / 1000, g.members.length]) }; }
function seaChart(o) { SEA.chart = o; SEA.step = 'swap'; SEA.pose = null; seaDraw(); }
function seaChartPaint(cv, C0) {
  const w = cv.width = Math.min(1600, innerWidth * 1.4 | 0), h = cv.height = Math.min(1000, innerHeight * 1.2 | 0), x = cv.getContext('2d'), R = Math.min(w * 0.34, h * 0.56), y0 = h * 0.54; x.fillStyle = '#e9d9b4'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 240; i++) { x.fillStyle = `rgba(${120 + i % 40},${84 + i % 30},40,${0.02 + (i * 7 % 10) / 400})`; x.beginPath(); x.ellipse((i * 379) % w, (i * 233) % h, 20 + (i * 13) % 90, 12 + (i * 17) % 50, i, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(84,96,92,.22)'; x.lineWidth = 1.4; for (let i = 0; i < 90; i++) { const a = (i * 197) % w, b = (i * 131) % h; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 9, b - 7, a + 18, b); x.quadraticCurveTo(a + 27, b - 7, a + 36, b); x.stroke(); }
  const X = q => (C0.flip ? w - q : q), side = C0.flip ? -1 : 1; if (C0.home) seaInk(x, C0.home, X(w * 0.22), y0, R); if (C0.there) seaInk(x, C0.there, X(w * 0.78), y0, R);
  if (!C0.there) { x.font = `500 ${R * 0.42 | 0}px Georgia, serif`; x.fillStyle = 'rgba(90,60,36,.4)'; x.textAlign = 'center'; x.fillText('?', X(w * 0.78), y0 + R * 0.14); }
  const k = C0.there ? 1 : 0.62, a = w * 0.36, b = w * 0.64; x.setLineDash([10, 9]); x.lineWidth = 3; x.strokeStyle = '#8c3a26'; x.beginPath(); for (let i = 0; i <= 40 * k; i++) { const t = i / 40, px = X(a + (b - a) * t), py = y0 - Math.sin(t * Math.PI) * h * 0.07 + Math.sin(t * 9) * 4; if (i) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke(); x.setLineDash([]);
  const t = C0.back ? 0.35 : k, px = X(a + (b - a) * t), py = y0 - Math.sin(t * Math.PI) * h * 0.07 - 6, d = (C0.back ? -1 : 1) * side; x.fillStyle = '#4a2c1a'; x.beginPath(); x.moveTo(px - 17, py); x.quadraticCurveTo(px, py + 13, px + 17, py); x.fill(); x.fillStyle = '#f4ead0'; x.strokeStyle = '#4a2c1a'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(px, py - 25); x.quadraticCurveTo(px + 15 * d, py - 13, px, py - 3); x.closePath(); x.fill(); x.stroke();
}

/* --- the other shore: the village, and where one may go --- */
async function seaHub() {
  const run = SEA.run; SEA.step = 'hub'; seaCut(seaHubSet()); seaDraw(); await seaDark(false);
  const k = await seaPress(); if (SEA.run !== run) return; const home = k === 'home', V = SIM.seaView(S), p = V.places.find(q => q.k === k); SEA.step = 'sent'; winSound('day');
  if (p) { seaParty(SEA.set, p, 6); await winWait(1100); } const id = await seaOrder(home ? { op: 'home' } : { op: 'go', k }); await seaDark(true, 420); await seaDays(); if (SEA.run !== run) return;
  const r = S.intentResults && S.intentResults[id] && S.intentResults[id].result; if (r && r.ok) { SEA.at = p ? { x: p.x, y: p.y } : null; return; } if (!seaAskNow()) SEA.err = r && r.why ? seaCap1(r.why) : 'Не вышло';
}
function seaHubHtml() {
  const V = SIM.seaView(S), err = SEA.err, hold = [`${seaCount(Math.round(V.grain), 'мера', 'меры', 'мер')} зерна`, ...Object.entries(V.goods).filter(([, n]) => n >= 1).map(([k, n]) => `${SEA_GOOD_WORD[k][0]} (${Math.round(n)})`), ...V.folk.map(id => (S._a.get(id) || {}).name).filter(Boolean)]; SEA.err = '';
  return `<div class="sea-side sea-hub"><small class="cm-kicker">${V.far ? 'На чужом берегу' : 'В гостях за морем'}</small><h2>«${esc(V.name)}»</h2><p class="sea-rel ${V.rel > 0.15 ? 'yes' : V.rel < -0.05 ? 'no' : ''}">${esc(seaCap1(SEA_REL_WORD(V.rel)))}</p>
    <div class="sea-sun" title="Столько дел вы успеете, пока держится погода">${Array.from({ length: V.stay }, (_, i) => `<i class="${i < V.left ? 'on' : ''}"></i>`).join('')}<span>${V.left ? `Успеете ещё ${seaCount(V.left, 'дело', 'дела', 'дел')}` : 'Погода ломается, пора'}</span></div>
    ${V.far ? `${V.tol ? `<p class="sea-note">${esc((S._a.get(V.tol) || {}).name)} переводит вам всё, что слышит.</p>` : ''}${seaWordsHtml(V.words)}` : ''}<h3>Куда пойти</h3><div class="sea-places">${V.places.map(p => `<button type="button" data-sea-act="${p.k}">${seaIcon(p.k)}<span><b>${esc(p.text)}</b><small>${esc((SEA_PLACE[p.k] || ['', ''])[1])}</small></span></button>`).join('') || '<p class="sea-note">Везде, где вас ждали, вы уже были.</p>'}</div>
    <p class="sea-note"><b>В лодке:</b> ${esc(hold.join(', '))}</p>${err ? `<p class="sea-err">${esc(err)}.</p>` : ''}<div class="sea-acts"><button type="button" class="${V.places.length && V.left ? 'sea-alt' : 'sea-go'}" data-sea-act="home">Собираться домой</button></div></div>`;
}

/* --- drawing over the picture --- */
function seaRoot() { let el = $('sea'); if (!el) { el = document.createElement('section'); el.id = 'sea'; el.className = 'wn town'; el.setAttribute('aria-label', 'За морем'); document.body.appendChild(el); } return el; }
function seaDraw() {
  const el = seaRoot(), s = SEA.set; if (!SEA.on) return; el.hidden = false; el.className = `wn town${s && s.h > 20 ? ' night' : ''}${seaIs3D() ? '' : ' flat'}`; const top = el.querySelector('.sea-men'), at = top ? top.scrollTop : 0;
  if (SEA.chart) { el.innerHTML = `<div class="sea-chart"><canvas></canvas><div><h2>${esc(SEA.chart.title)}</h2><p>${SEA.chart.sub}</p></div>${SEA.chart.name && SEA.chart.name !== '?' ? `<span class="sea-chart-n${SEA.chart.flip ? ' left' : ''}">«${esc(SEA.chart.name)}»</span>` : ''}</div>`; seaChartPaint(el.querySelector('canvas'), SEA.chart); return; }
  const cap = SEA.step === 'film' ? `<div class="sea-cap"><b>${esc(SEA.cap)}</b><button type="button" data-sea-act="skip">Пропустить</button></div>` : '';
  const scene = SEA.step === 'prep' ? s && s.faces && s : (SEA.step === 'ask' || SEA.step === 'end' || SEA.step === 'sent') && SEA.x && s, x = SEA.x, end = SEA.end, hits = new Map((end ? end.moves : []).map(m => [m.id, m.d])), words = scene && x && !scene.mum ? stageWords(end ? end.text : x.title) : '', lead = scene ? s.lead ?? s.cast[0] : 0;
  const tok = (p, me) => { const r = me ? { label: '', tone: '' } : cameTone(p); return `<div class="wn-tok ${me ? 'wn-me' : ''} ${p.id === lead ? 'sg-lead' : ''} ${r.tone === 'good' || r.tone === 'gold' ? 'yes' : r.tone === 'bad' ? 'no' : ''}" data-tok="${p.id}">${p.id === lead && words ? `<q class="sg-say">${esc(words)}</q>` : ''}<span class="wn-por">${winPort(p.id, 's')}</span>${hits.get(p.id) ? `<span class="wn-hit ${hits.get(p.id) > 0 ? 'yes' : 'no'}">${hits.get(p.id) > 0 ? '▲' : '▼'}</span>` : ''}<strong>${esc(me ? 'Вы' : p.name)}</strong>${r.label && !CAME_FLAT.test(r.label) ? `<small>${esc(r.label.toLowerCase())}</small>` : ''}</div>`; };
  const faces = scene || SEA.step === 'hub' && s ? s.cast.concat(s.goals.has(S.hero.id) && !s.cast.includes(S.hero.id) ? [S.hero.id] : []).filter(id => S._a.has(id) && s.goals.has(id)).map(id => tok(S._a.get(id), id === S.hero.id)).join('') : '';
  const tags = SEA.step === 'hub' && s ? s.places.map((p, i) => `<button type="button" class="wn-tok sea-tag" data-tok="${900001 + i}" data-sea-act="${p.k}">${seaIcon(p.k)}<span>${esc(p.text)}</span></button>`).join('') : '';
  el.innerHTML = `<div class="wn-town"><svg class="wn-lines" aria-hidden="true"></svg>${faces}${tags}</div>${SEA.step === 'hub' ? seaHubHtml() : SEA.step === 'prep' ? seaPrepHtml() : ''}${cap}`; const men = el.querySelector('.sea-men'); if (men && at) men.scrollTop = at; const map = el.querySelector('.sea-map canvas'); if (map) seaMapPaint(map, SIM.seaView(S)); for (const q of el.querySelectorAll('.sg-say')) seaForeign(q);
}
const cameTone = p => { const r = SCENE_UI.rel ? SCENE_UI.rel(p) : null; return r ? { label: r.label, tone: r.tone } : { label: '', tone: '' }; };
// the part of the screen that is free for the picture
function seaFree() {
  const side = document.querySelector('#sea .sea-side'), box = side || ($('focus').hidden ? null : $('focus')), b = box && box.getBoundingClientRect(); if (!b || !b.width) return { l: 14, r: innerWidth - 14, t: 14, b: innerHeight - 60 };
  return b.left > innerWidth * 0.34 ? { l: 14, r: b.left - 14, t: 14, b: innerHeight - 14 } : { l: 8, r: innerWidth - 8, t: 8, b: Math.max(170, b.top - 8) };
}
