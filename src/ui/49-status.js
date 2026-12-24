/* ---------- Положение героя: что даёт его место в деревне (движок — src/engine/58-roles.js, m84) ---------- */
// The hero tab names the hero's places (head of the village, retainer, master, elder) and what each opens. A chief also
// sees his village as a chief: the unhappy, his retinue, his allies and his enemy, the building he ordered, and the share
// of the common grain he takes — that share is his order (order «share»).
Object.assign(ASK_ICON, { brink: '⚠', will: '✋', oath: '✋', war: '⚔', threat: '⚔', exile: '⚖', hered: '♛', band: '⌂' });
Object.assign(SEASON_WORK, { rule: 'Правите: держите порядок', build: 'Затеяли стройку', raid: 'Готовите набег', peace: 'Мир с соседями', retinue: 'Собираете дружину', guard: 'Служите в дружине', trade: 'Работаете на заказ', teach: 'Учите ученика', elder: 'Сидите со старейшинами' });
const SHARE_LABEL = { low: 'Малая доля', mid: 'Как заведено', high: 'Львиная доля' };
const SHARE_TIP = { low: 'Деревня довольна, ваш запас растёт медленно', mid: 'Сколько брал бы на вашем месте любой вождь вашего нрава', high: 'Ваш запас растёт быстро, но недовольные копят обиду — до переворота недалеко' };

function heroRolesHtml(a, g) {
  if (typeof SIM.heroRoles !== 'function') return '';
  const v = SIM.heroRoles(S); if (!v) return '';
  const head = v.roles.length ? v.roles.map(r => `<li><b>${esc(r.title)}</b> — <small>${esc(r.what)}</small></li>`).join('') : '<li>общинник: дела на сезон — свои и общие</li>';
  const next = [
    v.toChief ? `Встать во главе: за вас ${v.toChief.n} из ${v.toChief.of}, нужно ${v.toChief.need}.` : '',
    v.toMaster ? `Стать мастером: ${v.toMaster.craft} — пока вы ${v.toMaster.skill}.` : ''
  ].filter(Boolean);
  let chief = '';
  if (v.chief) {
    const shares = ['low', 'mid', 'high'].map(k => `<button type="button" data-hero-share="${k}" class="${v.share === k ? 'main' : ''}" title="${esc(SHARE_TIP[k])}">${esc(SHARE_LABEL[k])}</button>`).join('');
    const facts = [
      `недовольных ${v.unhappy} из ${Math.max(0, v.n - 1)}`,
      `в дружине ${v.ret}`,
      v.allies.length ? `союзники: ${v.allies.map(n => `«${n}»`).join(', ')}` : 'союзников нет',
      v.foe ? `«${v.foe.name}» — ${v.foe.h}` : '',
      v.build ? `стройка по вашему слову: ${v.build.word}${v.build.begun ? ' — идёт' : v.build.wood < v.build.need ? ` — брёвен ${v.build.wood} из ${v.build.need}` : ' — скоро начнут'}` : ''
    ].filter(Boolean);
    chief = `<p class="note">${esc(facts.join(' · '))}</p>
      <p class="rel"><b>Ваша доля в общем хлебе:</b> сейчас вы берёте ${esc(v.take)}.</p><div class="fbtn">${shares}</div>`;
  }
  return `<div class="rel hero-roles"><b>Положение</b> <small class="note">от него зависят дела на сезон</small><ul>${head}</ul>${chief}${next.length ? `<p class="note">${esc(next.join(' '))}</p>` : ''}</div>`;
}
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-hero-share]');
  if (!t || !S || !heroOn()) return;
  const a = heroA(); if (!a) return;
  heroOrder('share', { by: a.id, lvl: t.dataset.heroShare }, `доля в общем хлебе — ${SHARE_LABEL[t.dataset.heroShare].toLowerCase()}`);
});
