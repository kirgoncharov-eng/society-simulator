/* ---------- Решать вам: развилки жизни героя (движок — src/engine/58-choice.js, модель m81) ---------- */
// The world no longer chooses for the hero: when a rule would marry him, take him into a retinue, turn his faith, put him
// up as a lodger, pledge his land, or bring a neighbour to his door, the engine asks (SIM.heroAsks). The page stops time
// on every new question and shows it as a card: why it comes, what each answer costs. The answer goes through the
// day-boundary queue (order «answer»). What came of it is greeted in the goal bar.
const CHOICE = { shown: new Set(), lastCall: new Set(), sent: new Set(), said: new Map(), saidT: null, open: null, keep: true }; // keep: КМ8, the player's last word on «keep to it»
// Разбор 6: an answer can be lost — the world in the worker is put back to the page's snapshot (mainRunner.reset, when a
// card opens while a step is under way) and the queue of orders goes with it. The question then comes back with the
// same id, and «sent» swallowed every later click: a boundary dispute came back a hundred times in four years. So an
// answer the world has not taken within two days, and that waits in no queue, is sent again once; failing that, the
// question is the player's again.
function choiceLost() {
  if (!CHOICE.said.size) return;
  const open = new Map(choiceAsks().map(x => [x.id, x])), drafts = S.dayIntents || [];
  for (const [id, s] of [...CHOICE.said]) {
    const x = open.get(id);
    if (!x) { CHOICE.said.delete(id); continue; }
    if (x.k !== s.k || x.title !== s.title) { CHOICE.said.delete(id); CHOICE.sent.delete(id); continue; } // another question under the old id
    if (S.tick - s.t < 2 || drafts.some(d => d.status === 'draft' && d.kind === 'answer' && d.args?.ask === id)) continue;
    CHOICE.said.delete(id);
    if (s.again) { CHOICE.sent.delete(id); continue; }
    CHOICE.said.set(id, { ...s, t: S.tick, again: true });
    heroOrder('answer', s.args, s.label).then(ok => { if (!ok) { CHOICE.said.delete(id); CHOICE.sent.delete(id); } });
  }
}
const ASK_ICON = { kid: '☙', wed: '❦', retainer: '⚔', faith: '✶', lodge: '⌂', pledge: '⚖', ryadIn: '⚖', feud: '✠', scene: '✦' };

function choiceAsks() { return heroOn() && typeof SIM.heroAsks === 'function' ? SIM.heroAsks(S).asks : []; }
function resetChoiceUi() {
  CHOICE.shown.clear(); CHOICE.lastCall.clear(); CHOICE.sent.clear(); CHOICE.said.clear();
  CHOICE.open = CHOICE.saidT = CHOICE.snap = null; CHOICE.ff = false;
  if (typeof resetDaylifeUi === 'function') resetDaylifeUi();
  if (typeof resetChancesUi === 'function') resetChancesUi();
  if (typeof resetChronicleUi === 'function') resetChronicleUi();
  if (typeof resetBusinessUi === 'function') resetBusinessUi();
  if (typeof resetTalesUi === 'function') resetTalesUi();
}
function choiceWaiting() {
  choiceLost();
  const drafts = S.dayIntents || [];
  return choiceAsks().filter(x => !CHOICE.sent.has(x.id) &&
    !drafts.some(d => d.status === 'draft' && d.kind === 'answer' && d.args?.ask === x.id));
}
function choiceCard(x) {
  playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
  CHOICE.shown.add(x.id); CHOICE.open = x.id;
  const box = $('focus'); box.style.setProperty('--c', C.slate);
  box.classList.toggle('dock-side', x.k === 'place'); // КМ9.2: the places on the map stay in view
  if (x.k === 'place' && typeof placeLook === 'function') placeLook(x);
  if (x.k === 'scene' && typeof sceneOnCardOpen === 'function') sceneOnCardOpen(x);
  const days = x.left, def = ((x.opts.find(o => o[0] === x.def) || [])[1] || '').replace(/^«([^«»]*)»$/, '$1');
  const who = x.who != null && S._a.get(x.who);
  const sceneCtx = x.k === 'scene' && typeof sceneCardContextHtml === 'function' ? sceneCardContextHtml(x) : '';
  const deadLine = x.urgent && days <= 1
    ? `Нужно решить сейчас; иначе на рассвете: «${esc(def)}».`
    : `Мир не ждёт: если не решите за ${esc(dayWord(days))}, будет так: «${esc(def)}».`;
  const taleEy = typeof taleEyebrowHtml === 'function' ? taleEyebrowHtml(x) : '';
  box.innerHTML = `${taleEy}<em>${ASK_ICON[x.k] || '◆'} ${x.k === 'scene' ? 'Сцена' : x.urgent ? 'Срочно · прямо сейчас' : 'Решать вам'}</em><strong>${esc(x.title)}</strong>
    ${x.about ? `<p>${esc(x.about)}</p>` : ''}
    ${sceneCtx}
    ${x.why && x.why.length ? `<ul class="choice-why">${x.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
    ${x.k === 'season' ? keepBox() : ''}
    <div class="hero-picks choice-opts">${x.opts.map(([k, label, then]) => `<button type="button" class="hero-pick${k === x.def ? ' def' : ''}" data-ask-opt="${x.id}:${k}"><b>${esc(label)}</b><span>${esc(then)}</span></button>`).join('')}</div>
    <p class="who">${deadLine}${who ? ` <button type="button" class="evlink" data-person="${who.id}">Кто ${sexW(who, 'он', 'она')}?</button>` : ''}</p>
    <div class="acts"><button type="button" id="go">Подумать потом</button></div>`;
  box.hidden = false;
  $('go').onclick = () => { box.hidden = true; CHOICE.open = null; heroGuideRender(true); if (typeof daylifeTick === 'function') daylifeTick(); if (typeof chancesTick === 'function') chancesTick(); if (typeof chronicleTick === 'function') chronicleTick(); };
}
// КМ8: keep to the chosen work, and be called back only when something changes
function keepBox() {
  return `<label class="choice-keep"><input type="checkbox" id="askKeep"${CHOICE.keep ? ' checked' : ''}> <span><b>Держаться этого дела</b> и не спрашивать каждый сезон. Позовём, когда что-то изменится: дело кончится, запас станет меньше 3 мер, в деревню придёт беда или изменится ваше место в ней.</span></label>`;
}
function dayWord(n) { n = Math.max(1, Math.round(n)); return `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 'дня' : 'дней'}`; }
// Present the actual question before milestone/year cards and before another frame advances.
// СХ.3: a question aside (x.side) does not stop time; the council of the season does — with the season's work, or alone
// when its day has come and something waits for it
function stopForChoice(id) {
  if (seaTick()) return true; // the sea holds the time itself (49-sea)
  CHOICE.back = CHOICE.ran = false;
  const w = choiceWaiting();
  let x = w.find(y => !y.side && (id == null ? !CHOICE.shown.has(y.id) : y.id === id)); // aside: only «Подробнее» opens it
  // While fast-forwarding («До следующей сцены»), do not let an open side letter expire silently behind the player's back
  // … and a scene is what the button promises: the fast run stops at it even if it could wait aside
  if (!x && id == null && CHOICE.ff) {
    x = w.find(y => y.side && !CHOICE.shown.has(y.id) && (y.k === 'scene' || y.council == null && y.left <= 1));
  }
  // a question put off comes back once, on its last day: a wedding or a call to war is not settled behind the player's back
  // (in the fast run a scene put off, too: the button promises scenes, and two of them once ended without a word from the
  // player. At the even pace it waits in «На уме» and stops nothing: with a stop for each, ten minutes had twelve of them)
  if (!x && id == null) { x = w.find(y => y.left <= 1 && !CHOICE.lastCall.has(y.id) && (y.side ? CHOICE.ff && y.k === 'scene' && !councilDue(w) : CHOICE.shown.has(y.id))); if (x) CHOICE.lastCall.add(x.id); }
  if (!x && !councilDue(w)) return false;
  if (x && x.left <= 1) CHOICE.lastCall.add(x.id); // this is its last day already: put off, it does not come straight back
  focusEv = null;
  if (x && x.k !== 'season') choiceCard(x);
  else councilCard(x || null);
  ffTick(); heroGuideRender(true);
  return true;
}
// how many days may pass at once: up to the last day of the nearest question that still has a stop to make
function choiceDeadline() {
  let d = CHOICE.ff && heroOn() && typeof winCampSoon === 'function' ? Math.min(30, winCampSoon()) : 30;
  if (CHOICE.ff && typeof LIFE !== 'undefined' && LIFE.q.some(([, t]) => S.tick - t < 2)) return 1; // his own wedding was at noon: its card opens tomorrow, not in a month
  for (const x of heroOn() ? choiceWaiting() : []) if (x.left > 1 && (x.side ? CHOICE.ff && (x.k === 'scene' ? !CHOICE.lastCall.has(x.id) : x.council == null && !CHOICE.shown.has(x.id)) : !CHOICE.lastCall.has(x.id))) d = Math.min(d, Math.ceil(x.left) - 1);
  return Math.max(1, d);
}
/* ----- СХ.3 «Совет сезона» ----- */
const sideAsks = (w = choiceWaiting()) => w.filter(x => x.side);
// «Меньше остановок»: the council alone (the season's work goes on) stops time only for a weighty matter — a call to the
// retinue, the village's faith — or for two at once; one lodger at the door stays aside till his days run out
const COUNCIL_HEAVY = new Set(['retainer', 'faith']);
function councilDue(w) {
  const due = sideAsks(w).filter(x => x.council != null && x.council <= S.tick && x.council > (CHOICE.councilDone ?? -1));
  return due.length > 1 || due.some(x => COUNCIL_HEAVY.has(x.k));
}
function sideOptsHtml(x) {
  return x.opts.map(([k, label]) => `<button type="button" class="ca-opt${k === x.def ? ' is-def' : ''}" data-ask-opt="${x.id}:${k}">${esc(label)}</button>`).join('');
}
function sideRowHtml(x) {
  if (x.k === 'scene') return askLineHtml(x, true); // a scene is read before it is answered
  const left = Math.max(1, Math.round(x.left));
  return `<div class="ca-row" data-ask-row="${x.id}"><div class="ca-head"><b>${esc(x.title)}</b><span class="ca-left" title="Не решите — будет «${esc((x.opts.find(o => o[0] === x.def) || [])[1] || '')}»">${x.council != null && x.council > S.tick ? 'до совета' : `ещё ${esc(dayWord(left))}`}</span></div>
    ${x.why && x.why[0] ? `<p class="ca-why">${esc(x.why[0])}</p>` : ''}
    <div class="ca-opts">${sideOptsHtml(x)}<button type="button" class="ca-more" data-ask-open="${x.id}">Подробнее</button></div></div>`;
}
// the council: the season's work (if the season asks it) and everything that waits, on one screen; one stop
function councilCard(x) {
  CHOICE.councilDone = S.tick;
  const rest = sideAsks();
  if (x) choiceCard(x);
  else {
    playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
    CHOICE.open = null;
    const box = $('focus'); box.style.setProperty('--c', C.slate);
    box.classList.remove('dock-side'); box.classList.add('cm-wide');
    box.innerHTML = `<div class="cm-modal"><div class="cm-eyebrow">Совет сезона · ${esc(SIM.date(S.tick, S.climate))}</div>
      <h3 class="cm-h3">Что ждёт вашего слова</h3>
      <div class="cm-foot"><span>Не решите сейчас — останется сбоку до своего срока.</span></div></div>`;
    box.hidden = false;
  }
  const box = $('focus'), modal = box.querySelector('.cm-modal') || box;
  if (rest.length) {
    const sec = document.createElement('div');
    sec.className = 'cm-council';
    sec.innerHTML = `<span class="cm-kicker">Ждут вашего слова · ${rest.length}</span>${rest.map(sideRowHtml).join('')}`;
    const foot = modal.querySelector('.cm-foot');
    modal.insertBefore(sec, foot || null);
  }
  const go = document.createElement('button');
  go.type = 'button'; go.className = 'cm-btn-primary cm-council-go'; go.textContent = x ? 'Остальное — потом' : goWord();
  if (!x || rest.length) (modal.querySelector('.cm-foot') || modal).appendChild(go);
  go.onclick = () => { box.hidden = true; box.classList.remove('cm-wide'); CHOICE.open = null; resumeTime(); heroGuideRender(true); };
}
// the questions aside, answered without stopping time: the one with the least time left in full, the rest a line each
// (49-now gives them their place). «Решить позже» puts a question here too: it opens its card again.
function askLineHtml(x, main) {
  return `<div class="ca-line${main ? ' is-main' : ''}" data-ask-row="${x.id}"><span class="ca-head"><b>${esc(x.title)}</b><span class="ca-left">${x.council != null && x.council > S.tick ? 'до совета' : `ещё ${dayWord(x.left)}`}</span></span>
    ${main && x.why && x.why[0] ? `<p class="ca-why">${esc(x.why[0])}</p>` : ''}<button type="button" class="ca-more" data-ask-open="${x.id}">${main ? 'Открыть и решить' : 'Открыть'}</button></div>`;
}
function sideAsksRender() {
  let el = $('campAsks');
  // while the council is on screen it already lists these asks: no second copy at the side
  // (a closed council leaves its page in the hidden box: what waits was not shown at all till some other card came)
  const inCouncil = !!document.querySelector('#focus:not([hidden]) .cm-council');
  const show = heroOn() && !titleActiveNow() && !inCouncil;
  const w = show ? choiceWaiting().filter(x => x.side || (CHOICE.shown.has(x.id) && CHOICE.open !== x.id)).sort((x, y) => x.left - y.left || x.id - y.id) : [];
  const key = w.map(x => `${x.id}:${Math.round(x.left)}:${x.council != null && x.council > S.tick}`).join(',');
  if (el && el.dataset.key === key) return;
  if (!el) {
    if (!w.length) return;
    el = document.createElement('div'); el.id = 'campAsks'; el.className = 'camp-asks'; el.setAttribute('aria-label', 'Ждут вашего слова');
    document.body.appendChild(el);
  }
  el.dataset.key = key; el.dataset.ids = w.map(x => x.id).join(','); el.dataset.urg = w.some(x => x.left <= 2) ? '1' : '';
  el.hidden = !w.length;
  el.innerHTML = w.length ? `<button type="button" class="now-x" data-now-fold aria-label="Свернуть" title="Свернуть: вопрос подождёт до своего срока">−</button><em>Ждёт вашего слова</em>${w[0].side ? sideRowHtml(w[0]) : askLineHtml(w[0], true)}${w.length > 1 ? `<em class="ca-rest">Ещё ${w.length - 1}</em>${w.slice(1).map(x => askLineHtml(x)).join('')}` : ''}` : '';
  nowTick();
}
const titleActiveNow = () => document.body.classList.contains('title-screen');
// Итоговый разбор: a question card the world has already settled (its days ran out, the hero died, the village changed)
// stayed on screen, and its buttons did nothing — a chief's «Сколько рук на новое поле?» for 320 days. It goes away,
// and the goal bar says what the rule decided.
function choiceSaid(last) {
  const t = (last.txt || '').trim(), said = t ? t[0].toUpperCase() + t.slice(1).replace(/[.]$/, '') + '.' : `Вы решили: ${last.label ? last.label[0].toLowerCase() + last.label.slice(1) : 'подождать'}.`;
  return last.late ? `Вы не успели ответить, и решилось без вас. ${t ? said : `Вышло так: «${last.label}».`}` : said;
}
// a question opened from the council goes back to the council while something still waits there
function choiceBack() {
  if (!CHOICE.back) return false;
  CHOICE.back = false;
  const w = choiceWaiting(), s = w.find(y => y.k === 'season' && !y.side);
  if (!s && !sideAsks(w).length) return false;
  councilCard(s || null);
  return true;
}
// a card the player opened on the run and put off gives the time back (ИВ3); its own «×» has already closed it
document.addEventListener('click', ev => {
  if (!(CHOICE.ran || CHOICE.back) || !(ev.target.closest && ev.target.closest('#go,[data-cm-close]')) || !$('focus').hidden) return;
  const ran = CHOICE.ran; CHOICE.ran = false;
  if (!choiceBack() && ran) resumeTime();
});
// the screen of a question closed by something other than its own buttons. «Esc», or an event left for the map or a person:
// the question waits in «На уме» (it used to vanish from there too, and no news of the family could open after it). An event
// opened over a question and closed with its button gives the question back
function choiceUnder(back) {
  const id = CHOICE.open; if (id == null) return false;
  const x = back && choiceWaiting().find(y => y.id === id); if (!x) { choiceAside(); return false; }
  if (x.k === 'season') councilCard(x); else choiceCard(x);
  return true;
}
function choiceStale() {
  if (CHOICE.open == null || $('focus').hidden) return false;
  if (choiceAsks().some(y => y.id === CHOICE.open)) return false;
  choiceAside();
  return true;
}
// «Подумать потом» for whatever card is open: the question waits aside with its days (the player's time buttons do this
// too: «Идти» or «До следующей сцены» over an open card ran the clock under it — итоговый разбор)
function choiceAside() {
  if (CHOICE.open == null) return false;
  const box = $('focus'); box.hidden = true; box.classList.remove('cm-wide', 'dock-side');
  CHOICE.open = null;
  if (typeof heroGuideRender === 'function') heroGuideRender(true);
  if (typeof daylifeTick === 'function') daylifeTick();
  if (typeof chancesTick === 'function') chancesTick();
  if (typeof chronicleTick === 'function') chronicleTick();
  sideAsksRender(); // on a pause no day comes to draw it
  return true;
}
// Фаза А: a page of the family the month has no place for (58-chronicler paceTell) comes as a letter: read it now, later or never
function lifeSoft() {
  const P = SIM.heroPace(S); if (!P || !P.soft.length) return; lifeTick();
  LIFE.q = LIFE.q.filter(([id]) => {
    if (!P.soft.includes(id)) return true; const e = visibleEvent(id); if (!e) return true;
    campNote(`<em>Ваша жизнь · ${esc(eventDate(e))}</em><p>${esc(e.id < 0 && e.you ? e.you : e.text)}</p><button type="button" class="cn-more" data-life-read="${e.id}">Прочитать</button>`, 14000);
    return false;
  });
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-life-read]'); if (!b || !S || !heroOn()) return; const e = visibleEvent(+b.dataset.lifeRead); if (e) { noteDone(); lifeCard(e); } });
function choiceTick() {
  if (!heroOn()) { yearTick(); return; }
  if (seaTick()) return;
  choiceStale();
  if (cameTick()) return; // what came of the last answer, before the next question (49-came)
  if ($('focus').hidden && !focusEv && stopForChoice()) return;
  if ($('focus').hidden && !focusEv && CHOICE.open == null && typeof lifeStop === 'function') { lifeSoft(); if (lifeStop()) return; } // ИВ1
  yearTick();
  ffTick();
  sideAsksRender();
  if (S && CHOICE.rivalT !== S.tick) { CHOICE.rivalT = S.tick; rivalTick(); if (typeof findTick === 'function') findTick(); if (typeof unionTick === 'function') unionTick(); }
  if (typeof sceneTick === 'function') sceneTick();
  const last = SIM.heroAsks(S).last;
  if (last && last.t !== CHOICE.saidT) {
    CHOICE.saidT = last.t;
    if (S.tick - last.t < 3) {
      const goneSc = last.k === 'scene' && typeof sceneHeroView === 'function' && (sceneHeroView()?.done || []).find(sc => sc.st === 'gone' && sc.ask === last.id);
      GUIDE.toast = goneSc ? `не случилось: ${goneSc.why}` : choiceSaid(last) + cameLine(last);
      GUIDE.toastAt = S.tick; heroGuideRender(true);
    }
  }
}
// the goal bar names the questions still open
function choiceBar() {
  const w = choiceWaiting(); if (!w.length) return '';
  return `<p class="hg-ask">${w.map(x => `<button type="button" class="main" data-ask-open="${x.id}">${ASK_ICON[x.k] || '◆'} Решить: ${esc(x.title)}</button>`).join('')}</p>`;
}
// by the measure of the island: ninety-nine in a hundred stand between -0.5 and 0.13 (a near-zero is «nothing special», not a whisper)
const heroRepWord = r => (r <= -0.3 ? 'о вас дурная слава' : r <= -0.06 ? 'о вас шепчутся' : r < 0.06 ? 'о вас говорят как обо всех' : r < 0.2 ? 'о вас говорят хорошее' : 'о вас добрая слава');
const HERO_ST = ['вас не замечают', 'вес как у всех', 'к вашему слову прислушиваются', 'вы из первых людей'];
// who is his friend and who his foe: a tie is felt from either side (he may not know it himself yet, but the card has just
// told the player «Реор теперь ваша подруга»), and a foe on one side is no friend
const TIE_GOOD = ['friend', 'sworn', 'love', 'debt', 'mentor', 'pupil'], TIE_BAD = ['enemy', 'rival'];
function heroTies(a) {
  const f = [], e = [];
  for (const m of S.agents) if (m !== a) {
    const k = [a.bonds && a.bonds[m.id], m.bonds && m.bonds[a.id]].filter(Boolean).map(b => b[0]);
    if (k.some(q => TIE_BAD.includes(q))) e.push(m); else if (k.some(q => TIE_GOOD.includes(q))) f.push(m);
  }
  return { friends: f, foes: e };
}
// what people think of the hero: the counts a player can move with his answers
function heroStanding(a) {
  const T = heroTies(a), names = L => (L.length ? `: ${L.slice(0, 8).map(m => m.name).join(', ')}` : '');
  const rep = heroRepWord(a.rep || 0), st = HERO_ST[Math.min(3, Math.floor(a.status / (a.status + 10) * 4))];
  return `<p class="hero-stand"><span title="Что о вас говорят соседи. Растёт, когда вы держите слово, помогаете и судите честно. От этого зависят голоса на сходе, сватовство и удача в разговорах">${esc(rep)}</span> · <span title="Вес в деревне: растёт делом, щедростью и должностью">${esc(st)}</span> · <span title="Друзья, побратимы, любимые${esc(names(T.friends))}">друзей ${T.friends.length}</span> · <span title="Враги и соперники${esc(names(T.foes))}">врагов ${T.foes.length}</span></p>`;
}
document.addEventListener('click', async ev => {
  const t = ev.target.closest && ev.target.closest('[data-ask-opt],[data-ask-open]');
  if (!t || !S || !heroOn()) return;
  if (t.dataset.askOpen) {
    const x = choiceAsks().find(y => y.id === +t.dataset.askOpen); if (!x) return;
    if (seaAsideOpen(x)) return; // what the sea asks is seen on the shore (49-sea)
    CHOICE.back = !!t.closest('.cm-council'); CHOICE.ran = !CHOICE.back && playing; // whence the card was opened: there it returns
    choiceCard(x); return;
  }
  const [id, opt] = t.dataset.askOpt.split(':'), x = choiceAsks().find(y => y.id === +id);
  if (!x) { if (CHOICE.open === +id) { choiceAside(); resumeTime(); } return; }
  if (CHOICE.sent.has(x.id)) return;
  const label = (x.opts.find(o => o[0] === opt) || [])[1] || opt;
  // СХ.3: an answer from the list aside does not touch the clock; an answer in the council keeps the council open
  const aside = !!t.closest('#campAsks'), council = !aside && !!$('focus').querySelector('.cm-council');
  const kb = x.k === 'season' && $('askKeep'), keep = kb ? kb.checked : undefined;
  if (kb) CHOICE.keep = keep;
  CHOICE.sent.add(x.id); CHOICE.open = null; if (!aside && !council) stageSent(x.id);
  if (aside) { for (const b of t.closest('.ca-row').querySelectorAll('button')) b.disabled = true; }
  else if (council && x.side) { for (const b of t.closest('.ca-row').querySelectorAll('button')) b.disabled = true; }
  else for (const b of $('focus').querySelectorAll('button')) b.disabled = true;
  const args = keep === undefined ? { ask: x.id, opt } : { ask: x.id, opt, keep }, said = keep ? `${label} — и держаться этого` : label;
  const queued = await heroOrder('answer', args, said);
  if (queued) CHOICE.said.set(x.id, { t: S.tick, args, label: said, k: x.k, title: x.title });
  if (!queued) {
    CHOICE.sent.delete(x.id); stageSent(x.id, false);
    choiceCard(x);
    const note = document.createElement('p'); note.className = 'who';
    note.textContent = 'Ответ не записался. Попробуйте ещё раз.';
    $('focus').append(note);
    return;
  }
  if (!aside && !council && stageOutcome(x, label)) return; // it was played in the village: there it also ends (49-stage)
  cameAsk(x, label, aside || council); // elsewhere the card of the outcome opens by itself (49-came)
  if (cameNow()) return;
  if (typeof GUIDE !== 'undefined') {
    const paused = typeof heldByPlayer !== 'undefined' && heldByPlayer;
    GUIDE.toast = paused
      ? `Записано: «${label}» — нажмите «Идти», чтобы наступил рассвет`
      : `Записано: «${label}» · исполнится на рассвете`;
    GUIDE.toastAt = S.tick;
  }
  if (aside) { sideAsksRender(); heroGuideRender(true); return; }
  if (council) {
    const row = $('focus').querySelector(`[data-ask-row="${x.id}"]`);
    if (row) { row.classList.add('done'); row.querySelector('.ca-opts').innerHTML = `<span class="ca-said">✓ ${esc(label)}</span>`; }
    // what is answered on this page keeps it open; a scene that only invites waits aside, under «Решить», and holds no time
    const more = sideAsks().some(y => y.k !== 'scene' && !CHOICE.sent.has(y.id));
    // the last of the small matters is answered, but the season's own question still stands on this page: it stays open
    const main = x.side && choiceWaiting().find(y => !y.side && !CHOICE.sent.has(y.id) && $('focus').querySelector(`[data-ask-opt^="${y.id}:"]`));
    if (main) CHOICE.open = main.id;
    if (x.side && (more || main)) return;
    if (!x.side && more) { councilCard(null); return; }
  }
  $('focus').hidden = true; sideAsksRender();
  if (choiceBack() || stopForChoice()) return;
  // The worker acknowledged the answer; only now can time advance (ИВ3: unless the player had paused it).
  resumeTime(); heroGuideRender(true);
});

/* ----- Замысел: дорога к власти. The meter of who stands with the hero, and the three orders that move it ----- */
function heroPowerHtml(a, g) {
  if (typeof SIM.heroPower !== 'function' || a.age < 18) return '';
  const P = SIM.heroPower(S);
  if (!P || !P.L) return P && P.leader ? `<div class="rel hero-power"><b>Вы — глава «${esc(g.name)}»</b><p class="note">Держите людей: недовольные уходят или ищут нового вождя. Дружина и порядок берегут от переворота, а слишком большая доля в общем хлебе — копит обиду.</p>${heroFallHtml(a)}${heroRivalHtml(a)}${heroPromisesHtml(a)}</div>` : '';
  const needN = Math.floor(P.need * P.of) + 1, pct = Math.min(100, Math.round(100 * P.frac / Math.max(0.01, P.need)));
  const names = P.sup.slice(0, 6).map(id => personBtn(id)).join(', ');
  // ИВ6: the feast and the challenge are on the leader's card (and the feast on the card of a waver): deeds are done to people
  const acts = P.canSplit ? heroTwoStep('split', 'Увести своих', 'Уйти с теми, кто за вас, и поставить свою деревню. Старая станет врагом') : '';
  return `<div class="rel hero-power"><b>Дорога к власти</b> <small class="note">во главе «${esc(g.name)}» — ${esc(P.Lname)}</small>
    <div class="hp-meter" title="Сколько людей встанут за вас против вождя"><i style="width:${pct}%"></i></div>
    <p class="note">За вас встанут ${P.n} из ${P.of}${names ? `: ${names}` : ''}. Чтобы взять власть, нужно ${needN}${P.rets ? ` — у вождя ${P.rets} в дружине, они за него` : ''}. Доверие растёт от пиров, от помощи в голод и честных рядов; падает от отказов и обид.</p>
    <p class="note hero-onpeople">Задать пир и выйти против вождя — в карточке вождя: ${personBtn(P.L)}. Помочь человеку или просить его поручиться — в его карточке: нажмите на имя.</p>
    ${acts ? `<div class="fbtn">${acts}</div>` : ''}${heroFallHtml(a)}${heroRivalHtml(a)}${heroGatheringHtml(a)}${heroPromisesHtml(a)}${heroFavorsHtml(a)}</div>`;
}
// КМ10.5: after the fall — what the hero chose, who rules now, what came of his works and his share
const FALL_OPT = { stay: 'вы остались при семье', friend: 'вы ушли к другу', lead: 'вы увели своих', back: 'вы готовите возвращение' };
function heroFallHtml(a) {
  const F = typeof SIM.heroFall === 'function' && SIM.heroFall(S);
  if (!F) return '';
  const yrs = Math.floor(F.t / 360), take = v => `${Math.round(v * 100)}%`;
  const lines = [];
  if (F.gone) lines.push(`«${F.gname}» больше нет.`);
  else if (F.nowYou) lines.push(`Вы снова во главе «${F.gname}».`);
  else if (F.now) lines.push(`В «${F.gname}» правит ${F.now}${F.now !== F.by ? ` (после ${F.by})` : ''}.`);
  if (F.ng) lines.push(`Ваша деревня — «${F.ng}».`);
  if (F.takeNow != null && !F.nowYou) lines.push(`Вы брали себе ${take(F.take)} общего урожая — ${F.now || 'новый глава'} берёт ${take(F.takeNow)}${F.takeNow > F.take + 0.03 ? ': людям стало тяжелее' : F.takeNow < F.take - 0.03 ? ': людям стало легче' : ''}.`);
  if (F.loyal != null) lines.push(F.loyal ? `Верны вам ${F.loyal}: они помнят, кто правил до переворота.` : 'Верных вам в деревне не осталось.');
  const stateCls = st => st === 'стоит' ? 'is-ok' : st === 'обветшал' ? 'is-warn' : 'is-bad';
  const works = F.yours.length ? `<div class="hf-subhead">Построено при вас</div><div class="hfall-grid">${F.yours.map(b => `<div class="hfall-work"><b>${esc(b.word)}</b><span>${b.year != null ? `${b.year}-й год · ` : ''}<em class="hfall-st ${stateCls(b.state)}">${esc(b.state)}</em></span></div>`).join('')}</div>` : '';
  const orders = F.orders.length ? `<div class="hf-subhead">Ваши распоряжения</div><ul class="favor-list">${F.orders.map(o => `<li>${esc(o.what)} — <i>${esc(o.word)}</i>${o.why ? `<span class="note"> — ${esc(o.why)}</span>` : ''}</li>`).join('')}</ul>` : '';
  const since = F.since.length ? `<p class="note hfall-since">При новом главе построено: ${esc(F.since.join(', '))}.</p>` : (F.gone || F.nowYou ? '' : '<p class="note hfall-since">При новом главе ничего общего пока не построено.</p>');
  return `<details class="hero-fall hfall-panel" open><summary><b>После власти</b> <span class="hf-count">${F.how === 'priest' ? 'низложены жрецом' : 'свергнуты'} в ${yrs}-м году${F.opt ? ` · ${FALL_OPT[F.opt]}` : ''}</span></summary>
    <div class="hf-body"><p class="hfall-lead">${esc(lines.join(' '))}</p>${works}${orders}${since}</div></details>`;
}
// КМ10.4: the pretender as the world sees him — whose yards he goes round, what they resent, what may still be done
const RIVAL_LVL = { far: 'пока далеко', near: 'близко', ready: 'людей хватает' };
function heroRivalHtml(a) {
  const R = typeof SIM.heroRival === 'function' && SIM.heroRival(S);
  if (!R) return '';
  if (R.quiet) return R.you ? `<p class="note hero-rival-quiet">Сейчас ${esc(R.why)}.</p>` : '';
  // «Против вас» (58-mut): the voices are counted in «Моё дело»; a second count here would only confuse
  if (R.meet != null) return `<p class="note hero-rival-quiet"><b>${personBtn(R.ch)} собирает людей против вас.</b> ${R.meet ? `Сход через ${R.meet} дн.` : 'Сход сегодня.'} Кто за кого — в «Моём деле».</p>`;
  const pct = Math.min(100, Math.round(100 * R.frac / Math.max(0.01, R.need)));
  const yard = y => `<li class="hr-yard">${personBtn(y.id)}${y.thin ? ' <span class="hr-thin">едва склоняется</span>' : ''}${y.why.length ? `<span class="note"> — ${esc(y.why.join('; '))}</span>` : ''}</li>`;
  const shown = R.yards.slice(0, 8), more = R.yards.length - shown.length;
  const can = (R.can || []).map(c => `<li class="hr-act">${esc(c.text.charAt(0).toUpperCase() + c.text.slice(1))}${c.k === 'share' ? `<div class="fbtn"><button type="button" data-hero-share="low">Малая доля</button><button type="button" data-hero-share="mid">Как заведено</button></div>` : ''}</li>`).join('');
  const head = R.you ? `Под вас копает ${personBtn(R.ch)}` : `${personBtn(R.ch)} метит на место ${esc(R.Lname)}`;
  return `<details class="hero-rival hr-panel rival-${R.level}" ${R.level !== 'far' ? 'open' : ''}><summary><b>Претендент: ${esc(R.name)}</b> <span class="hr-badge is-${R.level}">${R.n}/${R.needN} · ${R.cool ? 'ждёт' : RIVAL_LVL[R.level]}</span></summary>
    <div class="hf-body">
      <p class="hr-head">${head}.${R.motive.length ? ` <span class="note">${esc(R.motive.join('; ').replace(/^./, c => c.toUpperCase()))}.</span>` : ''}</p>
      <div class="hp-meter rival-meter" title="Сколько людей уже за претендента — против того, сколько нужно для переворота"><i style="width:${pct}%"></i></div>
      <p class="note">${R.cool ? `Деревня недавно выбирала вождя: ещё ${R.wait} нового искать не станет.${R.split ? ' Но увести своих претендент может и раньше.' : ''}` : R.level === 'ready' ? 'Людей у него уже хватает: переворот может случиться в любой месяц.' : R.level === 'near' ? `До переворота ему не хватает ${Math.max(1, R.needN - R.n)}.` : `Пока далеко: не хватает ${Math.max(1, R.needN - R.n)}.`}${R.rets ? ` В дружине ${R.you ? 'у вас' : `у ${esc(R.Lname)}`} ${R.rets} — они ${R.you ? 'за вас' : 'за главу'}.` : ''}${R.guard ? ' Обычай наследования бережёт власть рода.' : ''}${R.split ? ' Даже без переворота недовольные могут уйти с ним и поставить свою деревню.' : ''}${R.cool ? ` После недавнего переворота деревня ждёт ещё ${esc(dayWord(R.cool))}.` : ''}</p>
      ${R.yards.length ? `<div class="hf-subhead">Обходит дворы</div><ul class="hr-yards">${shown.map(yard).join('')}</ul>${more > 0 ? `<p class="note">и ещё ${more}</p>` : ''}` : '<p class="note">Пока никто не готов встать за него.</p>'}
      <p class="hr-griev"><b>На что ропщут:</b> ${esc(R.grievances)}</p>
      ${R.you ? (can ? `<div class="hf-subhead">Что ещё можно сделать</div><ul class="hr-acts">${can}</ul>` : '') : `<p class="note">${R.lean > 0 ? 'Вы и сами склоняетесь к нему.' : 'Вы — не с ним.'}</p>`}
      <p class="note">Переворота по счёту дней не бывает: пока за него меньше нужного, власть ${R.you ? 'ваша' : 'у главы'}.</p>
    </div></details>`;
}
// a letter when the pretender comes closer (the level rises): time does not stop
function rivalTick() {
  const R = heroOn() && typeof SIM.heroRival === 'function' ? SIM.heroRival(S) : null;
  const lvl = R && !R.quiet && !R.cool && R.meet == null ? R.level : null, key = lvl ? `${R.ch}:${lvl}` : '';
  const rank = { far: 0, near: 1, ready: 2 };
  if (key !== CHOICE.rival) {
    const old = CHOICE.rival ? CHOICE.rival.split(':') : null;
    CHOICE.rival = key;
    if (lvl && lvl !== 'far' && (!old || +old[0] !== R.ch || rank[lvl] > rank[old[1]]))
      campNote(`<em>Претендент · ${esc(SIM.date(S.tick))}</em><p><b>${esc(R.name)}</b> ${R.you ? 'копает под вас' : `метит на место ${esc(R.Lname)}`}: за него уже ${R.n} из ${R.of}, нужно ${R.needN}.${lvl === 'ready' ? ' Людей хватает — переворот может случиться в любой месяц.' : ''}</p><div class="fbtn"><button type="button" data-note-rival>Подробнее</button></div>`, 20000);
  }
}
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-note-rival]');
  if (!t) return;
  noteDone();
  if (typeof openHeroPane === 'function') openHeroPane();
});
// КМ10.3: the word given to the village — before the gathering a way to win people, after it the terms of the rule
const PROMISE_ST = { given: 'дано', kept: 'держите', broken: 'нарушено' };
function heroPromisesHtml(a) {
  const R = typeof SIM.heroPromises === 'function' && SIM.heroPromises(S);
  if (!R || (!R.list.length && !R.can.length)) return '';
  const names = ids => ids.map(id => S._a.get(id)).filter(Boolean).map(m => m.name).join(', ');
  const li = x => `<li><b>${esc(x.word.charAt(0).toUpperCase() + x.word.slice(1))}</b> <small class="prom-${x.st}">${PROMISE_ST[x.st]}</small>
    ${x.st === 'broken' ? `<br><small class="note">${esc(x.why)}${x.left.length ? `; ушли: ${esc(names(x.left))}` : ''}</small>` : x.n ? `<br><small class="note">за это слово: ${esc(names(x.backers))}${x.n > x.backers.length ? ` и ещё ${x.n - x.backers.length}` : ''}${R.chief ? ' — нарушите, и они отвернутся, а кто вовсе перестанет верить, уйдёт' : ''}</small>` : ''}</li>`;
  const btn = x => `<button type="button" data-hero-cmd="promise:${x.k}" title="Слово тронет ${x.n} ${x.n === 1 ? 'человека' : 'человек'}. Станете главой — с вас спросят">Обещать: ${esc(x.word)} (${x.n})</button>`;
  return `<details class="hero-prom" ${R.list.length ? 'open' : ''}><summary>${R.chief ? 'Ваше слово деревне' : 'Обещания сходу'} (${R.list.length})</summary>
    <p class="note">${R.chief ? 'Что вы обещали, пока шли к власти, — теперь условия вашей власти.' : `Обещание сходу привлекает тех, кому оно по душе. Станете главой — оно станет уговором: нарушите, и они отвернутся, а кто перестанет верить вовсе — уйдёт к соседям. Не больше ${R.max} обещаний.`}</p>
    ${R.list.length ? `<ul class="favor-list">${R.list.map(li).join('')}</ul>` : ''}${R.can.length ? `<div class="fbtn">${R.can.map(btn).join('')}</div>` : ''}</details>`;
}
// КМ10.2: the gathering with faces — who is for, who follows a voucher, who wavers and what sways him, who is against
const GATH_SIDE = { for: 'За вас', follow: 'Пойдут за поручителем', waver: 'Колеблются', against: 'Против', guard: 'Дружина вождя' };
function heroGatheringHtml(a) {
  const G = typeof SIM.heroGathering === 'function' && SIM.heroGathering(S);
  if (!G || !G.list.length) return '';
  const row = x => {
    const vb = x.canVouch && G.vouchLeft ? '<small class="gath-tag">может поручиться за вас</small>' : ''; // ИВ6: the ask is on his card
    return `<li>${personBtn(x.id)}${x.vouched ? ' <small class="gath-tag">ручается за вас</small>' : ''}${x.weight && !x.vouched && x.side !== 'guard' ? ' <small class="note">с весом</small>' : ''}
      ${x.why.length ? `<span class="note"> — ${esc(x.why.join('; '))}</span>` : ''}${x.sway ? `<br><small class="gath-sway">Что склонит: ${esc(x.sway)}</small>` : ''}${vb ? ` ${vb}` : ''}</li>`;
  };
  const groups = ['for', 'follow', 'waver', 'against', 'guard'].map(k => {
    const xs = G.list.filter(x => x.side === k); if (!xs.length) return '';
    return `<div class="gath-side gath-${k}"><b>${GATH_SIDE[k]} — ${xs.length}</b><ul>${xs.map(row).join('')}</ul></div>`;
  }).join('');
  return `<details class="hero-gath"><summary>Сход: кто как встанет (за вас ${G.n} из ${G.of}, нужно ${G.needN})</summary>
    <p class="note">${G.win ? 'Если выйти на сход сейчас, деревня пойдёт за вами.' : `Если выйти на сход сейчас, не хватит ${Math.max(1, G.needN - G.n)}.`} Колеблющиеся идут за теми, кому верят: человек с весом, который твёрдо за вас, может поручиться — тогда за ним пойдут и колеблющиеся. Поручителей не больше двух, слово держится полгода.</p>
    ${groups}</details>`;
}
// КМ10.1: those close to standing with the hero — what each one needs, and the deed that would win him
function heroFavorsHtml(a) {
  const F = typeof SIM.heroFavors === 'function' && SIM.heroFavors(S);
  if (!F || !F.list.length) return '';
  // ИВ6: the deed itself is on the person's card: the name opens it
  const row = x => `<li>${personBtn(x.id)} <small class="note">${x.near ? 'почти за вас' : 'колеблется'}</small><br>${x.need ? `${esc(x.need.text)} <small class="note">— ${esc(x.need.act.split(/: | — /)[0].toLowerCase())}</small>` : `<span class="note">${esc(x.why)}</span>`}</li>`;
  return `<details class="hero-favors" open><summary>Кого склонить делом (${F.list.length}${F.more ? ` из ${F.list.length + F.more}` : ''})</summary>
    <p class="note">Люди встают за того, кто их выручил. Это ещё не ваши, но и не люди ${esc(F.Lgen)}: у кого-то есть нужда, с которой вы можете помочь. Чтобы помочь, откройте карточку человека. Помогают по одному: одно дело в месяц${F.wait ? ` — следующее через ${esc(dayWord(F.wait))}` : ''}.</p>
    <ul class="favor-list">${F.list.map(row).join('')}</ul></details>`;
}

/* ----- the rhythm of a life: a page of the year, and «live on to the next turn» ----- */
function heroSnap(a) {
  const T = heroTies(a);
  return { y: Math.floor(S.tick / 360), w: a.wealth, rep: a.rep || 0, st: a.status, f: T.friends.length, e: T.foes.length, bio: (a.bio || []).length, id: a.id };
}
function yearCard(a, s0) {
  const s1 = heroSnap(a), lines = (a.bio || []).filter(b => b[0] >= s0.y * 360 && b[0] < s1.y * 360).slice(-8);
  const d = (v, w) => v > 0.05 ? `<b class="up">▲ ${w}</b>` : v < -0.05 ? `<b class="down">▼ ${w}</b>` : '';
  const moves = [
    `запас ${measW(s1.w)} ${d(s1.w - s0.w, `${Math.round(Math.abs(s1.w - s0.w))}`)}`,
    `${heroRepWord(s1.rep)} ${d(s1.rep - s0.rep, '')}`,
    `друзей ${s1.f}${s1.f !== s0.f ? ` ${d(s1.f - s0.f, Math.abs(s1.f - s0.f))}` : ''}`,
    `врагов ${s1.e}${s1.e !== s0.e ? ` ${s1.e > s0.e ? '<b class="down">+' + (s1.e - s0.e) + '</b>' : '<b class="up">−' + (s0.e - s1.e) + '</b>'}` : ''}`
  ];
  playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
  const box = $('focus'); box.style.setProperty('--c', C.slate);
  box.classList.remove('dock-side'); // the page of the year sits in the middle, even after a «where to build» card
  const g = a.group && S._g.get(a.group), steps = heroPath(a, g), next = steps.find(x => !x.done), P = SIM.heroPower(S);
  box.innerHTML = `<em>Год ${s0.y} позади · ${esc(yearsW(a.age))}</em><strong>${esc(a.name)}: что было за год</strong>
    ${lines.length ? `<ul class="choice-why">${lines.map(b => `<li>${esc(b[2])}</li>`).join('')}</ul>` : '<p class="note">Тихий год: работа, жатва, зима.</p>'}
    <p class="year-moves">${moves.join(' · ')}</p>
    <p>${next ? `<b>Дальше — ${esc(next.title.toLowerCase())}.</b> ${esc(next.now)}` : P && P.L ? `<b>Дальше — ваша воля.</b> За вас в деревне ${P.n} из ${P.of}; чтобы встать во главе, нужно ${Math.floor(P.need * P.of) + 1}.` : '<b>Дальше — ваша воля.</b>'}</p>
    <div class="acts"><button type="button" class="main" id="go">${goWord()}</button><button type="button" id="ff">До следующего решения ⏩</button></div>`;
  box.hidden = false;
  $('go').onclick = () => { box.hidden = true; resumeTime(); };
  $('ff').onclick = () => { box.hidden = true; fastForward(); };
}
// run fast until something asks the hero (a question, a milestone, the page of the year)
// ИВ3: «До следующей сцены» runs until a decision about the hero's work, a question that does not wait, or an event of
// his family (ИВ1). The turn of a year and the letters do not end it: they are gathered and come as one letter at the end.
function fastForward() { holdTime(false); if (!CHOICE.ff) { const a = heroA(); CHOICE.ffFrom = a ? { id: a.id, s0: heroSnap(a), notes: 0 } : null; } CHOICE.ff = true; if (stopForChoice()) return; speedTo('centuries'); lastStop = performance.now(); playing = true; syncPlay(); heroGuideRender(true); }
function yearTick() {
  if (!heroOn()) { CHOICE.snap = null; return; }
  const a = heroA(), y = Math.floor(S.tick / 360);
  if (!CHOICE.snap || CHOICE.snap.id !== a.id) { CHOICE.snap = heroSnap(a); return; }
  if (y > CHOICE.snap.y && $('focus').hidden && !focusEv) { const s0 = CHOICE.snap; CHOICE.snap = heroSnap(a); if (!CHOICE.ff) yearNote(a, s0); }
}
/* ----- СХ.1 «Сезон как ход»: news that does not stop the clock ----- */
// The page of the year and a reached goal come as a letter in the corner and go by themselves; the full page of the
// year opens on a click (and only then stops time). Show only: neither S nor S.rng is touched.
// (the queue of letters, campNote, lives in 49-now)
function yearNote(a, s0, more = 0) {
  const s1 = heroSnap(a), lines = (a.bio || []).filter(b => b[0] >= s0.y * 360 && b[0] < s1.y * 360).slice(-2);
  const arrow = v => v > 0.05 ? ' ▲' : v < -0.05 ? ' ▼' : '';
  const moves = [`запас ${measW(s1.w)}${arrow(s1.w - s0.w)}`, `друзей ${s1.f}${arrow(s1.f - s0.f)}`, s1.e !== s0.e ? `врагов ${s1.e}${arrow(s1.e - s0.e)}` : ''].filter(Boolean);
  campNote(`<em>${s1.y - s0.y > 1 ? `Годы ${s0.y}–${s1.y - 1} позади` : `Год ${s0.y} позади`}</em><strong>${esc(a.name)}, ${esc(yearsW(a.age))}</strong>
    ${lines.length ? `<ul>${lines.map(b => `<li>${esc(b[2])}</li>`).join('')}</ul>` : '<p>Тихий год: работа, жатва, зима.</p>'}
    <p class="cn-moves">${esc(moves.join(' · '))}</p>${more ? `\n    <p class="cn-moves">И ещё ${newsW(more)} — в летописи.</p>` : ''}
    <button type="button" class="cn-more" data-note-year>Страница года</button>`, undefined, { year: { id: a.id, s0 } });
}
// the hero's own news (his family, a trouble in his village): a letter too; «Подробнее» opens the card and stops time
function eventNote(e) {
  const ico = typeof eventIcon === 'function' ? eventIcon(e) : null;
  campNote(`<em>${esc((ico && ico.label) || 'Весть')} · ${esc(eventDate(e))}</em><p>${esc(e.text)}</p>
    <button type="button" class="cn-more" data-note-ev>Подробнее</button>`, 20000, { ev: e.id });
}
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-note-x],[data-note-year],[data-note-ev]');
  if (!b) return;
  const D = (NOTES[0] || {}).data || {}; noteDone();
  const Y = D.year, a = S && heroOn() && heroA();
  if (b.dataset.noteYear !== undefined && Y && a && a.id === Y.id && $('focus').hidden) yearCard(a, Y.s0);
  const e = b.dataset.noteEv !== undefined && D.ev != null && visibleEvent(D.ev);
  if (e && $('focus').hidden) focus(e, true);
});
// a card of any kind ends the fast run
function ffTick() { if (nearFast()) return; if (CHOICE.ff && !$('focus').hidden && (!focusEv || focusGame)) ffEnd(); } // ИВ3: not a card the player opened to read
const newsW = n => { const d = n % 10, h = n % 100; return `${n} ${d === 1 && h !== 11 ? 'весть' : d > 1 && d < 5 && (h < 12 || h > 14) ? 'вести' : 'вестей'}`; };
// the end of a fast run: the even pace again, and what passed meanwhile in one letter
function ffEnd(mode = 'days') {
  if (!CHOICE.ff) return false;
  CHOICE.ff = false; speedTo(mode);
  const F = CHOICE.ffFrom, a = heroA(); CHOICE.ffFrom = null;
  if (F && a && a.id === F.id) {
    const y = Math.floor(S.tick / 360);
    if (y > F.s0.y) { CHOICE.snap = heroSnap(a); yearNote(a, F.s0, F.notes); }
    else if (F.notes) campNote(`<em>Пока мотали</em><p>${newsW(F.notes)} — в летописи, во вкладке «Герой».</p>`);
  }
  return true;
}
window.__labChoice = CHOICE;
// СХ.1: tools/tempo-check.mjs reads the pace of the page and shortens a day so a year passes in minutes
window.__labTempo = {
  state: () => ({ tick: S.tick, mode: effectiveMode, playing, ff: !!CHOICE.ff, held: heldByPlayer }),
  // ИВ3: the live day is no longer on the main screen; the prologue and «Утро Рохи» enter it, and so does this hook
  scene: () => { if (S && (S.minute || 0) < 360) S.minute = 450; if (typeof refreshDailyPlan === 'function') refreshDailyPlan(); speedTo('scene'); },
  dayMs: ms => { MODE_DAY_MS.days = campDayMs = ms; },
  pace: () => modeDayMs(effectiveMode),
  frames: () => ({ ...CLOCK_RUN }), // ИВ5 (tools/tempo-fps-check.mjs): frames of the main loop and the real time they took
  play: () => { if (CHOICE.open == null && $('focus').hidden) { playing = true; syncPlay(); } },
  // the live day stays reachable: a click on the forest near the hero opens «Лесосека»
  forest: () => { const a = heroA(); return a && typeof DAY_SCENE !== 'undefined' && DAY_SCENE.pickForest(Math.min(990, a.x + 25), Math.min(990, a.y + 25)); },
  // СХ.2 (tools/first-minute-check.mjs): the open question, and what the hero has to show for his work
  title: () => { if (typeof CAMP_HUD !== 'undefined') CAMP_HUD.openTitleScreen(); }, // a seed in the link skips the title screen
  ask: () => { const x = CHOICE.open != null && choiceAsks().find(q => q.id === CHOICE.open); return x ? { id: x.id, k: x.k, def: x.def, opts: x.opts.map(o => o[0]), title: x.title } : null; },
  hero: () => {
    const a = heroA(), g = a && a.group != null && S._g.get(a.group), w = a && typeof seasonParts === 'function' ? seasonParts(a) : null;
    return a ? { settled: !!(g && g.home), logs: S.hero.logs || 0, wood: S.hero.woodWork?.logs || 0, house: !!(a.house && !a.lodger),
      task: S.hero.task?.k || null, work: w?.label || null } : null;
  }
};
// КМ8 (замечание GPT-6.3 Astra): a conversation is not covered by panels. While a card is open in the campaign, the side
// panel and the goal bar step aside: what is left is the people, the place, the price and the pause.
(function talkWatch() {
  const box = document.getElementById('focus');
  if (!box) { document.addEventListener('DOMContentLoaded', talkWatch, { once: true }); return; }
  const sync = () => { document.body.classList.toggle('talk', !box.hidden); document.body.classList.remove('peek'); };
  new MutationObserver(sync).observe(box, { attributes: true, attributeFilter: ['hidden'] }); sync();
  // «Кто он?» asks for the side panel: let it come back while the card stays open
  document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('#focus [data-person]')) document.body.classList.add('peek'); }, true);
})();
