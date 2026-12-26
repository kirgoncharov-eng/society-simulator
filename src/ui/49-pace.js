/* ---------- Тихие дни идут быстрее ---------- */
// Between two events of a life there may be ninety days when nothing asks for the player. A day a second is right while
// something is happening; when it has been quiet for a week, the days gather pace little by little, up to three a second,
// and fall back to the even step at once when a letter comes, a question opens, or the player touches anything.
// Only the show: how many days a second of the page is worth. The world does not know it.
const PACE = { at: 0, seed: null, key: '', k: 1, who: '', whoT: -99 };
const PACE_QUIET = 7, PACE_RISE = 16, PACE_TOP = 3;
function paceStir() { if (S) PACE.at = S.tick; }
// quiet: how many days nothing has happened; left: to the turn of the season, before which it slows
const paceWish = (quiet, left) => Math.max(1, Math.min(PACE_TOP, 1 + (quiet - PACE_QUIET) / PACE_RISE * (PACE_TOP - 1), 1 + Math.max(0, left - 3) * 0.4));
function quietPace(dt) {
  if (campDayMs !== 1000 || effectiveMode !== 'days' || !S || !heroOn() || CHOICE.ff || directed) { PACE.k = 1; return 1; }
  const news = NOTES[0], key = [S.seed, S.hero.id, $('focus').hidden, NOTES.length, news ? news.t : '', $('campAsks')?.dataset.ids || '', S.hero.asks ? S.hero.asks.length : 0].join();
  if (key !== PACE.key || S.tick < PACE.at) { PACE.key = key; paceStir(); }
  const to = paceWish(S.tick - PACE.at, 90 - S.tick % 90);
  PACE.k = to < PACE.k ? Math.max(to, PACE.k - dt * 0.006) : Math.min(to, PACE.k + dt * 0.001); return PACE.k;
}
for (const t of ['pointerdown', 'keydown', 'wheel']) addEventListener(t, paceStir, { capture: true, passive: true });
// the clock says that it hurries; the door says who is waiting
setInterval(() => { const b = document.querySelector('#campTimeDock [data-camp="go"]'); if (b) { const w = playing && PACE.k > 1.3 ? 'Идти ▸▸' : 'Идти'; if (b.textContent !== w) b.textContent = w; b.classList.toggle('is-quick', w !== 'Идти'); } }, 400);
function strollWaits() {
  if (Math.abs(S.tick - PACE.whoT) > 4 || PACE.seed !== S.seed) { PACE.whoT = S.tick; PACE.seed = S.seed; PACE.who = SIM.strollCalls(S).slice(0, 2).map(c => S._a.get(c.id).name).join(', '); }
  return PACE.who;
}
window.__labPace = q => q ? { rise: paceWish(q, 60), stir: paceWish(0, 60), turn: paceWish(q, 3) } : ({ k: PACE.k, quiet: S ? S.tick - PACE.at : 0 });
