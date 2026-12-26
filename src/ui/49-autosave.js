/* ---------- Автосохранение: a life is not lost with the tab ---------- */
// The game wrote a save only when the player asked for one, so a closed tab took everything since. Now the life of the hero
// is written by itself into one slot of its world: at every new season, at every week of a winter against the chief, when
// the tab goes out of sight, and at least every two minutes of play. «Продолжить род» on the title opens the latest one.
// A manual save is never touched; of the lives written by themselves the three latest are kept.
const AUTO = { key: '', tick: -1, at: 0, busy: false, fails: 0 }, AUTO_KEEP = 3, AUTO_MS = 120000, AUTO_ID = 'auto-';
// only a life of the campaign: not the title, not the short winter from it, not the lesson of the first roof
function autoOn() {
  if (AUTO.busy || AUTO.fails > 2 || typeof WORLD_STORE === 'undefined' || !WORLD_STORE.supported() || !heroOn() || !S.hero.decide) return false;
  if (roofRun) return false; const b = document.body.classList; if (b.contains('title-screen') || b.contains('camp-setup')) return false;
  return !(S.hero.winter && winOpen(S.hero.winter) && !S.hero.winter.camp);
}
const autoKey = () => { const W = S.hero.winter; return `${S.sea ? `s${S.sea.st}${S.sea.guest ? S.sea.left : ''}:` : ''}${S.seed}:${S.hero.id}:${Math.floor(S.tick / 90)}:${W && winOpen(W) ? `${W.week}${W.ph === 'end' ? 'e' : ''}` : ''}${S.hero.woo && wooOpen(S.hero.woo) ? `w${S.hero.woo.even}${S.hero.woo.ph}` : ''}${S.hero.nine && nineOpen(S.hero.nine) ? `n${S.hero.nine.day}${S.hero.nine.ph}` : ''}`; };
async function autoSave() {
  AUTO.busy = true; const key = autoKey(), id = AUTO_ID + (S.sea && S.sea.home ? S.sea.home.seed : S.seed); // on another island it is still the save of his own
  try {
    const rec = await WORLD_STORE.saveSlot(id, { auto: 1 }); AUTO.key = key; AUTO.tick = rec.tick; /* the day that is written: the world may have gone on while it was being written */ AUTO.at = performance.now(); AUTO.fails = 0;
    const old = (await WORLD_STORE.listSlots()).filter(s => s.id.startsWith(AUTO_ID) && s.id !== id).slice(AUTO_KEEP - 1); for (const s of old) await WORLD_STORE.deleteSlot(s.id);
    WORLD_STORE.refreshPanel();
  } catch (e) { AUTO.fails++; AUTO.at = performance.now(); if (AUTO.fails > 2) WORLD_STORE.setStatus('Браузер не даёт сохранять игру. Сохраняйте в файл.'); }
  AUTO.busy = false;
}
setInterval(() => { if (autoOn() && (autoKey() !== AUTO.key || S.tick !== AUTO.tick && performance.now() - AUTO.at > AUTO_MS)) autoSave(); }, 3000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && autoOn() && (S.tick !== AUTO.tick || autoKey() !== AUTO.key || winOpen(S.hero.winter) || wooOpen(S.hero.woo) || nineOpen(S.hero.nine))) autoSave(); });
window.__labAuto = () => ({ ...AUTO, on: autoOn() });
