/* ---------- Дело на сезон: что герой делает сейчас и что дали прошлые сезоны (движок — src/engine/58-season.js, m82) ---------- */
// The question itself comes as a «Решать вам» card (49-choice). Here: one line in the goal bar — what the hero is busy
// with this season and how far it has gone — and a block in the «Герой» tab with the past seasons.
ASK_ICON.season = '☘'; ASK_ICON.case = '✦';
const SEASON_WORK = { learn: 'Учитесь у мастера', canvass: 'Ходите по дворам, собираете своих', serve: 'Работаете на общину', roof: 'Ставите свою избу', field: 'Пашете своё поле', hunt: 'Промысел: охота и сбор', court: 'Ходите на посиделки', help: 'Помогаете соседям' };
const SEASON_NAME = ['Зима', 'Весна', 'Лето', 'Осень'];
const numW = v => String(Math.round(v * 10) / 10).replace('.', ',');

function seasonNow() { return heroOn() && typeof SIM.heroSeason === 'function' ? SIM.heroSeason(S) : null; }
// what the season's work has come to so far, in one line
function seasonLine(a) {
  const v = seasonNow(), T = v && v.now; if (!T) return '';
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
  const last = (T.notes || []).slice(-1)[0];
  return `${SEASON_WORK[T.k] || T.k}${tail ? ` — ${tail}` : ''}.${last ? ` Недавно: ${last}.` : ''}`;
}
const nameGen = o => (typeof SIM.nameCase === 'function' ? SIM.nameCase(o, 'genitive') : o.name);
// the goal bar: the work of this season
function seasonBar(a) {
  const line = seasonLine(a);
  return line ? `<p class="hg-season"><b>${esc(SEASON_NAME[(seasonNow().now || {}).s] || 'Сезон')}:</b> ${esc(line)}</p>` : '';
}
// the «Герой» tab: this season and the ones behind
function seasonPaneHtml(a) {
  const v = seasonNow(); if (!v) return '';
  const line = seasonLine(a), past = v.past.slice(-4).reverse();
  if (!line && !past.length) return '';
  return `<div class="rel hero-season"><b>Дело на сезон</b> <small class="note">выбираете в начале каждого сезона</small>
    ${line ? `<p>${esc(line)}</p>` : '<p class="note">Новый сезон: выберите, чем займётесь.</p>'}
    ${past.length ? `<ul class="hs-past">${past.map(r => `<li><b>${esc(SEASON_NAME[r.s])}:</b> ${esc(r.lines.join('; '))}.</li>`).join('')}</ul>` : ''}</div>`;
}
