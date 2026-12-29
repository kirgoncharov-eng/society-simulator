/* ---------- Что вышло: the player sees what came of his answer, wherever he gave it (docs/HERO.md) ---------- */
// On the stage (49-stage) the same people show it: who is closer to the hero now, who is further, what it cost. But the
// stage needs the 3D village: on a phone, on the flat map, on a voyage or far from the village the whole outcome was one
// small line in the goal bar, gone in ten days. The hero gave a treasure to his worst enemy, and the game said nothing.
// So the same is told there too: the words, then everyone whose mind has changed.
// Фаза А: an answer used to stop the clock twice — for the question, and again for «Вы решили → Дальше». Now what came of it
// is told in passing: a small plaque that goes by itself in four or five seconds (a mouse over it holds it, a tap puts it
// away) while the days run on. The big card with «Дальше» is only for a turn of life — the engine says which (last.turn,
// 58-chronicler): a death, an exile, another chief, the edge of a great chapter, a gamble that has cost him dear.
const CAME = { wait: null, open: false, step: false, soft: null, hard: 0, light: 0 };
const CAME_PLAIN = /^(season|hands|place)$/; // the season's work and the places on the map show themselves; so does the evening he has chosen (mut.go): the door opens
// how the people of the question stand to the hero now
function cameLook(ids) {
  const me = S.hero && S._a.get(S.hero.id); if (!me) return null; const P = new Map();
  for (const id of ids) { const p = S._a.get(id); if (p) P.set(id, { name: p.name, f: p.sex === 'f', trust: (p.trust && p.trust[me.id]) || 0, ...stageRel(p) }); }
  return { P, wealth: me.wealth, status: me.status, rep: me.rep || 0 };
}
// who changed his mind about the hero, in words: a turn (a foe who now owes him) before a step
const CAME_FOE = /враг|соперни|недоверчив/i, CAME_FLAT = /^(Из вашей общины|Из соседей|Из вашей лодки|Здешн(?:ий|яя)|Приплыла? из-за моря|Вынесло на берег|Глава вашей деревни|Собеседник|)$/;
// what he was to the hero, and what he no longer is: [«была …», «больше …»]
const cameWas = p => ({ 'Ваш враг': ['вашим врагом', 'вам не враг'], 'Ваша соперница': ['вашей соперницей', 'вам не соперница'], 'Ваш соперник': ['вашим соперником', 'вам не соперник'], 'Ваша подруга': ['вашей подругой', 'вам не подруга'], 'Ваш друг': ['вашим другом', 'вам не друг'], 'Обязана вам': ['вам обязана', 'ничего вам не должна'], 'Обязан вам': ['вам обязан', 'ничего вам не должен'], 'Недоверчива к вам': ['', 'не сторонится вас'], 'Недоверчив к вам': ['', 'не сторонится вас'] })[p] || ['', ''];
function camePhrase(p, q, d) {
  const [was, no] = cameWas(p.label), low = q.label ? q.label[0].toLowerCase() + q.label.slice(1) : '', less = d > 0 ? 'доверяет вам больше' : 'доверяет вам меньше';
  if (p.label === 'Вы в долгу') return CAME_FLAT.test(q.label) ? '— вы больше ничего не должны' : `теперь ${low}`;
  if (CAME_FLAT.test(q.label)) return no ? `больше ${no}` : less;
  if (q.label === 'Вы в долгу') return '— теперь вы в долгу';
  return was ? `${q.f ? 'была' : 'был'} ${was}, теперь ${low}` : `теперь ${low}`;
}
function cameMoves(was, now) {
  const out = []; if (!was || !now) return out;
  for (const [id, p] of was.P) {
    const q = now.P.get(id); if (!q) { out.push({ id, name: p.name, d: 0, text: 'больше не здесь' }); continue; }
    const d = q.trust - p.trust, turn = q.label !== p.label && !(CAME_FLAT.test(p.label) && CAME_FLAT.test(q.label)); if (Math.abs(d) < 0.03 && !turn) continue;
    const up = p.rank !== undefined && q.rank !== undefined && p.rank !== q.rank ? q.rank > p.rank : turn && CAME_FOE.test(q.label) !== CAME_FOE.test(p.label) ? !CAME_FOE.test(q.label) : d >= 0;
    const text = turn ? camePhrase(p, q, d) : d > 0 ? 'доверяет вам больше' : 'доверяет вам меньше';
    out.push({ id, name: q.name, d: up ? 1 : -1, turn, text });
  }
  return out.sort((a, b) => (b.turn ? 1 : 0) - (a.turn ? 1 : 0));
}
// the card of the outcome: on the stage and off it the same
function cameHtml(label, text, was, now, moves, goal) {
  const vote = mutVoteHtml(); if (vote) moves = []; // the gathering has spoken: who is for him is said there
  const grain = now && was ? now.wealth - was.wealth : 0, rep = now && was ? now.rep - was.rep : 0;
  const who = m => `<li class="${m.d > 0 ? 'yes' : m.d < 0 ? 'no' : ''}${m.turn ? ' turn' : ''}"><span class="wn-por">${winPort(m.id, 'e')}</span><span><b>${esc(m.name)}</b> ${esc(m.text)}</span></li>`;
  // first of all: is he closer to what he is after (goalStep, 58-season-own)
  const chips = [goal ? `<li class="${goal.up ? 'yes' : 'no'} goal"><span><b>${goal.up ? 'Ближе к цели' : 'Дальше от цели'}:</b> ${esc(goal.txt)}</span></li>` : '', ...moves.filter(m => m.turn).map(who),
    Math.abs(grain) >= 0.8 ? `<li class="${grain > 0 ? 'yes' : 'no'}"><span>${grain > 0 ? 'Прибыло' : 'Ушло'}: <b>${esc(measW(Math.abs(grain)))} зерна</b></span></li>` : '',
    now && was && now.status - was.status >= 0.4 ? '<li class="yes"><span>К вашему слову <b>прислушиваются больше</b></span></li>' : '',
    Math.abs(rep) >= 0.025 ? `<li class="${rep > 0 ? 'yes' : 'no'}"><span>${rep > 0 ? 'В деревне вас <b>хвалят</b>' : 'В деревне вас <b>осуждают</b>'}</span></li>` : '',
    ...moves.filter(m => !m.turn).map(who)].join('');
  return `<div class="cm-modal cm-dialogue sc-modal sg-end" role="status"><span class="cm-kicker">Вы решили: ${esc(label.replace(/ \([^()]*\)$/, '').replace(/^«([^«»]*)»$/, '$1'))}</span><p class="sg-out">${esc(text)}</p>${vote ? vote.html : ''}${chips ? `<ul class="sg-chips"${vote ? ` style="--at:${vote.end + 0.6}s;animation:muRise .6s ease-out var(--at) both"` : ''}>${chips}</ul>` : ''}<button type="button" class="sg-next" data-came-next style="--sg:${Math.round(3800 + text.length * 45 + moves.length * 700) + (vote ? vote.ms : 0)}ms"><b>Дальше</b></button></div>`;
}
// the plaque: one line of what came of it, and the changes as small signs. It stops nothing and covers nobody's way
const CAME_MS = 4400;
function cameSoft(label, text, was, now, moves, goal) {
  const grain = now && was ? now.wealth - was.wealth : 0, rep = now && was ? now.rep - was.rep : 0, chip = (cls, html) => `<li class="${cls}">${html}</li>`;
  const li = [goal ? chip(goal.up ? 'yes' : 'no', `${goal.up ? '▲ ближе к цели' : '▼ дальше от цели'}`) : '', Math.abs(grain) >= 0.8 ? chip(grain > 0 ? 'yes' : 'no', `${grain > 0 ? '+' : '−'} ${esc(measW(Math.abs(grain)))} зерна`) : '',
    ...moves.filter(m => m.d).slice(0, 4).map(m => chip(m.d > 0 ? 'yes' : 'no', `${m.d > 0 ? '▲' : '▼'} <b>${esc(m.name)}</b> ${esc(m.turn ? m.text : m.d > 0 ? 'верит вам больше' : 'верит вам меньше')}`)), Math.abs(rep) >= 0.025 ? chip(rep > 0 ? 'yes' : 'no', rep > 0 ? '▲ в деревне вас хвалят' : '▼ в деревне вас осуждают') : ''].join('');
  let el = $('cameSoft'); if (!el) {
    const st = document.createElement('style'); st.textContent = CAME_CSS; document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'cameSoft'; el.className = 'came-soft'; el.setAttribute('role', 'status'); document.body.appendChild(el);
    /* the plaque often comes up under a mouse that has just answered and rests there: only one that moves over it holds it */ el.addEventListener('pointermove', ev => { const Q = CAME.soft; if (!Q || ev.pointerType !== 'mouse') return; if (!Q.m) Q.m = [ev.clientX, ev.clientY]; else if (Math.hypot(ev.clientX - Q.m[0], ev.clientY - Q.m[1]) > 3) Q.hold = true; }); el.addEventListener('pointerleave', () => { if (CAME.soft && CAME.soft.hold) { CAME.soft.hold = false; CAME.soft.left = Math.max(CAME.soft.left, 1200); } });
    el.addEventListener('click', cameGone);
  }
  el.innerHTML = `<small>${esc(label.replace(/ \([^()]*\)$/, '').replace(/^«([^«»]*)»$/, '$1'))}</small><p>${esc(text)}</p>${li ? `<ul>${li}</ul>` : ''}`; el.hidden = false; el.classList.remove('is-in'); void el.offsetWidth; el.classList.add('is-in');
  if (CAME.soft) clearInterval(CAME.soft.run); const ms = Math.min(5200, CAME_MS + li.length * 0.6), Q = CAME.soft = { text, day: S.tick, left: ms, full: ms, hold: false, under: false, at: performance.now(), run: 0 }; CAME.light++; cameUnder();
  Q.run = setInterval(() => { const t = performance.now(), d = Math.min(1000, t - Q.at); Q.at = t; if (CAME.soft !== Q) { clearInterval(Q.run); return; } if (!Q.hold && !Q.under && !document.hidden) Q.left -= d; if (Q.left <= 0) cameGone(); }, 120);
  winSound(moves.some(m => m.d < 0) && !moves.some(m => m.d > 0) ? 'no' : 'yes');
}
function cameGone() { const Q = CAME.soft, el = $('cameSoft'); if (Q) clearInterval(Q.run); CAME.soft = null; if (el) { el.hidden = true; el.classList.remove('is-in'); } }
// A window in the middle of the screen (the season's work, a great scene, the page of the year) opens right after an answer, and
// the plaque lay over the hero's name in it. Now the window comes first: the plaque steps aside the same moment and its time
// stands still. If it has hardly been seen it comes back when the window closes; if it has been read, it does not
const CAME_READ = 1600; // ms on the screen after which it counts as read
const cameCentral = () => { const box = $('focus'); return !!box && !box.hidden && !box.classList.contains('dock-side'); };
function cameUnder() {
  const Q = CAME.soft, el = $('cameSoft'); if (!Q || !el) return;
  if (cameCentral()) { if (Q.under) return; if (Q.full - Q.left >= CAME_READ) { cameGone(); return; } Q.under = true; el.hidden = true; el.classList.remove('is-in'); }
  else if (Q.under) { if (S.tick - Q.day > 3) { cameGone(); return; } Q.under = false; Q.at = performance.now(); Q.left = Math.max(Q.left, 2600); el.hidden = false; el.classList.add('is-in'); }
}
new MutationObserver(cameUnder).observe($('focus'), { attributes: true, attributeFilter: ['hidden', 'class'] });
const CAME_CSS = `.came-soft{position:fixed;z-index:96;top:78px;left:50%;translate:-50% 0;width:min(440px,calc(100vw - 24px));box-sizing:border-box;padding:11px 16px 12px;border-radius:13px;border:1px solid rgba(120,96,56,.4);background:var(--p2,#fbf5e6);color:#2c241b;box-shadow:0 8px 28px rgba(10,8,4,.32);cursor:pointer}
.came-soft[hidden]{display:none}.came-soft.is-in{animation:cameIn .32s ease-out}@keyframes cameIn{from{opacity:0;transform:translateY(-10px)}}.came-soft small{display:block;font:500 13px/1.3 Inter,system-ui,sans-serif;color:#6b5a40}.came-soft p{margin:3px 0 0;font:500 17px/1.36 "Source Serif 4",Georgia,serif}
.came-soft ul{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:5px 7px}.came-soft li{padding:3px 9px;border-radius:8px;background:rgba(255,255,255,.62);font:500 13.5px/1.35 Inter,system-ui,sans-serif}.came-soft li.yes{color:#2c6a42}.came-soft li.no{color:#96361f}
body.stage-soft .came-soft{left:auto;right:16px;translate:none;width:min(360px,34vw)}body.stage-on.stage-soft :is(#campHud,.hud-chrome){visibility:visible!important;pointer-events:auto!important}body:is(.winter-on,.woo-town,.sea-on,.title-screen) .came-soft{display:none}
@media (max-width:820px){.came-soft{top:max(64px,calc(env(safe-area-inset-top) + 58px));padding:9px 13px 10px}.came-soft p{font-size:16px}}@media (prefers-reduced-motion:reduce){.came-soft.is-in{animation:none}}`;
// the answer goes to the world: remember how things stood
function cameAsk(x, label, aside) { CAME.wait = CAME_PLAIN.test(x.k) || x.k === 'scene' && (sceneForAsk(x) || {}).key === 'mut.go' ? null : { k: x.k, title: x.title, label, aside, t: S.tick, ids: stageCast(x), was: cameLook(stageCast(x)) }; }
// answered on an open card, the time running: the night passes at once, as on the stage, and the plaque (or the card of a
// turn of life) says what came of it. false: he holds the time himself or goes back to the council — then the line in the bar tells it when the day comes
function cameNow() {
  if (!CAME.wait || CAME.wait.aside || heldByPlayer || CHOICE.back) return false;
  CAME.step = true; if (mainRunner.busy) mainRunner.reset();
  mainRunner.advance(1, () => { if (!CAME.step) return; const shown = cameTick(); CAME.step = false; if (shown) return; $('focus').hidden = true; dayAdvanced(true); if (!stopForChoice()) resumeTime(); heroGuideRender(true); });
  return true;
}
// the world has answered (49-choice, before any other card): true — the card of a turn of life is on screen and holds the time
function cameTick() {
  if (CAME.open && ($('focus').hidden || !$('focus').querySelector('[data-came-next]'))) CAME.open = false;
  if (CAME.open) return true;
  const w = CAME.wait; if (!w || !heroOn()) return false;
  const last = SIM.heroAsks(S).last;
  if (!last || last.t === CHOICE.saidT || last.title !== w.title || last.t < w.t) { if (S.tick - w.t > 5) CAME.wait = null; return false; }
  if (!CAME.step && !$('focus').hidden || focusEv) return false; // he is reading something: the line in the bar tells it (cameLine)
  const soft = !last.turn || w.aside || heldByPlayer; CAME.wait = null; CHOICE.saidT = last.t;
  if (w.k === 'wed') { const e = SIM.eventById(S, S._a.get(S.hero.id).marryEv); if (e && S.tick - e.t < 3) STG.wed = `${S.seed}:${e.id}`; } // he is told of his wedding here: no second card (49-life)
  if (soft) { const now = cameLook(w.ids); cameSoft(w.label, choiceSaid(last), w.was, now, cameMoves(w.was, now), last.goal); return false; } // the days run on
  cameGone(); CAME.open = true; CAME.hard++;
  playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
  const now = cameLook(w.ids), moves = cameMoves(w.was, now), box = $('focus');
  box.style.setProperty('--c', C.slate); box.classList.remove('dock-side'); box.classList.add('cm-wide'); box.innerHTML = cameHtml(w.label, choiceSaid(last), w.was, now, moves, last.goal); box.hidden = false; box.scrollTop = 0;
  winSound(moves.some(m => m.d < 0) && !moves.some(m => m.d > 0) ? 'no' : 'yes');
  box.querySelector('.sg-next').addEventListener('animationend', cameDone, { once: true });
  return true;
}
// the same in a line, for an answer given aside or on a pause
function cameLine(last) {
  const w = CAME.wait; if (!w || last.title !== w.title) return '';
  CAME.wait = null; if (last.goal) return ` ${last.goal.txt[0].toUpperCase()}${last.goal.txt.slice(1)}.`; const m = cameMoves(w.was, cameLook(w.ids))[0]; return m ? ` ${m.name} ${m.text}.` : '';
}
function cameDone() {
  if (!CAME.open) return; CAME.open = false; const box = $('focus'); if (box.querySelector('[data-came-next]')) { box.hidden = true; box.classList.remove('cm-wide'); }
  dayAdvanced(true); if (!stopForChoice()) resumeTime(); heroGuideRender(true);
}
document.addEventListener('click', ev => { if (CAME.open && ev.target.closest && ev.target.closest('[data-came-next]')) cameDone(); });
// tools/stage-check.mjs: is the card open, what is waited for, and the words for a change of mind
window.__labCame = { open: () => CAME.open, soft: () => CAME.soft && { text: CAME.soft.text, day: CAME.soft.day, left: CAME.soft.left, hold: CAME.soft.hold, under: CAME.soft.under }, count: () => ({ hard: CAME.hard, light: CAME.light }), wait: () => CAME.wait && { title: CAME.wait.title, aside: CAME.wait.aside }, phrase: (a, b, f, d) => camePhrase({ label: a, f }, { label: b, f }, d) };
