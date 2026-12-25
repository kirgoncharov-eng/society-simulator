/* ---------- «Одна зима»: the table of the short game (docs/ONE_WINTER.md) ---------- */
// One screen: on the left the village itself in 3D (49-winter-town) or, by the player's choice and where there is no 3D,
// three columns (for the chief, still thinking, for you); on the right the one you have picked, what you may do and what
// came of it. The rules and every word are the engine's (58-winter): the page shows winterView and sends winterAct.
// In the campaign the same table opens for the hero's own winter against his chief (58-winter-camp): WIN.camp.
// While the table is open the world under it stands (90-main frame); a week passes between two rounds.
const WINTER_PLACES = [{ seed: 6, g: 50, x: 858, y: 563, name: 'Круг Венлиту', hard: 'для начала' }, { seed: 27, g: 57, x: 757, y: 543, name: 'Орден Тумирта', hard: 'обычная' }, { seed: 12910, g: 56, x: 412, y: 393, name: 'Орден Элсавел', hard: 'труднее' }, { seed: 4999, g: 60, x: 332, y: 778, name: 'Удел Тула', hard: 'трудная' }];
const WINTER_DAY0 = 1110, WINTER_KEY = 'sto-zim.winter';
const WIN = { camp: false, can: null, called: new Set(), look: '', on: false, stage: '', sel: 0, res: null, run: 0, place: 0, where: null, vote: 0, timer: 0, busy: false, help: false, flat: false, view: null, at: new Map() };
const winIco = (d, w = 18) => `<svg class="wn-ico" width="${w}" height="${w}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const WIN_ICO = {
  sack: '<path d="M7 5h6l1.5-2.5h-9L7 5zM7 5c-3 3-4 6-4 8.5C3 16.5 5 17.5 10 17.5s7-1 7-4c0-2.5-1-5.5-4-8.5"/>', fist: '<path d="M4 9V7.5a1.5 1.5 0 013 0V6a1.5 1.5 0 013 0v-.3a1.5 1.5 0 013 0V7a1.5 1.5 0 013 0v5c0 3-2 5-5.5 5S4 15 4 12V9zM4 11h6"/>',
  talk: '<path d="M3 4h14v9H9l-4 3.5V13H3V4zM6.5 8.5h.01M10 8.5h.01M13.5 8.5h.01"/>', cup: '<path d="M5 5h8v9a2 2 0 01-2 2H7a2 2 0 01-2-2V5zM13 7h2.5v5H13M7 3v0M11 3v0"/>', eye: '<path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z"/><circle cx="10" cy="10" r="2.3"/>',
  road: '<path d="M7 3L3 17M13 3l4 14M10 4v2M10 9v2M10 14v2"/>', key: '<circle cx="7" cy="7" r="3.5"/><path d="M9.5 9.5L16 16M13 13l2-2"/>', heart: '<path d="M10 16S3.5 12 3.5 7.5A3.2 3.2 0 0110 6a3.2 3.2 0 016.5 1.5C16.5 12 10 16 10 16z"/>', moon: '<path d="M15.5 12.5A6.5 6.5 0 117.5 4.5a5.5 5.5 0 008 8z"/>',
  sun: '<circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.5 4.5l1.3 1.3M14.2 14.2l1.3 1.3M4.5 15.5l1.3-1.3M14.2 5.8l1.3-1.3"/>', shield: '<path d="M10 3l6 2.5V10c0 4-2.5 6-6 7.5C6.5 16 4 14 4 10V5.5L10 3z"/>', link: '<path d="M8 12l4-4M7 9l-2 2a2.8 2.8 0 004 4l2-2M13 11l2-2a2.8 2.8 0 00-4-4L9 7"/>'
};
const winSvg = (k, w) => winIco(WIN_ICO[k] || '', w);
const winBook = () => { try { return JSON.parse(localStorage.getItem(WINTER_KEY)) || {}; } catch (e) { return {}; } };
const winKeep = b => { try { localStorage.setItem(WINTER_KEY, JSON.stringify(b)); } catch (e) {} };
const winPort = (id, tag) => { const a = S && S._a.get(id); return a && typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg(a, { tag: `wn${tag}` }) : ''; };
const winGen = p => SIM.nameCase(p, 'genitive'), winDatN = p => SIM.nameCase(p, 'dative');
const WIN_SIDE = d => d > 0 ? 'yes' : d < 0 ? 'no' : 'mid';
const winWait = ms => new Promise(r => setTimeout(r, window.__winterFast ? Math.min(ms, 20) : ms));

/* --- the way in --- */
function winRoot() {
  let el = $('winterTable');
  if (!el) {
    el = document.createElement('section'); el.id = 'winterTable'; el.className = 'wn'; el.setAttribute('aria-label', 'Одна зима');
    document.body.appendChild(el);
    el.addEventListener('click', winClick);
  }
  return el;
}
function winShow(on) {
  if (on !== WIN.on) winTownCam(on);
  WIN.on = on; document.body.classList.toggle('winter-on', on); winRoot().hidden = !on;
  if (on) { if (typeof ffEnd === 'function') ffEnd(); playing = false; clockCredit = 0; introOpen = false; if ($('focus')) $('focus').hidden = true; syncPlay(); }
}
async function startWinter(place) {
  if (WIN.busy) return;
  WIN.camp = false;
  const book = winBook(), run = ++WIN.run;
  WIN.place = place !== undefined ? place : book.place || 0; WIN.sel = 0; WIN.res = null; WIN.busy = true; WIN.stage = 'load'; WIN.at.clear(); WIN.where = null; WIN.flat = !!book.flat;
  if (mainRunner.busy) mainRunner.reset();
  winShow(true); winDraw();
  const P = WINTER_PLACES[WIN.place];
  world(P.seed, {}, {}); winShow(true); winTownReset();
  while (S.tick < WINTER_DAY0) {
    const ok = await new Promise(resolve => mainRunner.advance(Math.min(185, WINTER_DAY0 - S.tick), resolve));
    if (run !== WIN.run) return;
    if (!ok) { WIN.busy = false; WIN.stage = 'fail'; winDraw(); return; }
    winDraw();
  }
  WIN.where = SIM.winterWhere(S).find(x => x.g === P.g) || SIM.winterWhere(S)[0]; WIN.busy = false;
  WIN.stage = WIN.where ? 'who' : 'fail'; winDraw();
}
function winLeave(title) {
  WIN.run++; clearTimeout(WIN.timer); D = new Map(); WIN.busy = false; WIN.stage = ''; winShow(false);
  if (title && typeof CAMP_HUD !== 'undefined') { world(randomSeed(), {}, {}); if ($('focus')) $('focus').hidden = true; CAMP_HUD.openTitleScreen(); }
}
function winLive() { // the winter is over, the life goes on in the ordinary campaign; «Моё дело» is drawn anew
  const id = S.hero && S.hero.id; if (S.hero && S.hero.winter) S.hero.winter.seen = 1; AIM.key = ''; mainRunner.reset(); winLeave(false);
  if (WIN.camp && (!id || !S._a.get(id))) { heroRender(true); ui(true); playing = true; syncPlay(); return; } // the hero has died: the campaign has its own screen for it
  if (!id || !S._a.get(id)) { if (typeof CAMP_HUD !== 'undefined') CAMP_HUD.openTitleScreen(); return; }
  document.body.classList.add('drawer-closed'); document.body.classList.remove('camp-setup');
  if (typeof focusHeroYard === 'function') focusHeroYard({ force: true });
  if (typeof speedTo === 'function') speedTo('days');
  heroRender(true); ui(true);
}

/* --- the campaign: the hero's own winter --- */
// the page before it: what is at stake, how many stand with him, what kind of winter it is; nothing has begun yet
function winCampOpen() {
  if (WIN.on || WIN.busy || WOO.on || NINE.on || typeof SIM.winterCan !== 'function') return;
  const c = SIM.winterCan(S); if (!c || !c.ok) return;
  WIN.can = c; WIN.camp = true; WIN.stage = 'plan'; WIN.sel = 0; WIN.res = null; WIN.note = ''; WIN.ask = WIN.help = false; WIN.at.clear(); WIN.back = playing;
  if (mainRunner.busy) mainRunner.reset();
  WIN.flat = !!winBook().flat; winTownReset(); winShow(true); winDraw();
}
function winCampBegin() {
  const q = SIM.winterBegin(S); mainRunner.reset();
  if (!q.ok) { WIN.note = q.why; winDraw(); return; }
  WIN.stage = 'play'; winDraw();
}
function winCampLater() { const go = WIN.back; winLeave(false); if (go) { playing = true; syncPlay(); } if (typeof aimRender === 'function') { AIM.key = ''; aimRender(); } }
function winCampSplit() {
  const q = SIM.winterSplit(S); mainRunner.reset();
  if (!q.ok) { WIN.note = q.why; winDraw(); return; }
  winLive();
}
document.addEventListener('click', ev => { const t = ev.target.closest && ev.target.closest('[data-winter-open]'); if (t && !t.disabled && S) winCampOpen(); });
// the player whose aim is the chief's place is called on the first day the winter may be begun: every year if he has
// chosen that aim himself, once in a life if the game has only put it first
// the page comes by itself once in a life, in the first winter after the first year, whatever the hero is busy with: the best a
// winter has to offer must not lie behind a tab. One who has picked this aim is called every winter; the rest find it in «Моё дело»
const WIN_CALLED = 'sto-zim.called', WIN_FIRST = 270;
const winCalled = k => { if (!WIN.called.size) try { for (const x of JSON.parse(localStorage.getItem(WIN_CALLED)) || []) WIN.called.add(x); } catch (e) {} return WIN.called.has(k); };
const winCallNote = k => { winCalled(k); WIN.called.add(k); try { localStorage.setItem(WIN_CALLED, JSON.stringify([...WIN.called].slice(-60))); } catch (e) {} };
const winCampKey = who => `${S.seed}:${S.hero.id}:${who}`, winCampYear = () => Math.floor((S.tick + 30) / 360);
// the player has just picked this aim: the button is before their eyes, the page need not jump out this winter
function winCampPicked() { if (S && S.hero) winCallNote(winCampKey(winCampYear())); }
// the fast run steps a month at a time and the winter's work can be begun for little more than one: it goes no further than
// the first day the call may come, and then a few days at a time till it does (choiceDeadline in 49-choice)
function winCampSoon() {
  if (WIN.on || !S || !S.hero || S.hero.dead || typeof SIM.winterCan !== 'function' || S.hero.winter && S.hero.winter.ph !== 'end') return Infinity;
  const own = S.hero.aim === 'power'; if (winCalled(winCampKey(own ? winCampYear() : 'раз')) || !own && S.tick < WIN_FIRST - 30) return Infinity;
  const c = SIM.winterCan(S); if (!c || !c.fit) return Infinity;
  return Math.max(c.wait, own ? 0 : c.gap) || 3;
}
function winCampCall() {
  if (WIN.on || WIN.busy || WOO.on || NINE.on || !S || !S.hero || S.hero.dead || S.hero.winter && S.hero.winter.ph !== 'end' || typeof heroOn !== 'function' || !heroOn() || typeof SIM.winterCan !== 'function') return;
  if (document.body.classList.contains('title-screen') || document.querySelector('#focus:not([hidden])')) return;
  const look = `${S.seed}:${S.hero.id}:${S.tick}:${(S.hero.asks || []).length}:${S.hero.aim || ''}`; if (WIN.look === look) return; WIN.look = look;
  const own = S.hero.aim === 'power', key = winCampKey(own ? winCampYear() : 'раз'); if (winCalled(key) || !own && S.tick < WIN_FIRST) return;
  const c = SIM.winterCan(S); if (!c || !c.ok || !own && c.gap) return; // unasked, it never comes on the heels of another decision: a wedding, an illness
  winCallNote(key); winCampPicked(); winCampOpen();
}

/* --- moves --- */
async function winSend(o) {
  if (WIN.busy) return;
  const v = SIM.winterView(S), ph = v.ph, r = SIM.winterAct(S, o);
  if (!r.ok) { WIN.note = r.why; winDraw(); return; }
  WIN.note = ''; WIN.sel = 0;
  if (r.gather) { winSound('gather'); WIN.res = null; WIN.sel = 0; WIN.stage = 'play'; winDraw(); return; }
  if (r.end) { winEnd(); return; }
  WIN.before = new Map(v.people.map(p => [p.id, p.side])); WIN.res = { ...r, was: ph }; winSound(ph === 'gather' ? 'yes' : ph === 'night' ? 'door' : 'day'); winDraw();
}
async function winNext() {
  if (WIN.busy) return;
  WIN.res = null; const ph = SIM.winterView(S).ph;
  if (ph === 'vote') { WIN.sel = 0; WIN.stage = 'vote'; WIN.vote = 0; winDraw(); winVoteStep(); return; }
  if (ph !== 'over') { if (ph === 'night') winSound('owl'); winDraw(); return; }
  // a week of the village's own life
  const run = WIN.run; WIN.busy = true; WIN.sel = 0; WIN.stage = 'week'; winDraw();
  mainRunner.reset();
  const step = new Promise(resolve => mainRunner.advance(7, resolve));
  await Promise.all([step, winWait(1100)]);
  if (run !== WIN.run) return;
  WIN.busy = false; const q = SIM.winterWeek(S);
  if (!q.ok || q.end) { winEnd(); return; }
  WIN.stage = 'play'; if (q.gather) winSound('gather'); winDraw();
}
function winVoteStep() {
  clearTimeout(WIN.timer);
  const v = SIM.winterView(S); if (WIN.stage !== 'vote') return;
  if (WIN.vote >= v.votes.length) return;
  WIN.vote++; winSound(v.votes[WIN.vote - 1].yes ? 'yes' : 'no'); winDraw();
  const left = v.votes.length - WIN.vote, row = v.votes[WIN.vote - 1];
  WIN.timer = setTimeout(winVoteStep, window.__winterFast ? 20 : (left === 1 ? 3600 : 2100) + row.text.length * 12);
}
function winEnd() {
  if (SIM.winterView(S).ph === 'vote') SIM.winterFinish(S);
  if (WIN.camp) { mainRunner.reset(); WIN.stage = 'end'; WIN.res = null; WIN.ask = false; winDraw(); return; } // the short game's book is not for the campaign
  const v = SIM.winterView(S), book = winBook(); book.n = (book.n || 0) + 1; book.place = WIN.place; book.names = book.names || {}; WIN.fresh = !book.names[v.end.key]; book.names[v.end.key] = (book.names[v.end.key] || 0) + 1; winKeep(book);
  if (v.end.how === 'win') book.wins = (book.wins || 0) + 1; winKeep(book);
  mainRunner.reset(); WIN.stage = 'end'; WIN.res = null; winDraw();
}
function winClick(ev) {
  const b = ev.target.closest('[data-wn]'); if (!b || b.disabled) { return; }
  const [k, x, y] = b.dataset.wn.split(':');
  if (k === 'pick') { if (WIN.res || WIN.busy || WIN.stage !== 'play') return; WIN.sel = WIN.sel === +x ? 0 : +x; winDraw(); return; }
  if (k === 'back') { WIN.sel = 0; winDraw(); return; }
  if (k === 'act') { winSend({ op: x, to: +y || 0 }); return; }
  if (k === 'next') { winNext(); return; }
  if (k === 'skip') { winVoteStep(); return; }
  if (k === 'verdict') { winEnd(); return; }
  if (k === 'flat') { WIN.flat = !WIN.flat; winKeep({ ...winBook(), flat: WIN.flat ? 1 : 0 }); winDraw(); return; }
  if (k === 'sound') { const c = $('villageSound'), on = !(typeof VS !== 'undefined' && VS.on); vsToggle(on); if (c) c.checked = on; winDraw(); return; }
  if (k === 'help') { WIN.help = !WIN.help; winDraw(); return; }
  if (k === 'exit') { WIN.ask = !WIN.ask; winDraw(); return; }
  if (k === 'title') { WIN.ask = false; winLeave(true); return; }
  if (k === 'live') { winLive(); return; }
  if (k === 'begin') { winCampBegin(); return; }
  if (k === 'later') { winCampLater(); return; }
  if (k === 'split') { winCampSplit(); return; }
  if (k === 'quit') { WIN.ask = false; const q = SIM.winterQuit(S); if (q.ok) winEnd(); return; }
  if (k === 'again') { startWinter(WIN.place); return; }
  if (k === 'place') { startWinter(+x); return; }
  if (k === 'who') {
    const h = WIN.where.heroes[+x], q = SIM.winterStart(S, { g: WIN.where.g, hero: h.id, edge: h.edge, deal: winBook().n || 0 });
    if (!q.ok) { WIN.stage = 'fail'; winDraw(); return; }
    mainRunner.reset(); WIN.stage = 'story'; winDraw(); return;
  }
  if (k === 'go') { WIN.stage = 'play'; winDraw(); }
}
// the table takes the keys while it is open: a space would start the clock of the world under it
addEventListener('keydown', ev => {
  if (!WIN.on) return;
  const inside = ev.target.closest && ev.target.closest('#winterTable button');
  if (ev.key === 'Tab' || (inside && (ev.key === 'Enter' || ev.key === ' '))) { ev.stopPropagation(); return; }
  ev.stopPropagation();
  if (ev.key === 'Enter' || ev.key === ' ') { const b = $('winterTable').querySelector('[data-main]'); if (b) { ev.preventDefault(); b.click(); } }
  else if (ev.key === 'Escape') { WIN.help = WIN.ask = false; WIN.sel = 0; winDraw(); }
}, true);

/* --- drawing --- */
const winClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const winGrain = v => `${measW(v)} зерна`;
const winRiskW = (r, w = 'попасться') => r ? `<span class="wn-risk r${r}">риск ${esc(w)}: ${r} из 6</span>` : '';
const winGainW = (p, d) => { const to = winClamp(p.side + d, -3, 3); return to === p.side ? '' : `<span class="wn-gain ${WIN_SIDE(d)}">${d > 0 ? '▲' : '▼'} ${esc(winStand(to))}</span>`; };
const winStand = s => ({ 3: 'горой за вас', 2: 'твёрдо за вас', 1: 'скорее за вас', 0: 'ещё решает', '-1': 'скорее за вождя', '-2': 'твёрдо за вождя', '-3': 'горой за вождя' })[s];
const winPips = s => `<i class="wn-pips" aria-hidden="true">${[1, 2, 3].map(i => `<b class="${Math.abs(s) >= i ? WIN_SIDE(s) : ''}"></b>`).join('')}</i>`;
const winSusW = s => s >= 8 ? 'готов к драке' : s >= 5 ? 'спохватился' : s >= 3 ? 'присматривается' : 'спокоен';

function winFace(v, p, o = {}) {
  const c = v.ph === 'day' && !WIN.res ? v.chief.filter(x => x.to === p.id) : [], hit = (o.hits || []).find(x => x[0] === p.id);
  const marks = [p.want && !p.wantDone ? `<span class="wn-mk" title="Знаете, чего хочет">${winSvg('heart', 13)}</span>` : '', p.secret && !p.sUsed ? `<span class="wn-mk key" title="Знаете тайну">${winSvg('key', 13)}</span>` : '', p.hot ? `<span class="wn-mk hot" title="Мог донести вождю">${winSvg('eye', 13)}</span>` : ''].join('');
  return `<button type="button" class="${o.tok ? 'wn-tok ' : ''}wn-face ${WIN_SIDE(p.side)}${WIN.sel === p.id ? ' on' : ''}${p.lock || p.far ? ' lock' : ''}${o.big ? ' big' : ''}" data-wn="pick:${p.id}" data-id="${p.id}"${o.tok ? ` data-tok="${p.id}"` : ''} aria-label="${esc(`${p.name}, ${p.temper}, ${p.stand}`)}">
    <span class="wn-por">${winPort(p.id, 'f')}</span>${c.length ? `<span class="wn-aim" title="${esc(c[0].text)}">${winSvg(c[0].icon, 15)}</span>` : ''}${hit ? `<span class="wn-hit ${WIN_SIDE(hit[1])}">${hit[1] > 0 ? '+' : '−'}${Math.abs(hit[1])}</span>` : ''}
    <strong>${esc(p.name)}</strong><small>${esc(p.shut ? 'завалено' : p.far ? 'не пройти' : o.tok && p.tie === 'дружинник вождя' ? 'дружинник' : p.tie || p.temper)}</small>${winPips(p.side)}<span class="wn-mks">${marks}</span></button>`;
}
function winStageHtml(v, hits) {
  if (WTN.on) return '';
  const col = (k, title, list) => `<div class="wn-col ${k}"><h3>${title}</h3><div class="wn-faces">${list.map(p => winFace(v, p, { hits })).join('')}</div></div>`;
  const by = f => v.people.filter(f).sort((p, q) => p.side - q.side || p.id - q.id);
  return `<div class="wn-cols">${col('no', `За вождя · ${by(p => p.side < 0).length}`, by(p => p.side < 0))}${col('mid', 'Ещё решают', by(p => p.side === 0))}${col('yes', `За вас · ${v.for} <em>из ${v.need} нужных</em>`, by(p => p.side > 0))}</div>`;
}
// a knock at the door, a scream behind the wall: these come at night, whatever half of the week the engine is in
const winDark = v => v.ph === 'night' || v.ph === 'over' || (v.ph === 'event' && !['ice', 'offer'].includes(v.event.k));
function winHead(v) {
  const weeks = Array.from({ length: 8 }, (_, i) => `<i class="${i + 1 < v.week ? 'was' : i + 1 === v.week ? 'now' : ''}${i + 1 > v.last ? ' cut' : ''}"></i>`).join('');
  return `<header class="wn-head">
    <div class="wn-name"><strong>${v.camp ? 'Место вождя' : 'Одна зима'}</strong><small>${esc(v.gname)}${v.kind.line ? ` · ${esc(v.kind.name)}` : ''}</small></div>
    <div class="wn-weeks" title="Восемь недель до схода">${winDark(v) ? winSvg('moon') : winSvg('sun')}<span>${v.ph === 'gather' || v.ph === 'vote' ? (v.camp ? 'Большой сход' : 'Весенний сход') : `Неделя ${v.week} из ${v.last}, ${winDark(v) ? 'ночь' : 'день'}`}</span><span class="wn-dots">${weeks}</span></div>
    <div class="wn-num" title="Чем больше шума, тем больше ходов у вождя. На восьми он созовёт сход раньше срока"><small>Вождь ${esc(winSusW(v.sus))}</small><span class="wn-bar">${Array.from({ length: 10 }, (_, i) => `<i class="${i < v.sus ? (i >= 7 ? 'hi' : i >= 4 ? 'md' : 'lo') : ''}"></i>`).join('')}</span></div>
    <div class="wn-num"><small>У вас</small><b>${esc(winGrain(v.grain))}</b></div>
    ${v.clue ? `<div class="wn-num" title="Три находки складываются в доказательство"><small>Улики на вождя</small><b>${v.clue} из 3</b></div>` : ''}
    ${winTools()}<button type="button" class="wn-mini" data-wn="help">Как играть</button><button type="button" class="wn-mini" data-wn="exit">${v.camp ? 'Отступиться' : 'Выйти'}</button></header>`;
}
const winTools = (town = WTN.on, flat = WIN.flat) => `${typeof VS !== 'undefined' ? `<button type="button" class="wn-mini" data-wn="sound" aria-pressed="${VS.on}" aria-label="Звук" title="${VS.on ? 'Выключить звук' : 'Включить звук'}">${winIco(`<path d="M3 8v4h3l4 3.5v-11L6 8H3z"/>${VS.on ? '<path d="M13 7.5a4 4 0 010 5M15 5.5a7 7 0 010 9"/>' : '<path d="M13 8l4 4M17 8l-4 4"/>'}`, 20)}</button>` : ''}${town || flat ? `<button type="button" class="wn-mini" data-wn="flat">${flat ? 'Деревня' : 'Списком'}</button>` : ''}`;
const winBtn = (a, p, main) => `<button type="button" class="wn-act${a.bad ? ' bad' : ''}" data-wn="act:${a.op}:${a.to || 0}"${a.off ? ' disabled' : ''}${main ? ' data-main' : ''}>
  <span class="wn-l">${esc(a.label)}</span><span class="wn-r">${a.cost ? `<span class="wn-cost">${esc(measW(a.cost))}</span>` : ''}${p && a.gain ? winGainW(p, a.gain) : ''}${winRiskW(a.risk, a.miss)}</span>${a.off || a.note ? `<small>${esc(a.off || a.note)}</small>` : ''}</button>`;
function winCoach(v) {
  if (v.ph === 'day') {
    if (v.week === 1) { const p = v.chief[0] && v.people.find(x => x.id === v.chief[0].to); return p ? `Начните с ${winGen(p)}: туда уже собрался вождь. ${v.chief[0].k === 'threat' ? 'Будьте рядом — и пугать не выйдет' : 'Поговорите первым — и подарок вождя не подействует'}, а вы узнаете, чего человек хочет.` : 'Нажмите на человека и поговорите: узнаете, чего он хочет.'; }
    if (v.leaks === 1 && v.people.some(p => p.hot)) return 'Кто-то из ваших доносит. Глаз на портрете: этот человек мог слышать. Проверить можно выдумкой днём или по следу ночью.';
    if (v.for < v.need - 1 && v.free.some(x => x.op === 'face')) return 'Голосов мало, а весна близко. Можно рискнуть: выйти к вождю один на один.';
    return v.for >= v.need ? v.firm >= v.need ? 'Твёрдых голосов хватает. Можно созвать сход сейчас.' : 'Голосов хватает, но они нетвёрдые. На сходе вождь позовёт таких по имени. Исполните просьбу, сохраните тайну — и человек устоит.' : 'Один день — одно дело. Нажмите на человека, чтобы увидеть, что можно сделать.';
  }
  if (v.week === 1) return 'Ночью вас не должны видеть. Проследите за кем-нибудь: почти у каждого есть тайна, а тайна — это козырь.';
  return 'Одна ночь — одно дело. Чем больше риск, тем скорее вождь узнает.';
}
function winPersonHtml(v, p) {
  const know = [], c = v.chief.find(x => x.to === p.id);
  if (c && (v.ph === 'day')) know.push(`<li class="warn">${winSvg(c.icon)}<span><b>${esc(c.text)}.</b> ${c.hit < 0 ? `Станет: ${esc(winStand(winClamp(p.side + c.hit, -3, 3)))}. ` : ''}${esc(c.hint)}</span></li>`);
  if (!p.lock) know.push(`<li>${winSvg('heart')}<span>${p.want ? `Хочет${p.want.startsWith('чтобы') ? ',' : ''} <b>${esc(p.want)}</b>${p.wantDone ? '. Вы это сделали' : ''}` : 'Чего хочет: <i>пока не знаете</i>'}</span></li>`,
    `<li>${winSvg('key')}<span>${p.secret ? `<b>${esc(p.secret.charAt(0).toUpperCase() + p.secret.slice(1))}</b>${p.sUsed === 'press' ? '. Вы прижали этим' : p.sUsed === 'keep' ? '. Вы обещали молчать' : v.ph === 'day' && !p.lock ? '. Говорить об этом надо ночью, без чужих ушей' : ''}` : p.empty ? 'Тайн нет: вы проверили' : 'Что скрывает: <i>пока не знаете</i>'}</span></li>`);
  if (!p.lock && p.side > 0) { const T = { слово: 'вы сделали, о чём просил{и|а}', тайна: 'вы молчите о тайне', правда: 'знает правду о вожде', друг: 'рядом друг, который за вас горой', защита: 'вы не дали вождю {его|её} запугать' }, l = p.ties.map(t => T[t].replace('{и|а}', p.sex === 'f' ? 'а' : '').replace('{его|её}', p.sex === 'f' ? 'её' : 'его')); know.push(`<li${p.pull <= -3 ? ' class="warn"' : ''}>${winSvg('link')}<span>${l.length ? `Держится за вас: ${esc(l.join('; '))}` : p.fear ? 'С вами из страха. На сходе вождь вернёт его легко'.replace('его', p.sex === 'f' ? 'её' : 'его') : 'Держаться за вас пока нечем: на сходе вождь легко переманит'}</span></li>`); }
  if (p.unshown) know.push(`<li>${winSvg('eye')}<span>Твёрдо не встанет, пока вы не покажете, что знаете о вожде</span></li>`);
  if (p.hot) know.push(`<li class="warn">${winSvg('eye')}<span>Мог${p.sex === 'f' ? 'ла' : ''} донести вождю</span></li>`); else if (p.clean) know.push(`<li>${winSvg('eye')}<span>Вождю не доносит</span></li>`); else if (p.cold && v.leaks) know.push(`<li>${winSvg('eye')}<span>Слышал${p.sex === 'f' ? 'а' : ''} о ваших делах, и вождь ничего не узнал</span></li>`);
  if (!p.lock) know.push(`<li>${winSvg('link')}<span>Каждый день видится: ${esc(p.near.join(', '))}. Если встанет за вас твёрдо, потянет за собой</span></li>`);
  return `<div class="wn-who"><span class="wn-por">${winPort(p.id, 'b')}</span><div><h2>${esc(p.name)}</h2><p>${esc(p.age)} · <b>${esc(p.temper)}</b>${p.tie ? ` · ${esc(p.tie)}` : ''}</p>${winPips(p.side)} <span class="wn-st ${WIN_SIDE(p.side)}">${esc(p.stand)}</span></div><button type="button" class="wn-x" data-wn="back" aria-label="Закрыть">×</button></div>
    <p class="wn-tip">${esc(p.lock ? (p.lock > 0 ? 'Ваша семья встанет за вас, что бы ни случилось.' : 'Семья вождя против него не пойдёт. Не тратьте время.') : p.tip)}</p><ul class="wn-know">${know.join('')}</ul>
    <div class="wn-acts">${p.acts.map(a => winBtn(a, p)).join('') || (p.lock ? '' : p.shut ? `<p class="wn-tip">Тропу завалили люди вождя. ${p.shut > 1 ? 'Расчистят через две недели' : 'На следующей неделе её расчистят'}.</p>` : p.far ? '<p class="wn-tip">Не пройти: снег по крышу. Дорога откроется, когда за вас встанет тот, кто видится с этим человеком каждый день.</p>' : '<p class="wn-tip">Здесь вы уже сделали всё, что можно сейчас.</p>')}</div>${winMore(v)}`;
}
// the red portrait is the first thing one presses: it tells of the chief and holds the deeds that are about him
function winBossHtml(v) {
  const f = v.Lsex === 'f', his = f ? 'её' : 'его', about = v.free.filter(a => ['face', 'watch', 'call'].includes(a.op));
  const know = [...v.chief.map(c => `<li class="warn">${winSvg(c.icon)}<span><b>${esc(c.text)}.</b></span></li>`),
    `<li>${winSvg('key')}<span>${v.clue >= 3 ? '<b>Доказательства у вас.</b> Покажите людям или приберегите к сходу' : v.clue ? `Вы кое-что нашли: улик ${v.clue} из 3. Остальное ищите ночью` : 'Что скрывает: <i>пока не знаете</i>. Искать лучше ночью'}</span></li>`,
    `<li>${winSvg('eye')}<span>К вам сейчас: <b>${winSusW(v.sus)}</b>. Чем чаще вас замечают, тем быстрее созовут сход</span></li>`];
  return `<div class="wn-who"><span class="wn-por">${winPort(v.L, 'b')}</span><div><h2>${esc(v.Lname)}</h2><p>вождь, ${f ? 'которую' : 'которого'} вы хотите сменить</p></div><button type="button" class="wn-x" data-wn="back" aria-label="Закрыть">×</button></div>
    <p class="wn-tip">${f ? 'Она' : 'Он'} за вас не встанет. Склоняйте тех, кто стоит за ${f ? 'неё' : 'него'}, и мешайте ${his} планам.</p><ul class="wn-know">${know.join('')}</ul>
    <div class="wn-acts">${about.map(a => winBtn(a)).join('')}</div>${v.ph === 'day' && !about.some(a => a.op === 'face') && v.week < 5 ? '<p class="wn-tip">С пятой недели сможете выйти к вождю один на один, при всех.</p>' : ''}${winMore(v)}`;
}
// with somebody's card open the deeds of the whole day are out of sight: a line says which there are and leads back to them
function winMore(v) {
  const N = { feast: 'пир', face: 'спор с вождём', call: 'сход', watch: 'слежка за вождём', sleep: 'лечь спать', home: 'дрова' }, l = v.free.filter(a => !a.off && N[a.op] && !(WIN.sel === v.L && ['face', 'watch', 'call'].includes(a.op)));
  return l.length ? `<button type="button" class="wn-more" data-wn="back">${v.ph === 'night' ? 'Другое на эту ночь' : 'Другое на этот день'}: ${l.map(a => N[a.op]).join(', ')}</button>` : '';
}
const winUp = t => t.charAt(0).toUpperCase() + t.slice(1);
function winSideHtml(v) {
  if (WIN.res) return winResHtml();
  if (v.ph === 'event') { const e = v.event; return `<div class="wn-who"><span class="wn-por">${winPort(e.face, 'e')}</span><div><h2>${esc(e.title)}</h2></div></div><p class="wn-text">${esc(e.text)}</p><div class="wn-acts">${e.opts.map(a => winBtn({ ...a, to: 0 })).join('')}</div>`; }
  if (v.ph === 'gather') {
    const G = v.gather, nm = id => v.people.find(p => p.id === id)?.name || '';
    const net = a => { const m = new Map(a.fx); for (const [id, d] of a.hits) m.set(id, (m.get(id) || 0) + d); return [...m].filter(x => x[1]).sort((p, q) => p[1] - q[1]); };
    const chip = l => l.map(([id, d]) => `<span class="wn-chip ${WIN_SIDE(d)}">${esc(nm(id))} ${d > 0 ? '+' : '−'}${Math.abs(d)}</span>`).join(' ');
    return `<div class="wn-who"><span class="wn-por">${winPort(v.L, 'c')}</span><div><small>Слово вождя, ${G.round + 1} из 3</small><h2>${esc(v.Lname)} ${esc(G.name)}</h2></div></div><p class="wn-text">${esc(G.text)}</p>${G.call ? `<p class="wn-text wn-call"><span class="wn-por">${winPort(G.who, 'g')}</span><span>${esc(G.call)}</span></p>` : ''}
      ${G.hits.length ? `<p class="wn-tip">Если промолчать об этом: ${chip(G.hits)}</p>` : '<p class="wn-tip">Никого это не задело.</p>'}
      <h4>Что скажете вы?</h4><div class="wn-acts">${G.replies.map(a => `<button type="button" class="wn-act" data-wn="act:${a.op}:0"><span class="wn-l">${esc(a.label)}</span><span class="wn-r">${a.risk ? `<span class="wn-risk r4">не поверят: ${a.risk} из 6</span>` : ''}${G.hits.length && !a.hits.length ? '<span class="wn-block">отбивает всё</span>' : a.block && a.hits.length < G.hits.length ? '<span class="wn-block">отбивает часть</span>' : ''}</span>${net(a).length ? `<span class="wn-chips">${chip(net(a))}</span>` : ''}${a.note ? `<small>${esc(a.note)}</small>` : ''}</button>`).join('')}</div>`;
  }
  if (WIN.sel && WIN.sel === v.L) return winBossHtml(v);
  const p = WIN.sel && v.people.find(x => x.id === WIN.sel); if (p) return winPersonHtml(v, p);
  return `<h2>${v.ph === 'night' ? 'Ночь. Что вы сделаете?' : 'День. К кому пойдёте?'}</h2><p class="wn-text">${esc(winCoach(v))}</p>${v.sudden ? `<p class="wn-news">Сход могут созвать уже в конце этой недели: ${v.sudden} из 6.</p>` : ''}${v.kind.line ? `<p class="wn-tip"><b>${esc(winUp(v.kind.name))}.</b> ${esc(v.kind.line)}</p>` : ''}
    ${v.free.length ? `<h4>Или</h4><div class="wn-acts">${v.free.map(a => winBtn(a)).join('')}</div>` : ''}`;
}
function winFxHtml(l) {
  const v = SIM.winterView(S), nm = id => v.people.find(p => p.id === id)?.name || '';
  const seen = new Map(), rest = [];
  for (const f of l) if (f.id && f.to !== undefined) { const x = seen.get(f.id); if (x) x.to = f.to; else seen.set(f.id, { ...f }); } else rest.push(f);
  return [...seen.values()].filter(f => f.from !== f.to).map(f => `<li class="${WIN_SIDE(f.to - f.from)}"><span class="wn-por">${winPort(f.id, 'r')}</span><span><b>${esc(nm(f.id))}</b>${f.tag === 'kin' ? ' <small>потянулся за своими</small>'.replace('потянулся', v.people.find(p => p.id === f.id)?.sex === 'f' ? 'потянулась' : 'потянулся') : ''}<br>${esc(winStand(f.from))} → <b>${esc(winStand(f.to))}</b></span></li>`).join('') +
    rest.map(f => f.know ? `<li class="key">${winSvg('key', 22)}<span>Теперь вы знаете: <b>${esc(nm(f.know))} ${esc(f.what)}</b></span></li>` : f.clean ? `<li>${winSvg('eye', 22)}<span><b>${esc(nm(f.clean))}</b>: вождю не доносит</span></li>` : f.clue ? `<li class="key">${winSvg('key', 22)}<span>Улики на вождя: <b>${f.clue} из 3</b></span></li>`
      : f.sus ? `<li class="${f.sus > 0 ? 'no' : 'yes'}">${winSvg('eye', 22)}<span>${f.sus > 0 ? 'Вождь насторожился' : 'Вождь успокоился'}</span></li>` : f.grain ? `<li>${winSvg('sack', 22)}<span>${f.grain > 0 ? '+' : '−'}${esc(winGrain(Math.abs(f.grain)))}</span></li>` : '').join('');
}
function winResHtml() {
  // at the gathering the chief's word and yours fall at once: show each person once, from where he stood to where he stands
  const r = WIN.res, word = r.chief.filter(c => c.k === 'word'), fx = winFxHtml([...word.flatMap(c => c.fx), ...r.fx]);
  return `<article class="wn-res" aria-live="polite"><h2>${esc(r.title)}</h2><p class="wn-text">${esc(r.text)}</p>${fx ? `<ul class="wn-fx">${fx}</ul>` : ''}
    ${r.chief.map(c => { const f = c.k === 'word' ? '' : winFxHtml(c.fx); return `<section class="wn-chief"><h4>${c.k === 'lie' ? 'Обман раскрылся' : c.k === 'word' ? 'Слова вождя' : c.beat ? 'Вы опередили вождя' : 'А в это время вождь'}</h4><p class="wn-text">${esc(c.text)}</p>${f ? `<ul class="wn-fx">${f}</ul>` : ''}</section>`; }).join('')}
    <button type="button" class="wn-go" data-wn="next" data-main>${r.was === 'day' ? 'Наступает ночь' : r.was === 'night' ? 'Дальше, к новой неделе' : 'Дальше'}</button></article>`;
}
function winVoteHtml(v) {
  const done = v.votes.slice(0, WIN.vote), row = done[done.length - 1], yes = done.filter(r => r.yes).length, no = done.length - yes, over = WIN.vote >= v.votes.length;
  if (WTN.on) return `${winTownHtml(v)}<div class="wn-top wn-tally"><div class="wn-count no"><b>${no}</b><small>за вождя</small></div><div class="wn-count yes"><b>${yes}</b><small>за вас, нужно ${v.tally.need}</small></div></div>
    <article class="wn-say ${row ? (row.yes ? 'yes' : 'no') : ''}" aria-live="polite">${row ? `<span class="wn-por">${winPort(row.id, 's')}</span><div><h2>${esc(row.name)}</h2><p>${esc(row.text)}</p></div>` : '<div><p>Встают по одному.</p></div>'}
      ${over ? `<button type="button" class="wn-go" data-wn="verdict" data-main>${v.tally.won ? 'Деревня выбрала вас' : 'Деревня выбрала вождя'}</button>` : '<button type="button" class="wn-mini" data-wn="skip" data-main>Следующий</button>'}</article>`;
  const side = (k, l) => `<div class="wn-vcol ${k}">${l.map(r => `<span class="wn-vp" title="${esc(r.name)}"><span class="wn-por">${winPort(r.id, 'v')}</span><small>${esc(r.name)}</small></span>`).join('')}</div>`;
  return `<div class="wn-vote"><div class="wn-count no"><b>${no}</b><small>за вождя</small></div><div class="wn-count yes"><b>${yes}</b><small>за вас, нужно ${v.tally.need}</small></div>
    ${side('no', done.filter(r => !r.yes))}
    <article class="wn-speak ${row ? (row.yes ? 'yes' : 'no') : ''}" aria-live="polite">${row ? `<span class="wn-por">${winPort(row.id, 's')}</span><h2>${esc(row.name)}</h2><p>${esc(row.text)}</p>` : '<p>Встают по одному.</p>'}
      ${over ? `<button type="button" class="wn-go" data-wn="verdict" data-main>${v.tally.won ? 'Деревня выбрала вас' : 'Деревня выбрала вождя'}</button>` : `<button type="button" class="wn-mini" data-wn="skip" data-main>Следующий</button>`}</article>
    ${side('yes', done.filter(r => r.yes))}</div>`;
}

function winEndHtml(v) {
  const e = v.end, b = winBook(), n = Object.keys(b.names || {}).length, P = WINTER_PLACES;
  return `<div class="wn-end ${e.how}"><small>${e.how === 'win' ? 'Вы новый вождь' : e.how === 'loss' ? `Вождём остаётся ${esc(v.Lname)}` : e.how === 'quit' ? `Вы отступились · вождём остаётся ${esc(v.Lname)}` : 'Зима кончилась'}${v.tally ? ` · ${v.tally.yes} за вас, ${v.tally.no} за вождя` : ''}</small><h1>${esc(e.name)}</h1><p class="wn-line">${esc(e.line)}</p>
    <div class="wn-ends"><section><h4>Что было потом</h4>${e.after.map(t => `<p>${esc(t)}</p>`).join('')}${e.promised.length ? `<h4>Весной придут за обещанным</h4><ul>${e.promised.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</section>
    ${e.how === 'quit' ? '' : `<section><h4>Чего вы не знали</h4>${e.hid.length ? `<ul>${e.hid.map(h => `<li>${esc(h.text)}</li>`).join('')}</ul>` : '<p>Вы узнали всё. Такое бывает редко.</p>'}</section>`}</div>
    ${v.camp ? winCampEndHtml(v) : `<p class="wn-book">${WIN.fresh ? 'Такой зимы у вас ещё не было. ' : ''}Разных зим прожито: <b>${n} из ${e.all}</b></p>
    <div class="wn-row"><button type="button" class="wn-go" data-wn="again" data-main>Ещё раз: ${esc(SIM.winterKind(b.n || 0).name)}</button>${S.hero && S._a.get(S.hero.id) ? `<button type="button" class="wn-mini" data-wn="live">Жить дальше за ${esc(SIM.nameCase(S._a.get(S.hero.id), 'accusative'))}</button>` : ''}<button type="button" class="wn-mini" data-wn="title">На титульный экран</button></div>
    <div class="wn-row wn-pl"><small>Другая деревня:</small>${P.map((p, i) => i === WIN.place ? '' : `<button type="button" class="wn-mini" data-wn="place:${i}">${esc(p.name)} <small>${p.hard}</small></button>`).join('')}</div>`}</div>`;
}
// the end of the winter in the campaign: the life goes on from here, and a loser with friends has a choice to make
function winCampEndHtml(v) {
  const e = v.end, me = S.hero && S._a.get(S.hero.id), nm = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} и ${l[l.length - 1]}` : l[0];
  const note = WIN.note ? `<p class="wn-news">${esc(WIN.note)}</p>` : '';
  if (!me) return `${note}<div class="wn-row"><button type="button" class="wn-go" data-wn="live" data-main>Дальше</button></div>`;
  if (e.split) return `${note}<p class="wn-text">За вас встали ${esc(nm(e.names))}. Они готовы уйти с вами: своя деревня, но без изб и с малым запасом. Или остаться там, где вождь вам враг.</p>
    <div class="wn-row"><button type="button" class="wn-go" data-wn="split" data-main>Увести их и поставить свою деревню</button><button type="button" class="wn-mini" data-wn="live">Остаться</button></div>`;
  return `${note}<div class="wn-row"><button type="button" class="wn-go" data-wn="live" data-main>${e.how === 'win' ? 'Править деревней' : e.exiled ? 'Искать новый дом' : 'Жить дальше'}</button></div>`;
}
function winPlanHtml(c) {
  return `<div class="wn-mid wn-camp"><span class="wn-por hero">${winPort(c.L, 'i')}</span><small>Вождь ${esc(c.Lname)}</small><h1>Место вождя</h1><p class="wn-text big">${esc(c.told)}</p>
    ${c.kind.line ? `<p class="wn-news wn-kind"><b>${esc(winUp(c.kind.name))}.</b> ${esc(c.because ? c.because + ' ' : '')}${esc(c.kind.line)}</p>` : ''}
    <p class="wn-text">До большого схода восемь недель. За вас должны встать <b>${c.need} из ${c.of}</b>${c.big ? `: в большой деревне за всех говорят ${c.of} самых уважаемых` : ''}. Начнут зиму на вашей стороне ${c.start}${c.own ? `, считая ${c.own === 'f' ? 'жену' : 'мужа'}` : ''}, и на всё у вас ${esc(winGrain(c.grain))}: остальное съест семья. Один из тех, кто вам улыбается, доносит вождю.${c.again ? ` В прошлый раз вы проиграли, и ${esc(c.Lname)} теперь настороже.` : ''}</p>
    <div class="wn-stake"><p class="yes"><b>Победите.</b> ${esc(c.win)}</p><p class="no"><b>Проиграете.</b> ${esc(c.lose)}</p></div>
    ${c.vow ? `<p class="wn-news"><b>${esc(c.vow)}</b></p>` : ''}${WIN.note ? `<p class="wn-news">${esc(WIN.note)}</p>` : ''}
    <div class="wn-row"><button type="button" class="wn-go" data-wn="begin" data-main>Начать</button><button type="button" class="wn-mini" data-wn="later">Ещё не время</button></div>
    <p class="wn-later">Решите позже — эта страница открывается из «Моего дела», вкладка «Место вождя», пока до весны хватает недель.</p></div>`;
}
function winHelpHtml() {
  return `<div class="wn-over"><article class="wn-card"><h2>Как играть</h2><ul class="wn-help"><li><b>Цель.</b> На сходе за вас должно встать больше половины деревни.</li><li><b>День.</b> Одно дело при свете: поговорить, помочь, пообещать. Сначала узнайте, чего человек хочет.</li><li><b>Ночь.</b> Одно дело в темноте: проследить, шепнуть, собрать улики на вождя. Могут увидеть.</li><li><b>Вождь.</b> Вы заранее видите, к кому он собрался. Успеете раньше — его ход пропадёт.</li><li><b>Характер.</b> Робкого можно прижать, гордого нельзя. Жадного купите вы, но и вождь тоже.</li><li><b>Сход.</b> Вождь трижды позовёт кого-то из ваших по имени. Устоит тот, кого что-то с вами связывает: исполненная просьба, сохранённая тайна. Страх не держит.</li><li><b>Каждая зима — своя.</b> Голодная, снежная, злая: в каждой меняется одно правило. О нём сказано до первого хода и справа на экране.</li><li><b>Доносчик.</b> Один из тех, кто вам улыбается, рассказывает всё вождю. На сходе он проголосует против.</li></ul><button type="button" class="wn-go" data-wn="help" data-main>Понятно</button></article></div>`;
}
function winDraw() {
  const el = winRoot(); if (!WIN.on) return;
  WTN.on = winTownOn(); WTN.live = false;
  // where everyone stood before: a person walks to his new place, he does not jump there
  for (const f of el.querySelectorAll('.wn-cols .wn-face')) { const r = f.getBoundingClientRect(); WIN.at.set(+f.dataset.id, [r.left, r.top]); }
  let html = '', v = !['load', 'plan'].includes(WIN.stage) && S && S.hero ? SIM.winterView(S) : null;
  WIN.view = v; if (WTN.on && WTN.seed === S.seed) WTN.goals = winTownGoals(v);
  const P = WINTER_PLACES[WIN.place];
  if (WIN.stage === 'load') html = `<div class="wn-mid"><h1>Одна зима</h1><p class="wn-text">Деревня «${esc(P.name)}» проживает свои первые три года: женится, ссорится, строит избы. Сейчас придёт ваша зима.</p><span class="wn-wait"></span></div>`;
  else if (WIN.stage === 'fail') html = `<div class="wn-mid"><h1>Не вышло</h1><p class="wn-text">Эту деревню открыть не получилось. Попробуйте ещё раз.</p><div class="wn-row"><button type="button" class="wn-go" data-wn="again" data-main>Ещё раз</button><button type="button" class="wn-mini" data-wn="title">На титульный экран</button></div></div>`;
  else if (WIN.stage === 'plan') html = winPlanHtml(WIN.can);
  else if (WIN.stage === 'who') html = `<div class="wn-mid wide"><small>Деревня «${esc(WIN.where.name)}», третья зима</small><h1>Кто вы?</h1><p class="wn-text">Весной деревня соберётся на сход. Вы хотите занять место вождя. Об этом пока никто не знает.</p>
    <div class="wn-picks">${WIN.where.heroes.map((h, i) => `<button type="button" class="wn-pick" data-wn="who:${i}"${i ? '' : ' data-main'}><span class="wn-por">${winPort(h.id, 'p')}</span><strong>${esc(h.name)}, ${h.age}</strong><b>${esc(h.w)}</b><small>${esc(h.tip)}</small></button>`).join('')}</div><button type="button" class="wn-mini" data-wn="title">Назад</button></div>`;
  else if (WIN.stage === 'story') html = `<div class="wn-mid"><span class="wn-por hero">${winPort(v.L, 'i')}</span><small>Вождь ${esc(v.Lname)}</small><h1>Вчера, у общего костра</h1><p class="wn-text big">${esc(v.why)}</p>${v.kind.line ? `<p class="wn-news wn-kind"><b>${esc(winUp(v.kind.name))}.</b> ${esc(v.kind.line)}</p>` : ''}<p class="wn-text">До весеннего схода восемь недель. За вас должны встать <b>${v.need} из ${v.of}</b>. Сейчас за вас ${v.for}. Один из тех, кто вам улыбается, доносит вождю.</p><button type="button" class="wn-go" data-wn="go" data-main>Начать зиму</button></div>`;
  else if (WIN.stage === 'week') html = `<div class="wn-mid"><h1 class="wn-pass">Проходит неделя</h1></div>`;
  else if (WIN.stage === 'vote') html = `${winHead(v)}${winVoteHtml(v)}`;
  else if (WIN.stage === 'end') html = winEndHtml(v);
  else if (v) {
    const G = v.gather, news = v.ph === 'day' || v.ph === 'event' || v.ph === 'gather' ? v.morning : [];
    // what a word or a deed has changed stands over the head of the one it has changed
    const moved = new Map(); if (WIN.res) for (const f of [...WIN.res.fx, ...WIN.res.chief.flatMap(c => c.fx)]) if (f.id && f.to !== undefined) moved.set(f.id, (moved.get(f.id) || 0) + f.to - f.from);
    const hits = WIN.res ? [...moved].filter(x => x[1]) : G && G.hits;
    html = `${WTN.on ? winTownHtml(v, hits) : ''}${winHead(v)}<main class="wn-main"><div class="wn-left"><div class="wn-top">${WTN.on ? winScore(v) : ''}
      ${v.ph === 'gather' ? '' : `<div class="wn-plan"><button type="button" class="wn-por wn-pb" data-wn="pick:${v.L}" aria-label="${esc(`Вождь ${v.Lname}`)}">${winPort(v.L, 'l')}</button><div><small>${v.ph !== 'night' && v.ph !== 'over' && !WIN.res ? 'Что задумал вождь на этой неделе' : 'Вождь на этой неделе'}</small>${v.chief.map((c, i) => `<p>${winSvg(c.icon)}<span><b>${esc(c.text)}.</b> ${v.ph === 'day' || v.ph === 'event' ? v.chief.findIndex(q => q.hint === c.hint) < i ? '' : esc(c.hint) : c.beat ? 'Вы успели раньше.' : ['guard', 'away', 'fooled', 'grief', 'shame'].includes(c.k) ? esc(c.hint) : 'Это уже случилось.'}</span></p>`).join('')}</div></div>`}
      ${news.map(t => `<p class="wn-news">${esc(t)}</p>`).join('')}
      </div>${winStageHtml(v, hits)}</div><aside class="wn-side">${WIN.note ? `<p class="wn-news">${esc(WIN.note)}</p>` : ''}${winSideHtml(v)}</aside></main>`;
  }
  if (WIN.help) html += winHelpHtml();
  if (WIN.ask && WIN.camp) html += `<div class="wn-over"><article class="wn-card"><h2>Отступиться?</h2><p class="wn-text">Схода не будет, вождь останется вождём. Те, кто уже за вас, станут верить вам меньше. Если вождь насторожился, он вам этого не забудет.</p><div class="wn-row"><button type="button" class="wn-go" data-wn="exit" data-main>Продолжать</button><button type="button" class="wn-mini" data-wn="quit">Отступиться</button></div></article></div>`;
  else if (WIN.ask) html += `<div class="wn-over"><article class="wn-card"><h2>Бросить зиму?</h2><p class="wn-text">Эта партия не сохранится.</p><div class="wn-row"><button type="button" class="wn-go" data-wn="exit" data-main>Играть дальше</button><button type="button" class="wn-mini" data-wn="title">На титульный экран</button></div></article></div>`;
  const side = el.querySelector('.wn-side'), keep = side && WIN.kept === `${v && v.ph}:${WIN.sel}` ? side.scrollTop : 0; WIN.kept = `${v && v.ph}:${WIN.sel}`;
  el.className = `wn ${v && winDark(v) && WIN.stage === 'play' || WIN.stage === 'week' ? 'night' : ''} st-${WIN.stage}${WTN.on ? ' town' : ''}`; el.innerHTML = html; if (WTN.on) winTownPlace();
  const now = el.querySelector('.wn-side'); if (now && keep) now.scrollTop = keep;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (const f of el.querySelectorAll('.wn-cols .wn-face')) {
    const was = WIN.at.get(+f.dataset.id); if (!was) continue; const r = f.getBoundingClientRect(), dx = was[0] - r.left, dy = was[1] - r.top;
    if (Math.abs(dx) + Math.abs(dy) > 2 && f.animate) f.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.3,.7,.2,1)' });
  }
}
// a save made in the middle of a winter opens at the table again; made at its end, it opens at the end: the choice to leave with one's friends is not lost
const winOpen = W => W && (W.ph !== 'end' || W.camp && !W.seen);
setInterval(() => { winCampCall(); if (!WIN.on && !WIN.busy && S && S.hero && winOpen(S.hero.winter) && !document.body.classList.contains('title-screen')) { WIN.camp = !!S.hero.winter.camp; const i = WINTER_PLACES.findIndex(p => p.seed === S.seed); WIN.place = i < 0 ? 0 : i; WIN.stage = { vote: 'vote', end: 'end' }[S.hero.winter.ph] || 'play'; WIN.vote = 0; WIN.res = null; WIN.flat = !!winBook().flat; winTownReset(); winShow(true); winDraw(); if (WIN.stage === 'vote') winVoteStep(); } }, 800);
window.__labWinter = { view: () => S && S.hero ? SIM.winterView(S) : null, stage: () => WIN.stage, busy: () => WIN.busy, shown: () => !WTN.on || WTN.live, start: i => startWinter(i), leave: () => winLeave(false), camp: () => ({ can: S && S.hero ? SIM.winterCan(S) : null, on: WIN.on, camp: WIN.camp }) };
