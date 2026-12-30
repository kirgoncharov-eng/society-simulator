/* ---------- Пульт времени: один хозяин скорости (docs/council/001-time-clarity.md, docs/HERO.md «Ритм жизни на экране») ---------- */
// ⏸ 0 · ▶ 1× (a day in two seconds) · ▶▶ 3× (work) · ▶▶▶ 12× (quiet weeks). The player's choice is `want`; it lives through
// every stop, and nothing in the game changes it. A stop of the game gives the time back at that pace, gathering it in about
// a second; the player's own ⏸ (heldByPlayer, 40-panels) is lifted only by the player. There is no other multiplier in the
// campaign: advanceViewClock (19-daily-rhythm) takes campPace() and nothing else.
// The panel: a button with data-camp-speed="0|1|3|12" works by itself; CAMP_SPEED.now says which one is lit, .want which
// pace comes back after a stop, .held whether the pause is the player's own.
// Only the show: how many days a second of the page is worth. The world does not know it.
const CAMP_LEVELS = [0, 1, 3, 12], CAMP_RISE = 500, CAMP_EASE = 4000; // ms: e times faster in CAMP_RISE; a trouble holds 1× for CAMP_EASE
const CAMP_SPEED = {
  want: 1, k: 1, till: 0, why: '', ran: false, // ran: the days were going, and it was not the player who stopped them
  get now() { return playing ? this.want : 0; },
  get held() { return heldByPlayer; },
  get eased() { return this.want > 1 && performance.now() < this.till ? this.why : ''; },
  dayMs(n = this.want) { return n ? campDayMs / n : Infinity; }, // real milliseconds a day of the campaign takes
  // a press on the panel. ▶ over an open card is «later»: the question waits aside, and what burns today asks first
  set(n) {
    if (!CAMP_LEVELS.includes(n) || !S || !heroOn() || campAway()) return this.now;
    if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.resetSkip) DAY_SCENE.resetSkip();
    holdTime(!n);
    if (!n) { playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay(); heroGuideRender(true); return 0; }
    this.want = n; this.till = 0;
    if (viewMode === 'centuries' || viewMode === 'scene' && n > 1) speedTo('days'); // the panel rules the days, not the live day
    if (CAME.open) { cameDone(); return this.now; }
    const box = $('focus');
    if (!box.hidden && !choiceAside()) { if (focusEv) closeFocus(); box.hidden = true; box.classList.remove('cm-wide', 'dock-side'); }
    if (!playing && !stopForChoice()) resumeTime();
    heroGuideRender(true);
    return this.now;
  },
  toggle() { return this.set(playing ? 0 : this.want); }, // «Пробел»
  // trouble in his village: the even step for a few seconds, then the player's pace comes back by itself
  ease(why) { this.why = why; this.till = performance.now() + CAMP_EASE; },
  reset() { this.want = this.k = 1; this.till = 0; this.ran = false; this.ev = null; }
};
window.CAMP_SPEED = CAMP_SPEED;
// the big tables and the voyage have the screen and a clock of their own; a stage has it till its question is closed
const campAway = () => WIN.on || WOO.on || NINE.on || SEA.on || STR.on || STG.on && STG.phase !== 'soft' || titleActiveNow();
// a sheet beside the map that the days wait for: a building, a deal, an oath
const campSheet = () => CAME.step || !!roofRun || RAISE_UI.open || !document.body.classList.contains('drawer-closed') && !!(HERO_UI.form || HERO_UI.pick || OATH_UI.form);
// The game took the time, the game gives it back: a card closed by any door (an answer, «×», «Подумать потом», «Esc») lets
// the days go on at the player's pace, as soon as nothing else waits for him. His own pause stays; so does the pause of a
// world that was not yet started
function campGiveBack() {
  if (!CAMP_SPEED.ran || heldByPlayer || !heroOn() || effectiveMode === 'scene' || !$('focus').hidden || campAway() || campSheet()) return;
  if (!choiceBack() && !stopForChoice()) resumeTime();
}
// how many times faster than 1× this frame runs. Down at once, up by degrees; the live day («Сцена») has its own clock
function campPace(dt) {
  if (effectiveMode !== 'days' || !S || !heroOn() || directed) return CAMP_SPEED.k = 1;
  const to = CAMP_SPEED.eased ? 1 : CAMP_SPEED.want;
  return CAMP_SPEED.k = Math.min(to, Math.max(1, CAMP_SPEED.k) * Math.exp(Math.min(dt, 100) / CAMP_RISE)); // a slow frame is no leap
}
// What slows the fast pace without a card: a trouble that has come to his own village, a grief at a friend's door
// (29-village-near). A wedding next door, a boat, a letter do not: news never touches the pace. His family, somebody at the
// door and the last day of a request open their own cards (49-life, 49-choice)
const campBad = e => HERO_STOP.has(e.type) && e.type !== 'merge'; // 48-hero-guide
function campTrouble() {
  const P = CAMP_SPEED, key = `${S.seed}:${S.hero && S.hero.id}`, last = S.evId || 0;
  if (!heroOn() || P.ev == null || P.evKey !== key || last < P.ev || last - P.ev > 400) { P.ev = last; P.evKey = key; return; }
  const a = heroA();
  for (let id = P.ev + 1; id <= last; id++) { const e = SIM.eventById(S, id); if (e && !e.secret && campBad(e) && a && a.group && (e.gs || []).includes(a.group)) P.ease(e.type); }
  P.ev = last;
}
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-camp-speed]'); if (!b || !S) return;
  CAMP_SPEED.set(+b.dataset.campSpeed); if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
});

/* --- the door says who is waiting for a walk (97-campaign-hud, 49-stroll) --- */
const WAITS = { who: '', t: -99, seed: null };
function strollWaits() {
  if (Math.abs(S.tick - WAITS.t) > 4 || WAITS.seed !== S.seed) { WAITS.t = S.tick; WAITS.seed = S.seed; WAITS.who = SIM.strollCalls(S).slice(0, 2).map(c => S._a.get(c.id).name).join(', '); }
  return WAITS.who;
}

/* --- до слияния с новым пультом (Gemini): what still asks for «До следующей сцены» gets 12× --- */
Object.defineProperty(CHOICE, 'ff', { get: () => CAMP_SPEED.now === 12, set() {} }); // only to read
function fastForward() { CAMP_SPEED.set(12); }
function ffEnd() { return false; }
// tools: the pace as it is now
window.__labPace = () => ({ now: CAMP_SPEED.now, want: CAMP_SPEED.want, k: CAMP_SPEED.k, held: CAMP_SPEED.held, eased: CAMP_SPEED.eased, dayMs: [1, 3, 12].map(n => Math.round(CAMP_SPEED.dayMs(n))) });
