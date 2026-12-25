/* ---------- Словарик под карточкой: старое слово — сразу человеческим языком ---------- */
// The author: «Тексты должны быть … понятными сегодняшним людям … всё должно быть объяснено, что к чему и почему».
// The island speaks its own language: a gathering, a feud price, a half-share. A card that uses such a word explains it
// in one line at its own foot — nothing to click, nothing to look up. Each word is explained on the first cards that use
// it and then left alone. Reads only the text of the open card; decides nothing.
const GLOSS = [
  ['мера', 'мер(?:а|ы|у)?', 'Мера зерна', 'кормит одного взрослого месяц. Зерном здесь и едят, и платят.'],
  ['сход', 'сход(?:а|е|у|ом)?', 'Сход', 'общее собрание деревни: там судят, решают и выбирают старосту.'],
  ['сходвождей', 'сход(?:а|е|у|ом)?', 'Сход вождей', 'собираются главы всех деревень острова. У каждой деревни один голос.'],
  ['вече', 'вече', 'Вече', 'собрание всех взрослых: в этой деревне решает оно, а не вождь.'],
  ['обет', 'обет(?:а|е|у|ом|ы|ов)?', 'Обет', 'обещание при всех. Сдержите — станут уважать, нарушите — запомнят надолго.'],
  ['вира', 'вир(?:а|у|ы|е|ой)', 'Вира', 'плата роду убитого, чтобы он не мстил.'],
  ['тризна', 'тризн(?:а|е|у|ы|ой)', 'Тризна', 'поминки по умершему.'],
  ['исполу', 'исполу', 'Исполу', 'один даёт поле, другой пашет, урожай делят пополам.'],
  ['постой', 'посто(?:й|я|е|ю|ем)', 'Постой', 'жить в чужой избе и платить хозяину зерном.'],
  ['межа', 'меж(?:а|и|е|у|ой)', 'Межа', 'граница между двумя полями.'],
  ['амбар', 'общ(?:ий|его|ем|ему) амбар(?:а|е|у)?', 'Общий амбар', 'запас всей деревни: из него кормят голодных зимой.'],
  ['дружина', 'дружин(?:а|ы|е|у|ой|ник|ника|нику|ники|ников)', 'Дружина', 'вооружённые люди вождя.'],
  ['лихва', 'лихв(?:а|ы|ой|е|у)', 'Лихва', 'вернуть больше, чем взяли, то есть с процентами.'],
  ['ряд', 'ряд (?:положен|нарушен|честный|кладут|уже|о|с)|(?:честный|прошлый|нарушила?|нарушает) ряд', 'Ряд', 'договор: кто что даёт, что получает и к какому сроку.'],
  ['прежние', 'прежни(?:е|х|ми)', 'Прежние', 'народ, который жил на острове до вас. От него остались камни и курганы.'],
  ['помочане', 'помочан(?:е|ам|ами)?', 'Помочане', 'соседи, которые пришли помочь на стройке. Им ставят угощение.']
].map(([id, re, word, text]) => ({ id, word, text, re: new RegExp(`(^|[^а-яё])(?:${re})(?![а-яё])`, 'i') }));
// what this kind of question is about, for someone who meets it for the first time (a scene carries its own explanation)
const ASK_ABOUT = {
  season: 'Раз в три месяца вы решаете, на что уйдёт это время. От выбора зависит, будет ли у вас зерно, дом и уважение соседей.',
  lodge: 'Своего дома у вас нет, а в шалаше зимой болеют. Можно поселиться в чужой избе за плату зерном.',
  wed: 'Без семьи не будет детей. А когда ваш герой умрёт, вы продолжите игру за ребёнка.',
  kid: 'Ребёнок может умереть. Чем больше вы сделаете, тем вернее он поправится.',
  retainer: 'Дружина — вооружённые люди вождя. Там сытно и почётно, но в бой придётся идти по приказу.',
  ryadIn: 'Сосед предлагает договор. Если согласитесь, выполнять его придётся обоим: за нарушение судят.',
  court: 'Соседи спорят, а последнее слово за вами. Рассудите так же во второй раз — и это станет правилом деревни.',
  boss: 'Стройка идёт быстрее, если ею руководит тот, кто уже строил. Ещё по вашему выбору люди поймут, кому вы доверяете.',
  hands: 'Чем больше людей на стройке, тем быстрее она кончится. Но пока они строят, они не пашут и не добывают еду.',
  place: 'От места зависит, далеко ли людям ходить: к лесу, к воде, к полю. Ближе — меньше времени на дорогу.',
  hered: 'Сейчас после вас старосту выберут люди. Можно решить, что власть перейдёт к вашим детям.',
  faith: 'Ваша вера не такая, как у остальной деревни, и к вам относятся хуже. Можно принять их веру или держаться своей.',
  fall: 'Вы больше не вождь, но игра на этом не кончается. Решите, как жить дальше.',
  war: 'Победа приносит зерно и славу, но с войны могут вернуться не все. Смотрите, на чьей стороне сила.',
  band: 'Бродячие люди ищут, где поселиться. Примете — станет больше рук, но и едоков.',
  feud: 'У вас убили родича. По обычаю за это мстят, но можно и остановиться: тогда кровь больше не прольётся.',
  threat: 'На вашу деревню идёт чужое войско. Можно отдать зерно и избежать боя, а можно защищаться.',
  pledge: 'Есть нечего, и сосед готов дать зерно под залог. Не вернёте вовремя — залог останется у него.',
  exile: 'Человека могут выгнать из деревни навсегда. Вернуться он не сможет.'
};
const askSeen = new Map();
function askAboutRender(modal) {
  const x = typeof CHOICE !== 'undefined' && CHOICE.open != null && typeof choiceAsks === 'function' ? choiceAsks().find(y => y.id === CHOICE.open) : null;
  const t = x && ASK_ABOUT[x.k]; if (!t || modal.querySelector('.sc-about') || (askSeen.get(x.k) || 0) >= GLOSS_SHOW) return;
  askSeen.set(x.k, (askSeen.get(x.k) || 0) + 1);
  const p = document.createElement('p'); p.className = 'sc-about'; p.textContent = t;
  const work = modal.querySelector('.cm-council-work'), h = modal.querySelector('.cm-title-orn, h3');
  if (work && work.firstElementChild) work.firstElementChild.after(p); else if (h) h.after(p);
}
const GLOSS_SHOW = 3; // cards a word is explained on
const glossSeen = new Map();
function glossRender(box) {
  const modal = box && !box.hidden && box.querySelector('.cm-modal');
  if (!modal || modal.dataset.gloss || !S || typeof heroOn !== 'function' || !heroOn()) return;
  modal.dataset.gloss = '1';
  askAboutRender(modal);
  const q = typeof CHOICE !== 'undefined' && CHOICE.open != null && (S.hero.asks || []).find(x => x.id === CHOICE.open), z = q && q.scene != null && S.scenes && S.scenes.open.find(s => s.id === q.scene), elder = !!z && z.key.startsWith('elder.'); // the chiefs' gathering is not the village's
  const text = modal.innerText || '', hit = GLOSS.filter(w => w.id !== (elder ? 'сход' : 'сходвождей') && (glossSeen.get(w.id) || 0) < GLOSS_SHOW && w.re.test(text)).slice(0, 3);
  if (!hit.length) return;
  for (const w of hit) glossSeen.set(w.id, (glossSeen.get(w.id) || 0) + 1);
  const el = document.createElement('div');
  el.className = 'gl-notes';
  el.innerHTML = hit.map(w => `<p><b>${esc(w.word)}</b> — ${esc(w.text)}</p>`).join('');
  const foot = modal.querySelector('.cm-foot');
  if (foot) foot.before(el); else modal.append(el);
}
if (typeof MutationObserver !== 'undefined' && $('focus')) new MutationObserver(() => glossRender($('focus'))).observe($('focus'), { childList: true, attributes: true, attributeFilter: ['hidden'] });

// «4,2 меры» says nothing to a newcomer; «еды на 4 месяца» does (60-step: a grown person eats 0.033 a day)
function foodFor(v) {
  const w = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  const m = Math.floor((v || 0) / 0.99 + 0.15);
  if (!(v > 0.1)) return 'еды нет';
  return m < 1 ? 'еды меньше чем на месяц' : m >= 12 ? `еды на ${m >= 24 ? `${Math.floor(m / 12)} ${w(Math.floor(m / 12), 'год', 'года', 'лет')}` : 'год с лишним'}` : `еды на ${m} ${w(m, 'месяц', 'месяца', 'месяцев')}`;
}
