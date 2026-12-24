/* ---------- «Пять вечеров»: the table of the courting (docs/COURTING.md) ---------- */
// Two roads across the screen: the one you love and the one who gives her away; each stands somewhere between the rival
// and you, and walks before your eyes. On the right are the person you have picked and what you may do this evening.
// The rules and every word are the engine's (58-woo): the page shows wooView and sends wooAct. While the page is open the
// world under it stands; five days pass between two evenings. Looks and small helpers are those of «Одна зима» (49-winter).
const WOO = { on: false, stage: '', can: null, sel: 0, res: null, note: '', ask: false, help: false, busy: false, back: false, run: 0, beat: 0, timer: 0, flat: false, at: new Map() };
const wooOpen = W => !!W && (W.ph !== 'end' || !W.seen);
function wooRoot() {
  let el = $('wooTable');
  if (!el) { el = document.createElement('section'); el.id = 'wooTable'; el.className = 'wn wo'; el.hidden = true; el.setAttribute('aria-label', 'Пять вечеров'); document.body.appendChild(el); el.addEventListener('click', wooClick); }
  return el;
}
function wooShow(on) {
  if (on && STG.on) stageClose(true); // the question he came from was on the village's stage: one at a time
  if (!on && WOT.on) { WOT.on = false; document.body.classList.remove('woo-town'); wooTownOff(); winTownCam(false); }
  WOO.on = on; WOO.flat = !!winBook().flat; document.body.classList.toggle('woo-on', on); wooRoot().hidden = !on;
  if (on) { if (typeof ffEnd === 'function') ffEnd(); playing = false; clockCredit = 0; if ($('focus')) $('focus').hidden = true; syncPlay(); }
}
// the page before it: who decides, who else comes here, what is at stake
function wooPlanOpen(id) {
  if (WOO.on || WIN.on || NINE.on || !S || !S.hero) return false;
  const c = SIM.wooCan(S, id); if (!c) return false;
  WOO.can = c; WOO.stage = 'plan'; WOO.sel = 0; WOO.res = null; WOO.note = ''; WOO.ask = WOO.help = false; WOO.at.clear(); WOO.back = playing;
  if (mainRunner.busy) mainRunner.reset();
  wooShow(true); wooDraw(); return true;
}
function wooStart() {
  const q = SIM.wooBegin(S, WOO.can.id); mainRunner.reset();
  if (!q.ok) { WOO.note = q.why; wooDraw(); return; }
  if (typeof CHOICE !== 'undefined') CHOICE.open = null;
  WOO.stage = 'play'; wooDraw();
}
function wooLeave() { WOO.run++; clearTimeout(WOO.timer); WOO.busy = false; WOO.stage = ''; wooShow(false); }
function wooLater() { const go = WOO.back; wooLeave(); heroRender(true); ui(true); if (go) { playing = true; syncPlay(); } }
function wooLive() {
  if (S.hero && S.hero.woo) S.hero.woo.seen = 1; mainRunner.reset(); wooLeave();
  if (typeof focusHeroYard === 'function' && heroA()) focusHeroYard({ force: true });
  if (typeof speedTo === 'function') speedTo('days');
  heroRender(true); ui(true); if (WOO.back) { playing = true; syncPlay(); }
}
function wooSend(o) {
  if (WOO.busy) return;
  const was = SIM.wooView(S), r = SIM.wooAct(S, o); WOT.step = 0;
  if (!r.ok) { WOO.note = r.why; wooDraw(); return; }
  WOO.note = ''; WOO.sel = 0; WOO.res = null;
  if (r.end) { mainRunner.reset(); WOO.stage = 'end'; wooDraw(); return; }
  if (!r.table) { WOO.res = { ...r, ph: was.ph, to: o.to, plan: was.plan }; winSound(wooTone(r.fx)); }
  wooDraw();
}
async function wooGo() {
  if (WOO.busy) return;
  WOO.res = null; const ph = SIM.wooView(S).ph;
  if (ph === 'sum' || ph === 'choice') { WOO.stage = 'sum'; WOO.beat = 0; wooDraw(); wooBeat(); return; }
  if (ph !== 'over') { wooDraw(); return; }
  const run = WOO.run; WOO.busy = true; WOO.stage = 'days'; wooDraw(); mainRunner.reset();
  await Promise.all([new Promise(resolve => mainRunner.advance(5, resolve)), winWait(950)]);
  if (run !== WOO.run) return;
  WOO.busy = false; const q = SIM.wooNext(S); mainRunner.reset();
  WOO.stage = !q.ok || q.end ? 'end' : 'play'; if (WOO.stage === 'end' && !(SIM.wooView(S) || {}).end) { wooLeave(); return; } wooDraw();
}
// the two answers are said one after the other
function wooBeat() { clearTimeout(WOO.timer); if (WOO.stage !== 'sum' || WOO.beat >= 2) return; WOO.timer = setTimeout(() => { WOO.beat++; wooDraw(); wooBeat(); }, window.__winterFast ? 20 : WOO.beat ? 2600 : 900); }
function wooSum() {
  if (SIM.wooView(S).ph === 'choice') { WOO.stage = 'fork'; wooDraw(); return; }
  SIM.wooFinish(S); mainRunner.reset(); WOO.stage = 'end'; wooDraw();
}
function wooClick(ev) {
  const b = ev.target.closest('[data-wo]'); if (!b || b.disabled) return;
  const [k, x, y] = b.dataset.wo.split(':');
  if (k === 'pick') { if (WOO.res || WOO.busy || WOO.stage !== 'play') return; WOO.sel = WOO.sel === +x ? 0 : +x; wooDraw(); return; }
  if (k === 'act') { wooSend({ op: x, to: +y || 0 }); return; }
  if (k === 'next') { if (WOT.on && WOO.res && WOO.res.other && !WOT.step) { WOT.step = 1; wooDraw(); winSound(WOO.res.other.beat ? 'yes' : 'no'); } else wooGo(); return; }
  if (k === 'sum') { if (WOO.beat < 2) { clearTimeout(WOO.timer); WOO.beat++; wooDraw(); wooBeat(); } else wooSum(); return; }
  if (k === 'sound') { const c = $('villageSound'), on = !VS.on; vsToggle(on); if (c) c.checked = on; wooDraw(); return; }
  if (k === 'flat') { WOO.flat = !WOO.flat; winKeep({ ...winBook(), flat: WOO.flat ? 1 : 0 }); wooDraw(); return; }
  if (k === 'help') WOO.help = !WOO.help; else if (k === 'exit') WOO.ask = !WOO.ask; else if (k === 'begin') { wooStart(); return; } else if (k === 'later') { wooLater(); return; } else if (k === 'live') { wooLive(); return; }
  else if (k === 'quit') { WOO.ask = false; SIM.wooQuit(S); mainRunner.reset(); WOO.stage = 'end'; WOO.res = null; }
  wooDraw();
}
addEventListener('keydown', ev => {
  if (!WOO.on) return;
  const inside = ev.target.closest && ev.target.closest('#wooTable button');
  if (ev.key === 'Tab' || (inside && (ev.key === 'Enter' || ev.key === ' '))) { ev.stopPropagation(); return; }
  ev.stopPropagation();
  if (ev.key === 'Enter' || ev.key === ' ') { const b = $('wooTable').querySelector('[data-main]'); if (b) { ev.preventDefault(); b.click(); } }
  else if (ev.key === 'Escape') { WOO.help = WOO.ask = false; WOO.sel = 0; wooDraw(); }
}, true);
// every button that sent the hero to court opens the page now; where it cannot be, the old word is sent as before
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-hero-cmd^="court:"],[data-ask-opt$=":look"]'); if (!t || t.disabled || !S || !heroOn()) return;
  let id = 0;
  if (t.dataset.askOpt) { const x = choiceAsks().find(y => y.id === +t.dataset.askOpt.split(':')[0]); if (!x || x.k !== 'wed') return; id = x.who; } else id = +t.dataset.heroCmd.split(':')[1];
  if (wooPlanOpen(id)) { ev.stopPropagation(); ev.preventDefault(); }
}, true);

/* --- drawing --- */
const wooPort = (id, tag) => winPort(id, 'o' + tag);
const wooPerson = (v, k) => v.people.find(p => p.kind === k);
const wooName = (v, id) => (v.people.find(p => p.id === id) || {}).name || '';
function wooTrack(v, k, hit) {
  const p = wooPerson(v, k), r = wooPerson(v, 'r'), rival = r && !r.out, S7 = [-3, -2, -1, 0, 1, 2, 3], plan = v.plan && v.ph === 'eve' ? v.plan.hit.find(h => h[0] === k) : null, d = hit ? hit[k === 'b' ? 0 : 1] : 0;
  return `<section class="wo-track"><header><strong>${esc(p.name)}</strong> <small>${esc(p.role)}</small><span class="wn-st ${WIN_SIDE(p.side)}">${esc(p.stand)}</span></header>
    <div class="wo-road">
      <span class="wo-end no">${rival ? `<span class="wn-por">${wooPort(r.id, k + 'e')}</span><small>${esc(r.name)}</small>` : '<small>Нет</small>'}</span>
      <div class="wo-line">${S7.map(s => `<i class="${s > p.top ? 'shut' : ''}${s === 0 ? ' mid' : ''}${s >= v.need[k] ? ' ok' : ''}${s === v.need[k] ? ' goal' : ''}"${s > p.top ? ' title="Дальше — только если сделать то, чего здесь ждут"' : ''}></i>`).join('')}
        <button type="button" class="wn-face wo-tok ${WIN_SIDE(p.side)}${WOO.sel === p.id ? ' on' : ''}" style="--x:${p.side + 3}" data-id="${k}" data-wo="pick:${p.id}" aria-label="${esc(`${p.name}: ${p.stand}`)}"><span class="wn-por">${wooPort(p.id, k)}</span>${plan ? `<span class="wn-aim" title="${esc(v.plan.text)}">${winSvg(v.plan.icon, 15)}</span>` : ''}${d ? `<span class="wn-hit ${WIN_SIDE(d)}">${d > 0 ? '+' : '−'}${Math.abs(d)}</span>` : ''}</button></div>
      <span class="wo-end yes"><span class="wn-por">${wooPort(v.a, k + 'a')}</span><small>Вы</small></span></div>
    ${p.want ? `<p class="wo-want">${winSvg('heart', 16)} ${esc(p.want)}${p.done ? `. <b>${v.prom.some(q => q.to === p.name) ? 'Обещано' : 'Сделано'}</b>${p.stuck ? `, но <b class="stuck">${v.truth ? 'мешает то, что вы узнали' : 'что-то не пускает дальше'}</b>` : ''}` : ''}</p>` : `<p class="wo-want dim">${winSvg('heart', 16)} Чего хочет, вы пока не знаете</p>`}</section>`;
}
function wooHead(v) {
  const dots = Array.from({ length: 5 }, (_, i) => `<i class="${i + 1 < v.even ? 'was' : i + 1 === v.even && v.ph !== 'talk' ? 'now' : ''}${i + 1 > v.last ? ' cut' : ''}"></i>`).join('');
  return `<header class="wn-head"><div class="wn-name"><strong>Пять вечеров</strong><small>${esc(v.hero)} и ${esc(v.bname)}</small></div>
    <div class="wn-weeks" title="После пятого вечера обе семьи садятся за стол">${winSvg('moon')}<span>${['talk', 'sum', 'choice'].includes(v.ph) ? 'Последний вечер' : `Вечер ${v.even} из ${v.last}`}</span><span class="wn-dots">${dots}</span></div>
    <div class="wn-num" title="На шести деления терпение кончится, и решать станут раньше. После четвёртого родня недовольна"><small>${v.loud ? 'О вас говорят слишком много' : v.buzz ? 'О вас говорят' : 'О вас пока молчат'}</small><span class="wn-bar">${Array.from({ length: 6 }, (_, i) => `<i class="${i < v.buzz ? (i >= 3 ? 'hi' : i >= 2 ? 'md' : 'lo') : ''}"></i>`).join('')}</span></div>
    <div class="wn-num"><small>У вас</small><b>${esc(winGrain(v.wealth))}</b></div>
    ${winTools(WOT.on, WOO.flat).replace(/data-wn=/g, 'data-wo=')}<button type="button" class="wn-mini" data-wo="help">Как играть</button><button type="button" class="wn-mini" data-wo="exit">Отступиться</button></header>`;
}
const wooChip = (v, k, d, top) => { const p = wooPerson(v, k), to = winClamp(p.side + d, -3, d > 0 ? Math.max(p.side, top || p.top) : 3); return !d || to === p.side ? '' : `<span class="wn-gain ${WIN_SIDE(d)}">${d > 0 ? '▲' : '▼'} ${esc(p.name)}: ${esc(v.stands[k][to + 3])}</span>`; };
const wooBtn = (v, a, k) => `<button type="button" class="wn-act${a.bad ? ' bad' : ''}" data-wo="act:${a.op}:${a.to || 0}"${a.off ? ' disabled' : ''}><span class="wn-l">${esc(a.label)}</span><span class="wn-r">${a.cost ? `<span class="wn-cost">${esc(measW(a.cost))}</span>` : ''}${a.gain ? wooChip(v, k, a.gain, a.top) : ''}${a.gainK ? wooChip(v, 'k', a.gainK) : ''}${winRiskW(a.risk, a.miss)}</span>${a.off || a.note ? `<small>${esc(a.off || a.note)}</small>` : ''}</button>`;
function wooCoach(v) {
  const b = wooPerson(v, 'b'), k = wooPerson(v, 'k'), pn = v.plan && v.plan.to ? wooName(v, v.plan.to) : '';
  if (v.even === 1) return `Решают двое: ${b.name} и ${k.name}. Оба должны быть на вашей стороне. Начните с простого: узнайте, чего они хотят.`;
  if (!b.want && !k.want) return 'Вы до сих пор не знаете, чего они хотят. Без этого дальше хороших разговоров не продвинуться.';
  if (b.want && k.want && !b.done && !k.done && !v.open) return 'Теперь видно, чего хотят оба. Делать всё за спиной друг у друга опасно: спросите себя, кто об этом узнает.';
  if (!v.truth && v.people.some(p => p.stuck)) return 'Вы сделали то, чего здесь ждали, а дальше не идёт. Значит, вам чего-то не говорят. Расспросите друга или проследите сами.';
  if (v.hint && !v.truth) return 'Вам намекнули, что здесь не всё так просто. Стоит посмотреть своими глазами.';
  if (pn && v.even < v.last) return `Одно дело за вечер. Окажетесь сегодня там, куда ${v.asex === 'f' && wooPerson(v, 'r') ? 'собралась соперница' : wooPerson(v, 'r') && !wooPerson(v, 'r').out ? 'собрался соперник' : 'готовят отпор'}, и ничего у них не выйдет.`;
  return v.even === v.last ? 'Последний вечер перед столом. Там всё скажут вслух и при всех.' : 'Одно дело за вечер.';
}
function wooSide(v) {
  const p = WOO.sel && v.people.find(x => x.id === WOO.sel);
  if (p) {
    const know = [p.want ? `<li>${winSvg('heart')}<span><b>${esc(p.want)}</b>${p.done ? '. Вы это сделали' : ''}</span></li>` : p.kind === 'b' || p.kind === 'k' ? `<li>${winSvg('heart')}<span>Чего хочет: <i>пока не знаете</i></span></li>` : '',
      p.kind === 'r' && v.plan && v.plan.who === p.id ? `<li class="warn">${winSvg(v.plan.icon)}<span><b>${esc(v.plan.text)}</b></span></li>` : ''].join('');
    return `<div class="wn-who"><span class="wn-por">${wooPort(p.id, 'b')}</span><div><h2>${esc(p.name)}</h2><p>${esc(p.age)} · ${esc(p.role)}</p>${p.stand ? `<span class="wn-st ${WIN_SIDE(p.side)}">${esc(p.stand)}</span>` : ''}</div><button type="button" class="wn-x" data-wo="pick:${p.id}" aria-label="Закрыть">×</button></div>
      ${know ? `<ul class="wn-know">${know}</ul>` : ''}<div class="wn-acts">${p.acts.map(a => wooBtn(v, a, p.kind)).join('') || `<p class="wn-tip">${p.used ? 'Всё, что можно было рассказать, вам уже рассказали.' : p.out ? 'Здесь вам больше никто не мешает.' : 'Сегодня здесь нечего делать.'}</p>`}</div>`;
  }
  return `<h2>К кому пойдёте?</h2><p class="wn-text">${esc(wooCoach(v))}</p>
    <div class="wo-who">${v.people.filter(x => !x.out).map((x, i) => `<button type="button" class="wn-act" data-wo="pick:${x.id}"${i ? '' : ' data-main'}><span class="wn-por">${wooPort(x.id, 'l')}</span><span><b class="wn-l">${esc(x.name)}</b><small>${esc(x.role)}</small></span></button>`).join('')}</div>
    ${v.early ? '<h4>Или</h4><div class="wn-acts"><button type="button" class="wn-act" data-wo="act:early:0"><span class="wn-l">Сесть за стол сегодня</span><small>оба на вашей стороне; пока вы ждёте, может стать хуже</small></button></div>' : ''}`;
}
function wooTalkHtml(v) {
  const G = v.talk, chips = o => [wooChip(v, 'b', o.b), wooChip(v, 'k', o.k)].join('');
  const hit = G.hit ? [wooChip(v, 'b', G.hit[0]), wooChip(v, 'k', G.hit[1])].join(' ').trim() : '';
  return `<div class="wn-who">${G.who ? `<span class="wn-por">${wooPort(G.who, 't')}</span>` : `<span class="wo-ico">${winSvg('cup', 34)}</span>`}<div><small>За столом, ${G.r + 1} из 3</small><h2>${esc(G.name)}</h2></div></div><p class="wn-text">${esc(G.text)}</p>
    ${hit ? `<p class="wn-tip">Если это так и повиснет: ${hit}</p>` : ''}<h4>Что вы ответите?</h4>
    <div class="wn-acts">${G.opts.map(a => `<button type="button" class="wn-act${a.bad ? ' bad' : ''}" data-wo="act:${a.op}:0"${a.off ? ' disabled' : ''}><span class="wn-l">${esc(a.label)}</span><span class="wn-r">${a.cost ? `<span class="wn-cost">${esc(measW(a.cost))}</span>` : ''}${a.risk ? winRiskW(a.risk, a.miss) : chips(a)}</span>${a.off || a.note ? `<small>${esc(a.off || a.note)}</small>` : ''}</button>`).join('')}</div>`;
}
function wooFx(v, l) {
  const by = new Map(), rest = []; for (const f of l) if (f.who) { const x = by.get(f.who); if (x) x.to = f.to; else by.set(f.who, { ...f }); } else rest.push(f);
  return [...by.values()].filter(f => f.from !== f.to).map(f => { const p = wooPerson(v, f.who); return `<li class="${WIN_SIDE(f.to - f.from)}"><span class="wn-por">${wooPort(p.id, 'r')}</span><span><b>${esc(p.name)}</b><br>${esc(v.stands[f.who][f.from + 3])} → ${esc(v.stands[f.who][f.to + 3])}</span></li>`; }).join('') +
    rest.map(f => f.know ? `<li class="key">${winSvg(f.know === 'twist' ? 'key' : 'heart', 22)}<span>Теперь вы знаете: <b>${esc(f.text)}</b></span></li>` : f.hint ? `<li class="key">${winSvg('eye', 22)}<span>Это только намёк. Проследите, и будете знать точно: теперь вас вряд ли заметят</span></li>` : f.open ? `<li class="yes">${winSvg('link', 22)}<span>Теперь вы двое заодно: что бы вы ни сделали для родни, обиды не будет</span></li>`
      : f.warm ? `<li class="yes">${winSvg('heart', 22)}<span>Слово запомнили. Оно сработает, когда вы сделаете то, чего здесь ждут</span></li>` : f.stuck ? `<li class="no">${winSvg('eye', 22)}<span>Что-то не пускает дальше. Что именно, вам не говорят</span></li>` : f.out ? `<li class="yes">${winSvg('road', 22)}<span>${v.asex === 'f' ? 'Соперница больше не придёт' : 'Соперник больше не придёт'}</span></li>` : f.buzz ? `<li class="${f.buzz > 0 ? 'no' : 'yes'}">${winSvg('talk', 22)}<span>${f.buzz > 0 ? 'О вас говорят больше' : 'О вас говорят меньше'}</span></li>` : f.grain ? `<li>${winSvg('sack', 22)}<span>−${esc(winGrain(Math.abs(f.grain)))}</span></li>` : '').join('');
}
function wooResHtml(v) {
  const r = WOO.res, fx = wooFx(v, r.fx), o = r.other, ofx = o ? wooFx(v, o.fx) : '', rv = wooPerson(v, 'r');
  return `<div class="wn-over"><article class="wn-card" role="dialog" aria-label="${esc(r.title)}"><h2>${esc(r.title)}</h2><p class="wn-text">${esc(r.text)}</p>${fx ? `<ul class="wn-fx">${fx}</ul>` : ''}
    ${o ? `<section class="wn-chief"><h4>${o.beat ? 'Вы опередили' : 'А в это время'}</h4><p class="wn-text">${esc(o.text)}</p>${ofx ? `<ul class="wn-fx">${ofx}</ul>` : ''}</section>` : ''}
    <button type="button" class="wn-go" data-wo="next" data-main>${v.ph === 'ask' ? 'Дальше' : v.ph === 'over' ? (v.even >= v.last ? 'К последнему вечеру' : 'К следующему вечеру') : 'Дальше'}</button></article></div>`;
}
function wooAskHtml(v) {
  const q = v.ask; return `<div class="wn-over"><article class="wn-card" role="dialog" aria-label="${esc(q.name)}"><div class="wn-who"><span class="wn-por">${wooPort(q.who, 'q')}</span><div><h2>${esc(q.name)}</h2></div></div><p class="wn-text big">${esc(q.text)}</p>
    <div class="wn-acts">${q.opts.map(o => `<button type="button" class="wn-act" data-wo="act:${o.op}:0"><span class="wn-l">${esc(o.label)}</span></button>`).join('')}</div></article></div>`;
}
function wooSumHtml(v) {
  const one = (k, i, yes, text) => { const p = wooPerson(v, k), on = WOO.beat > i; return `<article class="wn-speak ${on ? (yes ? 'yes' : 'no') : ''}" aria-live="polite"><span class="wn-por">${wooPort(p.id, 's')}</span><h2>${esc(p.name)}</h2><p>${on ? esc(text) : '…'}</p>${on ? `<b class="wn-st ${yes ? 'yes' : 'no'}">${yes ? 'Да' : 'Нет'}</b>` : ''}</article>`; };
  return `<div class="wo-sum">${one('k', 0, v.yes[1], v.says.k)}${one('b', 1, v.yes[0], v.says.b)}<div class="wn-row"><button type="button" class="${WOO.beat < 2 ? 'wn-mini' : 'wn-go'}" data-wo="sum" data-main>${WOO.beat < 2 ? 'Дальше' : v.yes[0] && v.yes[1] ? 'Играть свадьбу' : v.yes[0] || v.yes[1] ? 'И что теперь?' : 'Уйти'}</button></div></div>`;
}
function wooForkHtml(v) {
  return `<div class="wn-mid"><span class="wn-por hero">${wooPort(v.b, 'k')}</span><h1>${esc(v.fork.title)}</h1><p class="wn-text big">${esc(v.fork.text)}</p><div class="wn-acts wo-fork">${v.fork.opts.map(a => `<button type="button" class="wn-act${a.bad ? ' bad' : ''}" data-wo="act:${a.op}:0"><span class="wn-l">${esc(a.label)}</span><small>${esc(a.note)}</small></button>`).join('')}</div></div>`;
}
function wooEndHtml(v) {
  const e = v.end;
  return `<div class="wn-end ${e.ok ? 'win' : e.how === 'match' || e.how === 'let' || e.how === 'wait' ? 'quit' : 'loss'}"><small>${{ wed: 'Вы поженились', cold: 'Вы поженились', rule: 'Вы поженились', run: 'Вы ушли вдвоём', wait: 'Вы договорились ждать год', let: 'Сватовство окончено', match: 'Поженились не вы', lost: 'Вам отказали', quit: 'Вы отступились', gone: 'Свадьбы не будет' }[e.how]}</small><h1>${esc(e.name)}</h1><p class="wn-line">${esc(e.line)}</p>
    <div class="wn-ends"><section><h4>Что было потом</h4>${e.after.map(t => `<p>${esc(t)}</p>`).join('')}${e.prom.length ? `<h4>Что вы пообещали</h4><ul>${e.prom.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</section>
    ${e.how === 'quit' || e.how === 'gone' ? '' : `<section><h4>Чего вы не знали</h4>${e.hid.length ? `<ul>${e.hid.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p>Вы узнали всё. Такое бывает редко.</p>'}</section>`}</div>
    <div class="wn-row"><button type="button" class="wn-go" data-wo="live" data-main>${e.how === 'run' ? 'Ставить свой двор' : 'Жить дальше'}</button></div></div>`;
}
function wooPlanHtml(c) {
  const f = c.sex === 'f', him = f ? 'она' : 'он';
  return `<div class="wn-mid wn-camp"><span class="wn-por hero">${wooPort(c.id, 'p')}</span><small>${esc(c.name)}, ${esc(yearsW(c.age))}${c.far ? ` · «${esc(c.far)}»` : ''}</small><h1>Пять вечеров</h1>
    <p class="wn-text big">${c.asked ? `${esc(c.name)} сам${f ? 'а' : ''} хочет быть с вами. Но ${him} решает не од${f ? 'на' : 'ин'}: нужно ещё слово, и его даёт ${esc(c.kname)} (${esc(c.role)}).` : `${esc(c.name)} решает не од${f ? 'на' : 'ин'}. Второе слово за другим человеком: это ${esc(c.kname)} (${esc(c.role)}).`}${c.rname ? ` И сюда уже ходит ${esc(c.rname)}.` : ''}</p>
    <p class="wn-text">Вы придёте пять раз. За вечер успеваете одно дело: поговорить, помочь, пообещать, проследить. Потом обе семьи сядут за стол, и всё скажут вслух.</p>
    <div class="wn-stake"><p class="yes"><b>Согласятся оба.</b> Свадьба. То, что вы пообещали по дороге, придётся сделать.</p><p class="no"><b>Не согласится кто-то один.</b> Решать, что дальше, будете вы. Не согласятся оба — ${c.rname ? 'увидите чужую свадьбу' : 'уйдёте ни с чем'}.</p></div>
    ${WOO.note || c.why ? `<p class="wn-news">${esc(WOO.note || c.why)}</p>` : ''}
    <div class="wn-row">${c.ok ? `<button type="button" class="wn-go" data-wo="begin" data-main>Пойти к ${esc(SIM.nameCase(c, 'dative'))}</button>` : ''}<button type="button" class="wn-mini" data-wo="later"${c.ok ? '' : ' data-main'}>${c.ok ? 'Не сейчас' : 'Понятно'}</button></div></div>`;
}
const wooHelp = () => `<div class="wn-over"><article class="wn-card"><h2>Как играть</h2><ul class="wn-help"><li><b>Цель.</b> На последнем вечере «да» должны сказать двое.</li><li><b>Дороги.</b> Чем ближе портрет к вам, тем вернее человек на вашей стороне. Черта «да» показывает, где он должен стоять на последнем вечере. Дальний конец дороги открывается, когда вы сделали то, чего он хочет.</li><li><b>Один вечер — одно дело.</b> Сначала узнайте, чего хотят, потом делайте.</li><li><b>Чужие планы.</b> Сверху написано, куда сегодня собрался соперник. Окажетесь там же — у него ничего не выйдет.</li><li><b>Скрытое.</b> В каждом сватовстве есть то, о чём молчат. Расспросите друзей, проследите. Это меняет всё.</li><li><b>Обещания.</b> После свадьбы их придётся выполнить.</li></ul><button type="button" class="wn-go" data-wo="help" data-main>Понятно</button></article></div>`;
function wooDraw() {
  const el = wooRoot(); if (!WOO.on) return;
  for (const f of el.querySelectorAll('.wo-tok')) { const r = f.getBoundingClientRect(); WOO.at.set(f.dataset.id, r.left); }
  const v = WOO.stage === 'plan' ? null : SIM.wooView(S); let html = ''; if (WOO.stage !== 'plan' && !v) { wooLeave(); return; }
  const town = wooTownDraw(v), dark = town ? wooDark() : v && WOO.stage === 'play' && v.ph !== 'talk' || WOO.stage === 'days';
  if (town) html = wooTownPage(v);
  else if (WOO.stage === 'plan') html = wooPlanHtml(WOO.can);
  else if (WOO.stage === 'days') html = '<div class="wn-mid"><h1 class="wn-pass">Проходит пять дней</h1></div>';
  else if (WOO.stage === 'end' || v.ph === 'end') html = wooEndHtml(v);
  else if (WOO.stage === 'sum') html = wooSumHtml(v);
  else if (WOO.stage === 'fork') html = wooForkHtml(v);
  else {
    const r = wooPerson(v, 'r'), G = v.ph === 'talk' ? v.talk : null;
    html = `${wooHead(v)}<main class="wn-main"><div class="wn-left">
      ${v.ph === 'eve' ? `<div class="wn-plan"><span class="wn-por">${wooPort(v.plan ? v.plan.who : v.b, 'z')}</span><div><small>${v.plan ? 'Что задумали против вас на сегодня' : 'Сегодня вам никто не мешает'}</small><p>${v.plan ? `${winSvg(v.plan.icon)}<span><b>${esc(v.plan.text)}.</b> ${v.plan.hit.map(h => wooChip(v, h[0], h[1])).join(' ')}</span>` : `<span><b>Вечер ваш.</b></span>`}</p></div></div>` : ''}
      ${v.morning.map(t => `<p class="wn-news">${esc(t)}</p>`).join('')}${v.truth ? `<p class="wn-news wo-truth">${winSvg('key', 18)} <b>${esc(v.truth)}.</b></p>` : ''}
      ${wooTrack(v, 'b', G && G.hit)}${wooTrack(v, 'k', G && G.hit)}${v.prom.length ? `<p class="wn-tip">Вы уже пообещали: ${v.prom.map(p => esc(`${winDatN(v.people.find(q => q.name === p.to) || { name: p.to })} — ${{ house: 'свой дом', quiet: 'не бороться за место вождя', rise: 'что с вами станут считаться', road: 'увезти отсюда', stay: 'не увозить' }[p.w]}`)).join('; ')}.</p>` : ''}
      ${v.log.length ? `<ol class="wo-log" aria-label="Прошедшие вечера">${v.log.map(q => `<li><small>Вечер ${q.n}</small><span>${esc(q.me)}</span>${q.by ? `<em class="${q.beat ? 'yes' : 'no'}">${esc(q.by)}: ${q.beat ? 'не вышло' : 'своё сделано'}</em>` : ''}</li>`).join('')}</ol>` : ''}
      </div><aside class="wn-side">${WOO.note ? `<p class="wn-news">${esc(WOO.note)}</p>` : ''}${G ? wooTalkHtml(v) : wooSide(v)}</aside></main>${WOO.res ? wooResHtml(v) : v.ph === 'ask' ? wooAskHtml(v) : ''}`;
  }
  if (WOO.help) html += wooHelp();
  if (WOO.ask) html += `<div class="wn-over"><article class="wn-card"><h2>Отступиться?</h2><p class="wn-text">Вы перестанете приходить. Обещания, данные по дороге, пропадут, а с ними и доверие.</p><div class="wn-row"><button type="button" class="wn-go" data-wo="exit" data-main>Остаться</button><button type="button" class="wn-mini" data-wo="quit">Отступиться</button></div></article></div>`;
  el.className = `wn wo ${dark ? 'night' : ''} st-${WOO.stage}${town ? ' town' : ''}`; el.innerHTML = html;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (const f of el.querySelectorAll('.wo-tok')) { const was = WOO.at.get(f.dataset.id); if (was === undefined) continue; const dx = was - f.getBoundingClientRect().left; if (Math.abs(dx) > 2 && f.animate) f.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 650, easing: 'cubic-bezier(.3,.7,.2,1)' }); }
}
// a save made on one of the evenings opens at the same table again
setInterval(() => {
  if (WOO.on || WOO.busy || WIN.on || NINE.on || !S || !S.hero || !S.hero.woo || !wooOpen(S.hero.woo) || S.hero.woo.a !== S.hero.id || S.hero.dead || document.body.classList.contains('title-screen')) return;
  if (S.hero.woo.ph !== 'end' && !SIM.wooOn(S)) return;
  WOO.stage = { sum: 'sum', choice: 'fork', end: 'end' }[S.hero.woo.ph] || 'play'; WOO.beat = 2; WOO.res = null; WOO.note = ''; WOO.ask = WOO.help = false; WOO.sel = 0; wooShow(true); wooDraw(); if (S.hero.woo.ph === 'over') wooGo();
}, 700);
window.__labWoo = { view: () => S && S.hero ? SIM.wooView(S) : null, open: id => wooPlanOpen(id), state: () => ({ on: WOO.on, stage: WOO.stage, busy: WOO.busy, res: !!WOO.res, town: WOT.on, live: WOT.live, key: WOT.set && WOT.set.key, cast: WOT.set ? WOT.set.cast : [], say: WOT.set && WOT.set.say }), can: id => SIM.wooCan(S, id) };
