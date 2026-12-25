/* ---------- «Девять дней»: the table of the search (docs/NINE_DAYS.md) ---------- */
// Somebody has harmed the hero in the night. On the left: what is meant for tonight, the three marks and the four people
// with the same three features, so that the eye can lay one upon the other. On the right: what may be done today, or what
// may be asked of the one picked. The rules and every word are the engine's (58-nine): the page shows nineView and sends
// nineAct. While the page is open the world under it stands; one day passes between two mornings.
// Looks and small helpers are those of «Одна зима» (49-winter).
const NINE = { on: false, stage: '', sel: 0, res: null, note: '', ask: false, help: false, busy: false, run: 0, back: false };
const nineOpen = W => !!W && (W.ph !== 'end' || !W.seen);
const NINE_ICO = {
  foot: '<path d="M8 3c2 0 3.2 2 3.2 5 0 2-.7 3-.7 4.500h-5C5.5 11 4.5 10 4.5 8 4.5 5 6 3 8 3zM5.8 14.500h4.600c0 2-.8 3-2.3 3s-2.3-1-2.3-3z"/>', hand: '<path d="M2 14c5 0 6-8 10-8 2.5 0 3.7 1.5 3.7 3.500S14.5 13 12 13C8 13 7 6 2 6M15 12l3 3"/>',
  dog: '<path d="M3 7l3-3.500L8 6h4l2-2.500L17 7l-1.5 2v4c0 2-2.5 4-5.5 4s-5.5-2-5.5-4V9L3 7zM8 10h.01M12 10h.01M10 13v1"/>', limp: '<circle cx="9" cy="4" r="1.8"/><path d="M9 6.500v5l-3 6M9 11.500l3 2.500v3.500M9 8l5 1.500M14.5 9v8.5"/>',
  tall: '<path d="M5 3v14M3 5l2-2 2 2M3 15l2 2 2-2"/><circle cx="13" cy="5" r="1.8"/><path d="M13 7.500V13l-1.8 4M13 13l1.8 4M10.5 10h5"/>', coat: '<path d="M7 3l3 2 3-2 4 3-1.5 3.500L14 9v8H6V9l-1.5.5L3 6l4-3z"/>',
  barn: '<path d="M3 9l7-6 7 6M5 8v9h10V8M8.5 17v-5h3v5"/>', yes: '<path d="M4 10.500l4 4 8-9"/>', no: '<path d="M5 5l10 10M15 5L5 15"/>', crowd: '<circle cx="6" cy="7" r="2"/><circle cx="14" cy="7" r="2"/><circle cx="10" cy="5.5" r="2"/><path d="M2.5 16c0-3.5 1.5-5 3.5-5M17.5 16c0-3.5-1.5-5-3.5-5M6.5 16.500c0-4 1.3-6 3.5-6s3.5 2 3.5 6"/>'
};
const nineSvg = (k, w) => NINE_ICO[k] ? winIco(NINE_ICO[k], w) : winSvg(k, w);
function nineRoot() {
  let el = $('nineTable');
  if (!el) { el = document.createElement('section'); el.id = 'nineTable'; el.className = 'wn wd'; el.hidden = true; el.setAttribute('aria-label', 'Девять дней'); document.body.appendChild(el); el.addEventListener('click', nineClick); }
  return el;
}
function nineShow(on) {
  NINE.on = on; document.body.classList.toggle('nine-on', on); nineRoot().hidden = !on;
  if (on) { if (typeof ffEnd === 'function') ffEnd(); NINE.back = playing; playing = false; clockCredit = 0; if ($('focus')) $('focus').hidden = true; syncPlay(); }
}
function nineLeave() { NINE.run++; NINE.busy = false; NINE.stage = ''; NINE.res = null; nineShow(false); }
function nineLive() {
  if (S.hero && S.hero.nine) S.hero.nine.seen = 1; mainRunner.reset(); nineLeave();
  if (typeof focusHeroYard === 'function' && heroA()) focusHeroYard({ force: true });
  if (typeof speedTo === 'function') speedTo('days');
  heroRender(true); ui(true); if (NINE.back) { playing = true; syncPlay(); }
}
function nineSend(o) {
  if (NINE.busy) return;
  const was = SIM.nineView(S), r = SIM.nineAct(S, o);
  if (!r.ok) { NINE.note = r.why; nineDraw(); return; }
  NINE.note = ''; NINE.sel = 0; NINE.res = r.text ? { ...r, ph: was.ph, who: r.who || (was.ph === 'talk' ? was.talk.who : 0) } : null;
  if (r.end) mainRunner.reset();
  nineDraw();
}
async function nineGo() {
  if (NINE.busy) return;
  NINE.res = null; if (SIM.nineView(S).ph !== 'over') { nineDraw(); return; }
  const run = NINE.run; NINE.busy = true; NINE.stage = 'days'; nineDraw(); mainRunner.reset();
  await Promise.all([new Promise(resolve => mainRunner.advance(1, resolve)), winWait(620)]);
  if (run !== NINE.run) return;
  NINE.busy = false; const q = SIM.nineNext(S); mainRunner.reset(); NINE.stage = 'play';
  if (!q.ok && !(SIM.nineView(S) || {}).end) { nineLeave(); return; } nineDraw();
}
function nineClick(ev) {
  const b = ev.target.closest('[data-nd]'); if (!b || b.disabled) return;
  const [k, x, y] = b.dataset.nd.split(':');
  if (k === 'pick') { if (NINE.res || NINE.busy) return; NINE.sel = NINE.sel === +x ? 0 : +x; NINE.note = ''; nineDraw(); return; }
  if (k === 'act') { nineSend({ op: x, to: y === 'place' || y === 'home' ? y : +y || 0 }); return; }
  if (k === 'next') { nineGo(); return; } if (k === 'live') { nineLive(); return; }
  if (k === 'help') NINE.help = !NINE.help; else if (k === 'exit') NINE.ask = !NINE.ask; else if (k === 'quit') { NINE.ask = false; SIM.nineQuit(S); mainRunner.reset(); NINE.res = null; }
  nineDraw();
}
addEventListener('keydown', ev => {
  if (!NINE.on) return;
  const inside = ev.target.closest && ev.target.closest('#nineTable button');
  if (ev.key === 'Tab' || (inside && (ev.key === 'Enter' || ev.key === ' '))) { ev.stopPropagation(); return; }
  ev.stopPropagation();
  if (ev.key === 'Enter' || ev.key === ' ') { const b = $('nineTable').querySelector('[data-main]'); if (b) { ev.preventDefault(); b.click(); } }
  else if (ev.key === 'Escape') { NINE.help = NINE.ask = false; NINE.sel = 0; nineDraw(); }
}, true);

/* --- drawing --- */
const ninePort = (id, tag) => winPort(id, 'd' + tag);
const nineBtn = (a, more = '') => `<button type="button" class="wn-act${a.bad ? ' bad' : ''}" data-nd="act:${a.op}:${a.to || 0}"${more}><span class="wn-l">${esc(a.label)}</span>${a.note ? `<small>${esc(a.note)}</small>` : ''}</button>`;
const nineBar = v => `<span class="wd-bar" role="img" aria-label="${esc(`${v.crowd}: ${v.bel} из ${v.top}, нужно ${v.need}`)}">${Array.from({ length: v.top }, (_, i) => `<i class="${i < v.bel ? v.bel >= v.need ? 'yes' : 'on' : ''}${i === v.need - 1 ? ' goal' : ''}"></i>`).join('')}</span>`;
function nineHead(v) {
  const dots = Array.from({ length: 9 }, (_, i) => `<i class="${i + 1 < v.day ? 'was' : i + 1 === v.day ? 'now' : ''}"></i>`).join('');
  return `<header class="wn-head"><div class="wn-name"><strong>Девять дней</strong><small>${esc(v.whom)}?</small></div>
    <div class="wn-weeks" title="На девятый день вы называете виновного при всей деревне">${winSvg('sun')}<span>${v.ph === 'talk' || v.ph === 'judge' || v.ph === 'name' ? 'Сход' : `День ${v.day} из 9`}</span><span class="wn-dots">${dots}</span></div>
    <div class="wn-num" title="Чтобы вас послушали на сходе, нужно дойти до черты"><small>${esc(v.crowd)}</small>${nineBar(v)}</div>
    <button type="button" class="wn-mini" data-nd="help">Как играть</button><button type="button" class="wn-mini" data-nd="exit">Бросить</button></header>`;
}
function nineSign(v, s) {
  const to = s.i === 2 ? v.wit.id : 'place', acts = s.i === 2 ? v.wit.acts : v.place, a = v.ph === 'day' && acts.find(q => q.op === (s.got ? `chk${s.i}` : s.i === 2 ? 'ask' : 'look'));
  const st = s.got ? s.sure ? `<em class="yes">${nineSvg('yes', 15)} проверено</em>` : `<em>${s.tip ? esc(`${s.tip.by}: «${s.tip.ok ? 'верно' : 'подстроено'}»`) : 'может быть ложной'}</em>` : '';
  return `<li class="wd-sign${s.got ? s.sure ? ' sure' : '' : ' none'}">${nineSvg(s.k, 30)}<div><small>${esc(s.n)}</small><b>${s.got ? esc(s.text) : s.lost ? 'уже не узнать' : 'пока не знаете'}</b>${st}</div>${a ? `<button type="button" class="wn-mini" data-nd="act:${a.op}:${to}">${s.got ? 'Проверить' : s.i === 2 ? 'Спросить' : 'Искать'}</button>` : ''}</li>`;
}
const nineTags = (v, p) => [p.gone ? '<span class="wn-chip no">ушёл из деревни</span>'.replace('ушёл', p.sex === 'f' ? 'ушла' : 'ушёл') : '', p.was ? `<span class="wn-chip ${p.was === 'no' ? 'no' : 'yes'}">${p.was === 'no' ? 'той ночью не спал дома' : 'той ночью был дома'}</span>`.replace('спал', p.sex === 'f' ? 'спала' : 'спал').replace('был ', p.sex === 'f' ? 'была ' : 'был ') : '',
  p.eyes ? `<span class="wn-chip ${{ slip: 'no', shut: 'mid' }[p.eyes] || 'yes'}">${{ slip: p.sex === 'f' ? 'проговорилась' : 'проговорился', tried: p.sex === 'f' ? 'прибежала помочь' : 'прибежал помочь', red: 'ни при чём', clean: 'ни при чём', shut: 'не станет с вами говорить' }[p.eyes]}</span>` : '', p.sack ? `<span class="wn-chip ${v.sackK === 'no' ? 'yes' : 'no'}">${v.sackK === 'no' ? 'находку подбросили' : 'под крыльцом нашли ' + esc(p.sack)}</span>` : ''].join('');
function ninePerson(v, p, fresh = []) {
  const clear = p.eyes === 'red' || p.eyes === 'clean' || p.was === 'ok', aim = v.plan && v.plan.who === p.id;
  return `<button type="button" class="wn-face wd-man${NINE.sel === p.id ? ' on' : ''}${clear ? ' clear' : ''}${p.gone ? ' lock' : ''}" data-id="${p.id}" data-nd="pick:${p.id}"${v.ph === 'day' ? '' : ' disabled'} aria-label="${esc(`${p.name}, ${p.temper}`)}">
    <span class="wn-por">${ninePort(p.id, 'm' + p.id)}</span>${aim ? `<span class="wn-aim">${winSvg(v.plan.icon, 15)}</span>` : ''}<strong>${esc(p.name)}</strong><small>${esc(p.temper)}</small>
    <ul>${p.marks.map((m, i) => `<li class="${m.fit > 0 ? 'yes' : m.fit < 0 ? 'no' : ''}${fresh.includes(i) ? ' new' : ''}">${nineSvg(v.signs[i].k, 17)}<span>${esc(m.text)}</span>${m.fit ? nineSvg(m.fit > 0 ? 'yes' : 'no', 15) : ''}</li>`).join('')}</ul>
    <span class="wd-why">${winSvg('heart', 15)} ${esc(p.why)}</span><span class="wn-chips">${nineTags(v, p)}</span></button>`;
}
function nineCoach(v) {
  const all = v.people.filter(p => p.all && p.eyes !== 'red' && p.eyes !== 'clean' && p.was !== 'ok'), slip = v.people.find(p => p.eyes === 'slip'), three = v.signs.every(s => s.got);
  if (v.people.some(p => p.eyes === 'tried')) return 'Выходит, виноватых нет. Созовите людей и скажите это вслух.';
  if (slip) return `${slip.name} уже знает, что вы знаете. Одного слова людям мало. На сходе спросят: где был той ночью, что указывает, зачем.`.replace('где был', slip.sex === 'f' ? 'где была' : 'где был');
  if (v.clash) return 'Все три приметы есть, а не подходит никто. Значит, одна из них ложная: кто-то подстроил или соврал. Проверяйте.';
  if (three && all.length === 1) return `Всё указывает на одного человека: ${all[0].name}. Но приметы скажут только, кто там был. Зачем, может сказать только ${all[0].sex === 'f' ? 'она сама' : 'он сам'}.`;
  if (v.day === 2) return `Пока вы знаете одну примету, и подходит она двоим. Найдите ещё две: одна на месте, вторую ${v.wit.sex === 'f' ? 'видела' : 'видел'} ${v.wit.name}.`;
  return 'Одно дело в день. На сходе вам нужно ответить на три вопроса: где был человек той ночью, что на него указывает и зачем ему это. Каждый хороший ответ переубедит одного-двух.';
}
// is it enough? every good answer turns one or two of the eight
const nineHopeP = (v, p) => `<p class="wn-tip wd-hope${p.hope >= v.need ? ' yes' : ''}">${v.bel ? `Сейчас вам ${v.bel === 1 ? 'верит' : 'верят'} ${v.bel} из ${v.top}` : 'Сейчас вам не верит никто'}. ${p.hope > v.bel ? `С такими ответами ${p.hope === 1 ? 'поверит один' : `поверят до ${p.hope}`}` : 'Ответить пока нечем'}, а нужно ${v.need}.${p.hope >= v.need ? ' Этого может хватить.' : ''}</p>`;
// what he will answer the people with, if he names this one: the three questions of the ninth day
const nineHas = (v, p) => { const f = p.sex === 'f', row = (q, n, t) => `<li class="${n > 1 ? 'yes' : n ? '' : 'no'}">${nineSvg(n ? 'yes' : 'no', 16)}<span><b>${q}</b> ${t}</span></li>`;
  return `<h4>Если назвать ${esc(SIM.nameCase(p, 'accusative'))}, на сходе спросят</h4><ul class="wd-has">${row(`Где ${f ? 'она была' : 'он был'} ночью?`, p.has.where, ['ответить нечем', 'есть что сказать, но слабо', 'соседи подтвердят'][p.has.where])}${row(`Что на ${f ? 'неё' : 'него'} указывает?`, p.has.marks, ['ничего', 'примета, но её не проверяли', 'проверенная примета'][p.has.marks])}${row(`Зачем ${f ? 'ей' : 'ему'} это?`, p.has.why, p.has.why ? 'причина есть' : 'пока не знаете')}</ul>${nineHopeP(v, p)}`; };
function nineSide(v) {
  const p = NINE.sel && v.people.find(x => x.id === NINE.sel);
  if (p) {
    const ways = p.acts.filter(a => a.group === 'eyes'), rest = p.acts.filter(a => a.group !== 'eyes');
    return `<div class="wn-who"><span class="wn-por">${ninePort(p.id, 'b')}</span><div><h2>${esc(p.name)}</h2><p>${esc(yearsW(p.age))} · ${esc(p.temper)}</p></div><button type="button" class="wn-x" data-nd="pick:${p.id}" aria-label="Закрыть">×</button></div>
      <p class="wn-text">${esc(p.tip)}</p>${p.red ? `<p class="wn-tip">${esc(`${p.name} ${p.red}.`)}</p>` : ''}${p.gone ? '<p class="wn-tip">Говорить больше не с кем.</p>' : ''}
      ${rest.length ? `<div class="wn-acts">${rest.map(a => nineBtn(a)).join('')}</div>` : ''}
      ${ways.length ? `<h4>Поговорить с глазу на глаз</h4><p class="wn-tip">Только один раз. Поймёте, что за человек, — услышите правду. Не поймёте — больше ни слова.</p><div class="wn-acts">${ways.map(a => nineBtn(a)).join('')}</div>` : ''}${p.was === 'ok' || p.eyes === 'red' || p.eyes === 'clean' ? '' : nineHas(v, p)}`;
  }
  if (v.ph === 'name') return `<h2>Все собрались. Кого вы назовёте?</h2><p class="wn-text">Человек будет отвечать, а вы доказывать. Потом люди решат, верить ли вам.</p>
    <div class="wo-who">${v.people.map(q => `<button type="button" class="wn-act" data-nd="act:name:${q.id}"><span class="wn-por">${ninePort(q.id, 'l' + q.id)}</span><span><b class="wn-l">${esc(q.name)}</b><small>${q.gone ? q.sex === 'f' ? 'её здесь уже нет' : 'его здесь уже нет' : `${q.marks.filter(m => m.fit > 0).length} из ${v.signs.filter(s => s.got).length} примет · поверят до ${q.hope}`}</small></span></button>`).join('')}
    <button type="button" class="wn-act" data-nd="act:name:0"><span><b class="wn-l">Никто из них</b><small>${v.people.some(q => q.eyes === 'tried') ? 'вы знаете, как было' : 'и люди разойдутся'}</small></span></button></div>`;
  const onCard = a => /^(look|ask|chk\d)$/.test(a.op), wit = v.wit.acts.filter(a => !onCard(a)), place = v.place.filter(a => !onCard(a)), rest = wit.length + place.length; // the marks have their own buttons
  return `<h2>Что сделаете сегодня?</h2><p class="wn-text">${esc(nineCoach(v))}</p>
    ${place.length ? `<h4>На месте</h4><div class="wn-acts">${place.map(a => nineBtn(a)).join('')}</div>` : ''}
    ${wit.length ? `<div class="wd-wit"><span class="wn-por">${ninePort(v.wit.id, 'w')}</span><h4>${esc(v.wit.name)}</h4></div><div class="wn-acts">${wit.map(a => nineBtn(a)).join('')}</div>` : ''}
    <h4>${v.home.some(a => a.op === 'well') ? 'Дома и у колодца' : 'Дома'}</h4><div class="wn-acts">${v.home.map(a => nineBtn(a)).join('')}</div>
    <p class="wn-tip wd-hint">Или выберите слева: примету, чтобы найти или проверить; человека, чтобы узнать, где он был той ночью, или поговорить с глазу на глаз.</p>
    ${v.early ? '<h4>Или</h4><div class="wn-acts"><button type="button" class="wn-act" data-nd="act:early:0"><span class="wn-l">Созвать людей сегодня</span><small>не дожидаясь девятого дня</small></button></div>' : ''}`;
}
function nineFx(v, l) {
  const nm = id => esc((v.people.find(p => p.id === id) || {}).name || ''), li = (c, i, t) => `<li class="${c}">${i}<span>${t}</span></li>`, por = id => `<span class="wn-por">${ninePort(id, 'r' + id)}</span>`, sg = i => nineSvg(v.signs[i].k, 24), f1 = q => (v.people.find(p => p.id === q) || {}).sex === 'f';
  return l.map(f => f.bel ? li(f.bel > 0 ? 'yes' : 'no', nineSvg('crowd', 24), f.bel > 0 ? 'Вам верят больше' : 'Вам верят меньше') : f.sign !== undefined ? li('key', sg(f.sign), `Новая примета: <b>${esc(f.text)}</b>`) : f.sure !== undefined ? li('yes', sg(f.sure), `Проверено: <b>${esc(f.text)}</b>`)
    : f.fake !== undefined ? li('key', sg(f.fake), `Примета была ложной. На самом деле: <b>${esc(f.text)}</b>`) : f.tip !== undefined ? li('', sg(f.tip), f.no ? 'Вам сказали: примета ложная' : 'Вам сказали: примета верная') : f.why ? li('key', por(f.why), esc(f.text))
      : f.was ? li(f.no ? 'no' : 'yes', por(f.was), `<b>${nm(f.was)}</b>: ${f.no ? (f1(f.was) ? 'той ночью не спала дома' : 'той ночью не спал дома') : (f1(f.was) ? 'была дома' : 'был дома')}`) : f.slip ? li('no', por(f.slip), `<b>${nm(f.slip)}</b>: ${f1(f.slip) ? 'проговорилась' : 'проговорился'}`) : f.clear ? li('yes', por(f.clear), `<b>${nm(f.clear)}</b>: ни при чём`)
        : f.tried ? li('key', por(f.tried), 'Теперь вы знаете, как всё было') : f.shut ? li('', por(f.shut), `<b>${nm(f.shut)}</b>: больше с вами не заговорит`) : f.sack ? li('no', por(f.sack), `<b>${nm(f.sack)}</b>: под крыльцом нашли ${esc(f.text)}`) : f.found ? li('key', winSvg('key', 24), f.no ? 'Находку подбросили' : 'Находка настоящая') : f.gone ? li('no', por(f.gone), `<b>${nm(f.gone)}</b>: ${f1(f.gone) ? 'ушла' : 'ушёл'} из деревни`)
          : f.lost ? li('no', winSvg('moon', 24), 'Вторую примету уже не найти') : f.mute ? li('no', winSvg('talk', 24), `${esc(v.wit.name)} больше ничего не скажет`) : f.lock ? li('yes', winSvg('road', 24), 'Никто не уйдёт из деревни до схода') : f.grain ? li('', winSvg('sack', 24), `${f.grain > 0 ? '+' : '−'}${esc(winGrain(Math.abs(f.grain)))}`) : '').join('');
}
// aside, so that the eye sees what has changed on the board; over it only on a narrow screen
const nineBox = (name, html) => innerWidth > 820 ? `<article class="wn-res" role="dialog" aria-label="${esc(name)}">${html}</article>` : `<div class="wn-over"><article class="wn-card" role="dialog" aria-label="${esc(name)}">${html}</article></div>`;
function nineResHtml(v) {
  const r = NINE.res, fx = nineFx(v, r.fx), o = r.other, ofx = o ? nineFx(v, o.fx) : '', last = v.ph === 'over' && v.day >= v.last;
  return nineBox(r.title, `<h2>${esc(r.title)}</h2><p class="wn-text">${esc(r.text)}</p>${fx ? `<ul class="wn-fx">${fx}</ul>` : ''}
    ${o ? `<section class="wn-chief"><h4>${o.beat ? 'Ночью. Вы успели' : 'А ночью'}</h4><p class="wn-text">${esc(o.text)}</p>${ofx ? `<ul class="wn-fx">${ofx}</ul>` : ''}</section>` : ''}
    <button type="button" class="wn-go" data-nd="next" data-main>${v.ph === 'over' ? last ? 'Собрать людей' : 'К следующему дню' : 'Дальше'}</button>`);
}
function nineAskHtml(v) {
  const q = v.ask; return nineBox(q.name, `<div class="wn-who">${q.who ? `<span class="wn-por">${ninePort(q.who, 'q')}</span>` : `<span class="wo-ico">${winSvg(q.id === 'gift' ? 'sack' : q.id === 'mob' ? 'fist' : 'talk', 34)}</span>`}<div><small>Вечером</small><h2>${esc(q.name)}</h2></div></div><p class="wn-text big">${esc(q.text)}</p>
    <div class="wn-acts">${q.opts.map(o => `<button type="button" class="wn-act" data-nd="act:${o.op}:0"><span class="wn-l">${esc(o.label)}</span></button>`).join('')}</div>`);
}
function nineTalkHtml(v, over) {
  const G = v.talk, up = NINE.res ? NINE.res.fx.reduce((s, f) => s + (f.bel || 0), 0) : 0;
  return `<main class="wn-main"><div class="wn-left wd-court"><div class="wd-say"><span class="wn-por">${ninePort(G.who, 't')}</span><div><small>${esc(G.name)} отвечает, ${G.r + 1} из 4</small><p>${esc(G.text)}</p></div></div>
      <div class="wd-crowd"><b>${v.bel > 1 ? `Вам верят ${v.bel} из ${v.top}` : v.bel ? `Вам верит один из ${v.top}` : 'Вам не верит никто'}</b><small>${v.bel >= v.need ? 'Этого хватает, чтобы решать вам.' : `Нужно ${v.need}: тогда решать будете вы.`}</small>${v.jury ? `<ul class="wd-jury">${v.jury.map((q, i) => `<li class="${i < v.bel ? 'yes' : ''}${up > 0 && i < v.bel && i >= v.bel - up || up < 0 && i >= v.bel && i < v.bel - up ? ' new' : ''}${i === v.need - 1 ? ' goal' : ''}"><span class="wn-por">${ninePort(q.id, 'y' + q.id)}</span><small>${esc(q.name)}</small></li>`).join('')}</ul>` : nineBar(v)}</div></div>
    <aside class="wn-side">${over || `${NINE.note ? `<p class="wn-news">${esc(NINE.note)}</p>` : ''}<h2>${esc(G.ask)}</h2><div class="wn-acts">${G.opts.map(o => `<button type="button" class="wn-act" data-nd="act:${o.op}:0"${o.off ? ' disabled' : ''}><span class="wn-l">${o.icon ? nineSvg(o.icon, 17) + ' ' : ''}${esc(o.label)}</span><span class="wn-r">${o.off ? `<small>${esc(o.off)}</small>` : ''}${o.sure ? '<span class="wn-gain yes">проверено</span>' : ''}${winRiskW(o.risk, o.miss)}</span></button>`).join('')}${G.hit ? '' : '<button type="button" class="wn-act" data-nd="act:hush:0"><span class="wn-l">Промолчать</span></button>'}</div>`}</aside></main>`;
}
function nineJudgeHtml(v) {
  const J = v.judge; return `<div class="wn-mid"><span class="wn-por hero">${ninePort(J.who, 'j')}</span><h1>${J.yes ? 'Вам поверили' : 'Вам не поверили'}</h1><p class="wn-text big">${esc(J.text)}</p><div class="wn-acts wo-fork">${J.opts.map(a => nineBtn(a)).join('')}</div></div>`;
}
function nineEndHtml(v) {
  const e = v.end, told = !['quit', 'gone', 'leave'].includes(e.how);
  return `<div class="wn-end ${e.ok ? 'win' : told ? 'loss' : 'quit'}"><small>${e.how === 'peace' ? 'Вы узнали правду' : e.how === 'blind' ? 'Вы никого не назвали' : !told ? 'Поиски окончены' : e.right === 'right' ? e.ok ? 'Вы нашли виновного и доказали это' : e.how === 'fled' ? 'Вы нашли виновного, но не удержали' : 'Вы нашли виновного, но не доказали' : 'Вы ошиблись'}</small><h1>${esc(e.name)}</h1><p class="wn-line">${esc(e.line)}</p>
    <div class="wn-ends"><section><h4>Что было потом</h4>${e.after.map(t => `<p>${esc(t)}</p>`).join('')}${e.back ? `<p>${esc(e.back)}</p>` : ''}</section>${told ? `<section>${e.c && S._a.has(e.c) ? `<span class="wn-por wd-who">${ninePort(e.c, 'c')}</span>` : ''}<h4>Как было на самом деле</h4>${e.hid.map(t => `<p>${esc(t)}</p>`).join('')}</section>` : ''}</div>
    <div class="wn-row"><button type="button" class="wn-go" data-nd="live" data-main>Жить дальше</button></div></div>`;
}
// the burning barn, drawn small: the first thing one sees
const NINE_FIRE = `<svg class="wd-fire" viewBox="0 0 240 130" aria-hidden="true"><defs><radialGradient id="ndGlow"><stop offset="0" stop-color="#ffb347" stop-opacity=".9"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs><ellipse cx="120" cy="74" rx="118" ry="56" fill="url(#ndGlow)"/><g class="f"><path d="M78 78c-8-22 8-30 6-50 12 10 14 22 12 30 6-6 6-14 4-20 14 12 16 30 10 42z" fill="#e2622a"/><path d="M120 76c-10-26 8-40 4-66 18 14 24 34 18 46 6-4 8-12 6-20 14 16 14 32 4 42z" fill="#f08a34"/><path d="M96 80c-4-14 6-20 6-32 8 8 12 20 8 32zM140 80c-2-10 4-16 4-24 8 8 8 16 6 24z" fill="#ffd36b"/></g><path d="M52 82l66-34 70 34v38H52z" fill="#2a1a12"/><path d="M44 86l74-40 78 40" fill="none" stroke="#120b07" stroke-width="6"/><path d="M104 120V88h30v32M104 88l30 32M134 88l-30 32" fill="none" stroke="#a4551f" stroke-width="3"/></svg>`;
function nineNewHtml(v) {
  return `<div class="wn-mid wn-camp">${v.kind === 'barn' ? NINE_FIRE : v.hurt && S._a.has(v.hurt) ? `<span class="wn-por hero">${ninePort(v.hurt, 'v')}</span>` : `<span class="wo-ico wd-big">${winSvg(v.kind === 'kin' ? 'link' : 'moon', 54)}</span>`}<h1>${esc(v.title)}</h1><p class="wn-text big">${esc(v.open)}</p>
    <p class="wn-text">По обычаю у вас девять дней. На девятый вы выходите к людям и называете того, кто это сделал. После девятого дня о таком уже не говорят.</p>
    <div class="wn-stake"><p class="yes"><b>Докажете.</b> Что с ним будет, решите вы: ${v.kind === 'barn' ? 'зерно, изгнание или прощение' : 'зерно, изгнание, кровь или прощение'}.</p><p class="no"><b>Ошибётесь.</b> За чужую вину заплатит сосед, и вам с этим жить.</p></div>
    ${NINE.note ? `<p class="wn-news">${esc(NINE.note)}</p>` : ''}<div class="wn-row"><button type="button" class="wn-go" data-nd="act:seek:0" data-main>Искать</button><button type="button" class="wn-mini" data-nd="act:leave:0">Не искать</button></div></div>`;
}
const nineHelp = v => `<div class="wn-over"><article class="wn-card"><h2>Как играть</h2><ul class="wn-help"><li><b>Цель.</b> За семь дней понять, ${esc(v.whom)}, и собрать, чем это доказать. На сходе люди должны вам поверить.</li><li><b>Приметы.</b> Их три. У каждого из четверых свои три черты. Кто подходит по всем трём, тот там был.</li><li><b>Ложь.</b> Одна примета бывает ложной: её подстроили или вам соврали. Если не подходит никто, проверяйте.</li><li><b>Разговор.</b> С каждым можно поговорить с глазу на глаз один раз. К каждому нужен свой подход: читайте, что за человек.</li><li><b>Ночь.</b> Сверху написано, что готовится сегодня. Успеете помешать — не потеряете примету, свидетеля или доверие.</li><li><b>Сход.</b> Спросят три вещи: где человек был той ночью, что на него указывает и зачем ему это. И он постарается ударить в ответ.</li></ul><button type="button" class="wn-go" data-nd="help" data-main>Понятно</button></article></div>`;
function nineDraw() {
  const el = nineRoot(); if (!NINE.on) return; const v = SIM.nineView(S); if (!v) { nineLeave(); return; } let html = '', night = false;
  const fresh = NINE.res ? NINE.res.fx.map(f => f.sign ?? f.sure ?? f.fake).filter(i => i !== undefined) : [];
  const over = NINE.res && !(NINE.res.ph === 'judge') ? nineResHtml(v) : v.ph === 'ask' ? nineAskHtml(v) : '';
  if (NINE.stage === 'days') { html = `<div class="wn-mid"><h1 class="wn-pass">${v.day >= v.last ? 'Девятый день' : `День ${v.day + 1}`}</h1></div>`; night = true; }
  else if (v.ph === 'new') { html = nineNewHtml(v); night = true; }
  else if (v.ph === 'end' && !over) html = nineEndHtml(v);
  else if (v.ph === 'judge' && !over) html = nineHead(v) + nineJudgeHtml(v);
  else if (v.ph === 'talk') html = nineHead(v) + nineTalkHtml(v, over);
  else html = `${nineHead(v)}<main class="wn-main"><div class="wn-left">
      ${v.plan ? `<div class="wn-plan${v.plan.k === 'calm' ? ' calm' : ''}">${v.plan.who ? `<span class="wn-por">${ninePort(v.plan.who, 'z')}</span>` : v.plan.k === 'hush' ? `<span class="wn-por">${ninePort(v.wit.id, 'z')}</span>` : `<span class="wd-pl">${winSvg(v.plan.icon, 26)}</span>`}<div><small>${v.plan.k === 'calm' ? 'Сегодня' : 'Что готовится на ночь'}</small><p><span><b>${esc(v.plan.text)}.</b> ${esc(v.plan.tip)}</span></p></div></div>` : ''}
      <ul class="wd-signs" aria-label="Приметы того, кто там был">${v.signs.map(s => nineSign(v, s)).join('')}</ul>
      ${v.clash && v.ph !== 'talk' ? `<p class="wn-news">${winSvg('eye', 18)} Не подходит никто. Одна примета ложная.</p>` : ''}
      <div class="wd-men">${v.people.map(p => ninePerson(v, p, fresh)).join('')}</div>
      ${v.log.length ? `<ol class="wd-log" aria-label="Прошедшие дни">${v.log.map(q => `<li><small>День ${q.n}</small><span>${esc(q.me)}${q.who && v.people.some(p => p.id === q.who) ? `: ${esc(v.people.find(p => p.id === q.who).name)}` : ''}</span></li>`).join('')}</ol>` : ''}
      </div><aside class="wn-side">${over || `${NINE.note ? `<p class="wn-news">${esc(NINE.note)}</p>` : ''}${v.ph === 'day' || v.ph === 'name' ? nineSide(v) : ''}`}</aside></main>`;
  if (NINE.help) html += nineHelp(v);
  if (NINE.ask) html += '<div class="wn-over"><article class="wn-card"><h2>Бросить искать?</h2><p class="wn-text">Тот, кто это сделал, останется вашим соседом. И вы не узнаете кто.</p><div class="wn-row"><button type="button" class="wn-go" data-nd="exit" data-main>Искать дальше</button><button type="button" class="wn-mini" data-nd="quit">Бросить</button></div></article></div>';
  const top = el.querySelector('.wn-left') ? el.querySelector('.wn-left').scrollTop : 0; el.className = `wn wd ${night ? 'night' : ''} st-${v.ph}`; el.innerHTML = html; if (top && el.querySelector('.wn-left')) el.querySelector('.wn-left').scrollTop = top;
}
// the harm comes with a day of the world, or from a save made in the middle of the search: the page opens by itself
function nineWake() {
  if (NINE.on || NINE.busy || WOO.on || WIN.on || !S || !S.hero || !S.hero.nine || !nineOpen(S.hero.nine) || S.hero.nine.a !== S.hero.id || S.hero.dead || document.body.classList.contains('title-screen')) return false;
  if (S.hero.nine.ph !== 'end' && !SIM.nineOn(S)) return false;
  if (S.hero.nine.ph === 'end' && S.hero.nine.end.how === 'gone') { S.hero.nine.seen = 1; mainRunner.reset(); return false; }
  if (mainRunner.busy) mainRunner.reset(); NINE.stage = 'play'; NINE.sel = 0; NINE.res = null; NINE.note = ''; NINE.ask = NINE.help = false; nineShow(true); nineDraw(); if (S.hero.nine.ph === 'over') nineGo(); return true;
}
setInterval(nineWake, 400);
window.__labNine = { view: () => S && S.hero ? SIM.nineView(S) : null, state: () => ({ on: NINE.on, stage: NINE.stage, busy: NINE.busy, res: !!NINE.res }), begin: o => { const q = SIM.nineBegin(S, { wait: 1, ...o }); mainRunner.reset(); nineWake(); return q; }, can: () => SIM.nineCan(S) };
