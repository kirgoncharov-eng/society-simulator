/* ---------- «Голодная зима»: the bread against the days to the warmth, and the four bowls (58-hungry, docs/HERO.md) ---------- */
// The one question of that winter is «will it last», so it is drawn, not told: the long road to the warm days, how far the
// bread goes along it, and under it the bowl of today. A press on another bowl is the chief's order (day intent «bowl»).
function hungryBarHtml(B) {
  if (!B) return '';
  const left = Math.max(1, B.left), w = Math.round(100 * Math.min(1, B.days / left)), tone = B.ok ? B.die ? 'warn' : 'good' : B.days > left * 0.6 ? 'warn' : 'bad';
  const bowls = B.modes.length ? `<div class="hg-bowls" role="group" aria-label="Сколько класть в миску">${B.modes.map(m => `<button type="button" class="hg-bowl${m.on ? ' is-on' : ''}${m.bad ? ' is-bad' : ''}" ${m.on || B.wait ? 'disabled' : `data-hero-cmd="bowl:${m.k}"`} aria-pressed="${!!m.on}" title="${esc(m.on ? `Так едят сейчас. ${m.tip}` : B.wait ? `Миску только что меняли. Снова можно будет через несколько дней` : m.tip)}"><i class="hg-pic is-${m.k}"></i><b>${esc(m.label)}</b><small>${esc(m.end)}</small></button>`).join('')}</div>` : '';
  return `<div class="hg-bar is-${tone}" role="img" aria-label="Хлеба на ${B.days} дней, до тепла ${B.left}"><span class="hg-fill" style="width:${w}%"></span>${B.ok || w > 66 ? '' : `<em class="hg-gap" style="left:${w}%">без хлеба</em>`}</div>
    <div class="hg-ends"><span>сегодня</span><span>до тепла ${B.left} дн.</span></div>${bowls ? `<p class="hg-ask">Сколько класть в миску</p>${bowls}` : ''}`;
}
// while all eat from one pot, his own bag says nothing about his hunger: the card of the hero tells the bowl and how he holds
function hungryMe() {
  const V = S && S.hero && S.hero.hungry && typeof SIM.hgrView === 'function' ? SIM.hgrView(S) : null; if (!V || !V.pool) return null;
  const me = V.you >= 2.3 ? 'вы еле живы' : V.you >= 1.5 ? 'вы еле ходите' : V.you >= 0.7 ? 'сил меньше' : 'силы есть';
  return { txt: 'Общий котёл', small: me, warn: V.you >= 1.5, tip: `Всё зерно лежит в общем амбаре, и едите вы из общего котла. Миска сейчас: ${V.bowl.toLowerCase()}. Сколько класть, решаете вы, в «Моём деле».` };
}
