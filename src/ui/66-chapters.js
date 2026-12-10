/* ---------- Срез «Одна осень в деревне»: живой темп главами (С3) ---------- */
// Только показ: часы страницы, мир считается как прежде. Скорость «Главы» живёт сезон главами по четыре дня:
// живой день идёт как сцена, но светлые часы растянуты (около четверти часа на весь день), а ночь проходит
// за полминуты. Потом сезон проматывается днями (около двадцати секунд) до следующего живого дня, который
// начинается в полночь, ночь пролетает, и снова живой день. Режиссёр и вопросы героя по-прежнему
// останавливают и замедляют время, как в других скоростях.
const CH = { seed: null, next: null, live: null };
const CH_GAP = 22;        // дней между живыми днями: четыре живых дня на сезон
const CH_DAY_RATE = 0.4;  // светлые часы: час около минуты (в «Сцене» — 25 секунд)
const CH_NIGHT_RATE = 10; // ночь: час за 2,5 секунды

// which clock the chapter speed runs today: 'scene' on a live day, 'days' while the season rewinds
function chapterMode() {
  // the speed was just chosen, the world changed or time went back (a fork): today is a live day
  if (CH.seed !== S.seed || CH.next == null || CH.next > S.tick + CH_GAP || (CH.live != null && S.tick < CH.live)) {
    CH.seed = S.seed; CH.next = S.tick; CH.live = null;
  }
  if (CH.live != null && S.tick > CH.live) { CH.next = CH.live + CH_GAP; CH.live = null; }
  if (S.tick >= CH.next) { CH.live = S.tick; return 'scene'; }
  return 'days';
}
// how much faster than the plain scene the clock runs now: daylight slow, night quick
function chapterTempo() {
  if (viewMode !== 'chapter' || effectiveMode !== 'scene') return 1;
  const hour = S.minute / 60, light = SIM.daylightHours(S.tick);
  return hour >= light.sunrise - 1 && hour < light.sunset + 2 ? CH_DAY_RATE : CH_NIGHT_RATE;
}
// the rewind stops at the midnight before the next live day
function chapterClamp(target) {
  if (viewMode !== 'chapter' || effectiveMode !== 'days' || CH.next == null) return target;
  return Math.min(target, CH.next * SIM.DAY_MINUTES);
}
document.querySelectorAll('input[name=sp]').forEach(r => r.addEventListener('change', e => { if (e.target.value === 'chapter') CH.next = null; }));
