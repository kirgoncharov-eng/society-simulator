/* ---------- Дело на сезон: что герой делает сейчас и что дали прошлые сезоны (движок — src/engine/58-season.js, m82) ---------- */
// The question itself comes as a «Решать вам» card (49-choice). Here: one line in the goal bar — what the hero is busy
// with this season and how far it has gone — and a block in the «Герой» tab with the past seasons.
ASK_ICON.season = '☘'; ASK_ICON.case = '✦';
const SEASON_WORK = { learn: 'Учитесь у мастера', canvass: 'Ходите по дворам, собираете своих', serve: 'Работаете на общину', roof: 'Ставите свою избу', field: 'Пашете своё поле', hunt: 'Промысел: охота и сбор', court: 'Ходите на посиделки', help: 'Помогаете соседям' };
const SEASON_NAME = ['Зима', 'Весна', 'Лето', 'Осень'];
const numW = v => String(Math.round(v * 10) / 10).replace('.', ',');

function seasonNow() { return heroOn() && typeof SIM.heroSeason === 'function' ? SIM.heroSeason(S) : null; }
// what the season's work has come to so far: its name, how far it has gone, the latest case
function seasonParts(a) {
  const v = seasonNow(), T = v && v.now; if (!T) return null;
  const who = id => S._a.get(id);
  let tail = '';
  if (T.k === 'roof') tail = T.frame != null ? `сруб вашей избы поднят на ${T.frame} из ста` : T.logs >= T.need ? 'брёвен хватает: ваша изба — следующая' : `брёвен ${numW(T.logs)} из ${T.need} возов`;
  else if (T.k === 'hunt') tail = `добыто ${measW(T.got)}${T.luck ? `, ${T.luck}` : ''}`;
  else if (T.k === 'court') {
    const liked = (T.liked || []).filter(x => x.t > 0.2).map(x => x.name), seen = (T.liked || []).map(x => x.name);
    tail = liked.length ? `вы ${sexW(a, 'приглянулись', 'приглянулись')}: ${liked.join(', ')}` : seen.length ? `присматриваетесь: ${seen.join(', ')}` : 'пока никого';
  } else if (T.k === 'help') { const o = who((T.who || [])[0]); tail = o ? `семье ${nameGen(o)}` : ''; }
  else if (T.k === 'learn') tail = `${T.teacher} учит ${T.craft}: вы ${T.skill}`;
  else if (T.k === 'canvass') tail = T.sup != null ? `за вас ${T.sup} из ${T.of}, нужно ${T.need}` : '';
  else if (T.tail != null) tail = T.tail; // m84: the works of a role say themselves
  else if (T.k === 'serve') tail = T.leader && T.leader !== a.name ? `староста ${T.leader} посылает, куда нужно` : 'дел хватает';
  return { label: SEASON_WORK[T.k] || T.k, tail, last: (T.notes || []).slice(-1)[0] || '', s: T.s, habit: v.habit && v.habit.k ? v.habit : null };
}
// …and in one line
function seasonLine(a) {
  const p = seasonParts(a); if (!p) return '';
  return `${p.label}${p.tail ? ` — ${p.tail}` : ''}.${p.last ? ` Недавно: ${p.last}.` : ''}`;
}
// КМ8: the habit in words — what the hero keeps to and when the player will be called
function habitWords(h) { return h ? `Вы держитесь этого дела${h.seasons ? ` уже ${h.seasons} ${h.seasons % 10 === 1 && h.seasons % 100 !== 11 ? 'сезон' : h.seasons % 10 > 1 && h.seasons % 10 < 5 && (h.seasons % 100 < 12 || h.seasons % 100 > 14) ? 'сезона' : 'сезонов'}` : ''}. Позовём, если ${h.calls.join(', ')}.` : ''; }
const nameGen = o => (typeof SIM.nameCase === 'function' ? SIM.nameCase(o, 'genitive') : o.name);
// the goal bar: the work of this season
function seasonBar(a) {
  if (seasonParts(a)) return ''; // КМ8: the goal bar now leads with the work itself (48-hero-guide)
  const line = seasonLine(a);
  return line ? `<p class="hg-season"><b>${esc(SEASON_NAME[(seasonNow().now || {}).s] || 'Сезон')}:</b> ${esc(line)}</p>` : '';
}
// the «Герой» tab: this season and the ones behind
function seasonPaneHtml(a) {
  const v = seasonNow(); if (!v) return '';
  const line = seasonLine(a), past = v.past.slice(-4).reverse(), h = v.habit && v.habit.k ? v.habit : null;
  if (!line && !past.length) return '';
  const lows = [3, 6, 10].map(m => `<button type="button" data-habit-low="${m}"${h && h.low === m ? ' class="on" disabled' : ''}>${m} мер</button>`).join('');
  const tills = h && h.k === 'hunt' ? `<span class="note">Копить до:</span>${[20, 50].map(m => `<button type="button" data-habit-till="${m}"${h.till === m ? ' class="on" disabled' : ''}>${m} мер</button>`).join('')}${h.till ? '<button type="button" data-habit-till="0">не копить</button>' : ''}` : '';
  return `<div class="rel hero-season"><b>Дело на сезон</b> <small class="note">${h ? 'вы держитесь этого дела' : 'выбираете в начале сезона'}</small>
    ${line ? `<p>${esc(line)}</p>` : '<p class="note">Новый сезон: выберите, чем займётесь.</p>'}
    ${h ? `<p class="note">${esc(habitWords(h))}</p><div class="fbtn habit-acts"><span class="note">Звать, если запас меньше:</span>${lows}${tills}<button type="button" data-habit-off>Бросить привычку</button></div>`
      : '<p class="note">Чтобы не отвечать каждый сезон, отметьте в вопросе о сезоне «Держаться этого дела».</p>'}
    ${past.length ? `<ul class="hs-past">${past.map(r => `<li><b>${esc(SEASON_NAME[r.s])}${r.habit ? ' (по привычке)' : ''}:</b> ${esc(r.lines.join('; '))}.</li>`).join('')}</ul>` : ''}</div>`;
}
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-habit-low],[data-habit-till],[data-habit-off]');
  if (!t || !S || !heroOn()) return;
  const a = heroA(), d = t.dataset;
  if (d.habitOff !== undefined) heroOrder('habit', { by: a.id, off: true }, 'бросить привычку');
  else if (d.habitLow) heroOrder('habit', { by: a.id, low: +d.habitLow }, `звать, если запас меньше ${d.habitLow} мер`);
  else heroOrder('habit', { by: a.id, till: +d.habitTill }, +d.habitTill ? `копить до ${d.habitTill} мер` : 'не копить');
});
