/* ---------- Срок слова: обещание не нарушается молча ----------
   Playing by hand the hero vowed three measures before the whole gathering, had twelve in store when the term came — and
   the word was broken in silence: the page never said the day had come. A word is the strongest thing the player has said
   himself, so its last days are a turn of the story, not a line in a list. The scenes round a vow (58-scenes-echo, and
   «ждёт обещанного зерна» in 58-scene) come by the rhythm of scenes and may not come at all; this is the net under them:
   two days before the term an open word of the hero that he can still keep, put off or break stops time and asks.
   Only words the hero keeps by his own hand are asked about: grain by word or vow, an own house vowed at a feast, a seat
   or a strip promised in winter. The rest (a vote, a surety, silence) end by themselves. */
const OATH_ASK = 2; // days before the term
ASK_OPT.push('keep', 'delay', 'part', 'break');
ASK_DAYS.oath = OATH_ASK;
const vowDeed = o => o.k === 'vow' && (o.what.do === 'house' || o.what.do === 'beast');
// what is still missing for a vow that is kept by a deed
// the title says what was promised and to whom: «Подходит срок вашего слова» stood over every one of them
function oathTitle(S, o, a, b, what) {
  const v = o.what.v || 0, g = S._g.get(o.what.g), nth = (S.oaths || []).filter(x => x.by === a.id && x.id !== o.id && x.t < o.t && (what === 'grain' ? x.k === 'vow' && x.what.do === 'grain' : x.k === o.k)).length, late = !!o.late;
  if (what === 'word') return late ? `Отсрочка вышла: ${b.name} ждёт ${fmtM(v)} зерна` : nth % 2 ? `${b.name} скоро придёт за обещанным: ${fmtM(v)} зерна` : `Скоро отдавать ${nameCase(b, 'dative')} ${fmtM(v)} зерна`;
  if (what === 'grain') { const to = g && !g.dead ? `«${g.name}»` : 'деревни'; return late ? `Амбар ${to} всё ещё ждёт ваши ${fmtM(v)}` : o.at === 'gather' || o.what.at === 'gather' ? [`В амбар ${to} обещано ${fmtM(v)}. Пора нести`, `${b.name} считает дни: за вами ${fmtM(v)} в общий амбар`, `Обещанные амбару ${fmtM(v)} всё ещё у вас`][nth % 3] : [`На пиру вы обещали амбару ${fmtM(v)}. Срок подходит`, `Пир забыли, а ваши ${fmtM(v)} для амбара помнят`, `В амбар ${to} обещано ${fmtM(v)}. Пора нести`][nth % 3]; }
  if (what === 'house') return late ? 'Обещанной избы всё ещё нет, а срок снова выходит' : 'Обещали поставить избу. Срок подходит';
  if (what === 'beast') return late ? `${o.what.nick} всё ещё ходит по лесу, а срок снова выходит` : `Обещали добыть зверя: ${o.what.nick}. Срок подходит`;
  return o.what.w === 'seat' ? `${b.name} ждёт места рядом с вами: весной вы обещали` : o.what.w === 'land' ? `${b.name} ждёт обещанную полосу у ручья` : `${b.name} ждёт того, что вы обещали весной`;
}
const vowLack = o => (o.what.do === 'house' ? 'своей избы у вас пока нет' : o.what.do === 'beast' ? `${o.what.nick} всё ещё ходит по лесу` : '');
function oathAsk(S, o) {
  const a = heroDeciding(S); if (!a || o.by !== a.id || o.due == null || o.due - S.tick > OATH_ASK || o.due < S.tick || o.asked === o.due) return;
  const what = o.k === 'vow' ? o.what.do : o.k === 'grain' ? 'word' : o.k === 'spring' && SPRING[o.what.w].act ? 'spring' : '';
  if (!what || askOpen(S, 'oath', x => x.oath === o.id)) return;
  const b = S._a.get(o.to), v = o.what.v || 0, has = Math.max(0, a.wealth), grain = what === 'grain' || what === 'word', bar = what === 'spring' ? springBar(S, o, a) : '', enough = !bar && (!grain || has >= v);
  if (!b || (what === 'word' && !enough && S.scenes && S.scenes.mem[`oath.short:${o.id}`])) return; // he has already chosen to say nothing
  o.asked = o.due;
  const own = homeWord(a, b), W = o.wit.map(id => S._a.get(id)).filter(m => m && m !== b), ear = W.slice(0, 3).map(m => m.name).join(', ');
  const opts = [], deed = what === 'house' || what === 'beast'; // kept by the deed itself, not by a sack carried over
  if (enough && !deed) opts.push(['keep', what === 'grain' ? `Внести ${fmtM(v)} в общий амбар` : what === 'word' ? `Отдать ${nameCase(b, 'dative')} ${fmtM(v)}` : SPRING[o.what.w].act,
    what === 'spring' ? `${springTip(S, o)}. Слово будет сдержано.` : `Слово сдержано. ${W.length ? `${b.name} и все, кто его слышал, станут` : `${b.name} ${fem(b, 'станет', 'станет')}`} доверять вам больше.${has - v < 1 ? ' Но себе почти ничего не останется.' : ` Вам останется ${fmtM(has - v)}.`}`]);
  if (what === 'word' && !enough && has >= 0.5) opts.push(['part', `Отдать сколько есть: ${fmtM(has)}`, `Остальное — через месяц. ${b.name} увидит, что вы не прячетесь, но себе не останется ничего.`]);
  if (!o.late) opts.push(['delay', `Попросить ${nameCase(b, 'accusative')} подождать ${deed ? 'три месяца' : 'месяц'}`, `${own ? 'Дома согласятся.' : 'Согласится, но поморщится.'} Просить можно один раз.`]);
  opts.push(['break', 'Не сдержать слова', `${own ? `${b.name} этого не забудет` : `${b.name} будет с вами в ссоре`}${W.length ? ', остальные станут верить вам меньше' : ''}. О вас пойдёт худая слава.`]);
  const at = Math.max(1, S.tick - o.t);
  ask(S, 'oath', { oath: o.id, who: b.id, def: opts.some(p => p[0] === 'keep') ? 'keep' : opts.some(p => p[0] === 'delay') ? 'delay' : 'break', title: oathTitle(S, o, a, b, what), about: `Вы обещали ${oathText(S, o)}.`,
    why: [W.length ? `это слышали ${ear}${W.length > 3 ? ' и другие' : ''}` : 'слово дано с глазу на глаз', `слово дано ${nameCase(b, 'dative')} ${at < 45 ? `${at} ${pl(at, 'день', 'дня', 'дней')} назад` : `${Math.round(at / 30)} ${pl(Math.round(at / 30), 'месяц', 'месяца', 'месяцев')} назад`}`,
      grain && !enough ? `обещано ${fmtM(v)}, а у вас ${fmtM(has)}` : deed ? vowLack(o) : bar, o.late ? 'один раз вам уже дали отсрочку' : ''].filter(Boolean), opts });
}
function oathAskResolve(S, a, x, opt, late, said) {
  const o = oathById(S, x.oath), b = o && S._a.get(o.to);
  if (!o || o.st !== 'open' || o.by !== a.id || !b) return said('Поздно: это слово уже кончилось', false);
  const own = homeWord(a, b);
  let not = ''; // he meant to keep it and could not: said first, so that a click never quietly turns into another answer
  if (opt === 'keep') {
    const r = oathKeepCmd(S, { by: a.id, id: o.id, to: o.to });
    if (r.ok) return said(o.k === 'spring' ? `Слово сдержано: ${o.why}` : o.k === 'vow' ? `${fmtM(o.what.v)} в общем амбаре. Обещали при всех — и сделали при всех` : `${b.name} ${fem(b, 'пересчитал', 'пересчитала')} мешки и ${fem(b, 'кивнул', 'кивнула')}. Слово сдержано`);
    const g = S._g.get(o.what.g);
    if (o.k !== 'grain' && (!g || g.dead)) { oathEnd(S, o, 'void', 'деревни, которой дано слово, больше нет'); return said('Деревни, которой вы дали слово, больше нет. Вы никого не подвели: слово потеряло силу'); }
    not = `Сдержать не вышло: ${r.why}. `; opt = o.late ? 'break' : 'delay';
  }
  if (opt === 'part') { const v = oathPay(S, o, Infinity); oathDelay(S, o, 30); bump(b, a, 0.04); return said(`${b.name} ${fem(b, 'взял', 'взяла')} ${fmtM(v)}. Осталось отдать ${fmtM(o.what.v)} за месяц`); }
  if (opt === 'delay') { oathDelay(S, o, vowDeed(o) ? 90 : 30); if (!own) bump(b, a, -0.04); return said(`${not}${own ? `${b.name} ${fem(b, 'вздохнул', 'вздохнула')} и ${fem(b, 'согласился', 'согласилась')}` : `${b.name} ${fem(b, 'поморщился', 'поморщилась')}, но ${fem(b, 'согласился', 'согласилась')}`}: у вас ещё ${vowDeed(o) ? 'три месяца' : 'месяц'}`); }
  oathEnd(S, o, 'broken', late || not ? 'срок вышел, а слово не сдержано' : `${fem(a, 'отказался', 'отказалась')} от своего слова`);
  return said(`${not}Слово нарушено. ${own ? `${b.name} молчит третий день` : `${b.name} отвернулся при встрече`.replace('отвернулся', fem(b, 'отвернулся', 'отвернулась'))}${o.wit.length ? ', а соседи пересказывают, как вы обещали' : ''}`);
}
