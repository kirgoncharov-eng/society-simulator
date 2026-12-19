/* ---------- Понятная игра: цель жизни, следующий шаг и первый год с подсказками ---------- */
// The author tried the campaign and found nothing understandable. A new player needs, at every moment: who am I, what is
// my goal, what is the next step and which button does it. The path of a life is read from the world (UI only, the
// engine is untouched): a village, a wife or husband, a roof, the first year, children, a grown heir. Each step names
// what to press; a step the world brings by itself (the world does not wait for the player) is greeted when it comes.

const GUIDE = { done: null, heroId: null, toast: null, toastAt: 0 };

// who could take the hero in as a lodger: a member of his community with a house of his own
function lodgeHosts(a, g) {
  if (!g || !g.home) return [];
  return g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 16 && m.house && (g.houses || []).some(h => h.id === m.house && h.owner === m.id));
}
// fields one could take half-shares on
function shareFields(a, g) { return g && g.home ? g.fields.filter(x => x.owner != null && x.owner !== a.id && !x.pledge && !x.share) : []; }

const PLAY_BTN = label => `<button type="button" class="main" data-hero-live>${esc(label)}</button>`;

// the path of a life: what is done, what is now, and what to press
function heroPath(a, g) {
  const H = S.hero, k = heroKids(a), spouseW = sexW(a, 'жену', 'мужа'), lived = S.tick - (H.since || 0);
  const grownKid = k.grown.find(c => c.age >= 16);
  const steps = [];
  // 1. a village of one's own
  steps.push({
    key: 'home', title: 'Осесть на острове', done: !!(g && g.home),
    doneText: g ? `Община «${g.name}» осела и ставит деревню.` : '',
    now: !g ? (a.guide ? `Вы живёте своим станом. Можно жить так или просить приюта в деревне.` : 'У вас нет своих. Без общины нет ни поля, ни крова, ни защиты. Попросите приюта у ближней деревни: кнопки во вкладке «Герой».')
      : 'Пока община ищет берег, пустите время. Когда она осядет, вы выберете, чем займётесь в этот сезон.',
    acts: !g && !a.guide ? `<button type="button" class="main" data-hero-open>Просить приюта</button>` : PLAY_BTN('Пустить время'),
  });
  // 2. a family: without it the line ends with the hero
  const court = !a.spouse && a.age >= 16;
  steps.push({
    key: 'spouse', title: a.sex === 'f' ? 'Выйти замуж' : 'Жениться', done: !!a.spouse,
    doneText: a.spouse ? `${sexW(a, 'Вы женаты', 'Вы замужем')}: ${(S._a.get(a.spouse) || {}).name || ''}.` : '',
    now: `Без ${sexW(a, 'жены', 'мужа')} не будет детей, а дети — это продолжение игры: когда вы умрёте, вы продолжите за ребёнком. Вернее всего — выбрать на сезон «Ходить на посиделки»: кому приглянетесь, ${a.sex === 'f' ? 'тот посватается' : 'та сама захочет пойти за вас'}. ${a.sex === 'f' ? 'Можно и самой искать мужа.' : 'Можно и свататься самому.'} Ответ придёт на рассвете.`,
    acts: court ? `<button type="button" class="main" data-hero-form="court">${a.sex === 'f' ? 'Искать мужа' : 'Свататься'}</button><button type="button" data-hero-ff>Ждать предложения</button>` : PLAY_BTN('Пустить время'),
  });
  // 3. a roof: houses are raised by the whole community over months; a lodging is quicker
  const hosts = lodgeHosts(a, g);
  steps.push({
    key: 'roof', title: 'Своя крыша', done: !!(a.shel || a.house),
    doneText: 'У вас есть крыша над головой.',
    now: `Вы живёте в шалаше, а зимой в нём болеют. Выберите на сезон «Ставить свою избу»: навозите брёвен — и деревня поставит избу вам следующей.${hosts.length ? ' Быстрее — проситься на постой к хозяину избы и платить ему зерном.' : ''}`,
    acts: hosts.length ? `<button type="button" class="main" data-hero-pick="lodge">Проситься на постой</button>${PLAY_BTN('Ждать своей избы')}` : PLAY_BTN('Ждать своей избы'),
  });
  // 4. the first year: work, harvest, winter
  const share = shareFields(a, g);
  steps.push({
    key: 'year', title: 'Прожить первый год', done: lived >= 360,
    doneText: 'Первый год позади.',
    now: `В начале каждого сезона вы решаете, чем заняться: работать на общину, промышлять для себя, помогать соседям, ставить свою избу. Ваш запас — ${measW(a.wealth)}. ${share.length ? 'Можно и взять у соседа поле исполу: половина урожая ваша.' : ''} До конца года ${yearsLeft(360 - lived)}.`,
    acts: `${share.length ? `<button type="button" data-hero-pick="share">Взять поле исполу</button>` : ''}${PLAY_BTN('Жить дальше')}`,
  });
  // 5. children
  steps.push({
    key: 'kids', title: 'Дети', done: k.grown.length + k.small.length > 0,
    doneText: 'В семье есть дети.',
    now: a.spouse ? 'Дети рождаются в браке сами. Берегите семью от голода и мора: если в деревне беда, можно перебраться с семьёй в другую.' : `Сначала нужен ${sexW(a, 'жена', 'муж')}.`,
    acts: PLAY_BTN('Пустить время'),
  });
  // 6. a grown heir: the line goes on
  steps.push({
    key: 'heir', title: 'Вырастить наследника', done: !!grownKid,
    doneText: grownKid ? `${grownKid.name} ${sexW(grownKid, 'вырос', 'выросла')}: род продолжится.` : '',
    now: `Ребёнок станет взрослым в 16 лет. Если вы умрёте раньше, детей возьмёт родня — назовите опекуна, которому верите.${k.small.length ? '' : ''}`,
    acts: `${k.small.length && g ? '<button type="button" data-hero-form="guardian">Назвать опекуна</button>' : ''}${PLAY_BTN('Пустить годы')}`,
  });
  return steps;
}
function yearsLeft(days) {
  const m = Math.max(1, Math.round(days / 30));
  return m >= 12 ? 'год' : `${m} ${m === 1 ? 'месяц' : m < 5 ? 'месяца' : 'месяцев'}`;
}
// open troubles override the plan
function heroTrouble(a, g) {
  if (g && g.home && g.thirst) return `Беда: «${g.name}» мучается жаждой. Если не станет легче, перебирайтесь с семьёй к воде.`;
  if (g && g.home && g.sick) return `Беда: в «${g.name}» мор. Берегите детей.`;
  if (a.feud && !a.feud.done) return `За вами долг крови: месть за ${a.feud.rel} ${a.feud.v}.`;
  return '';
}
// an order waiting for dawn, or the last answer
function heroWaiting() {
  const last = (S.heroOrders || []).slice(-1)[0];
  if (!last) return '';
  const r = orderResult(last[0]);
  if (!r) return '';
  return r === 'ждёт рассвета' ? `Вы решили: ${last[1]}. Ответ придёт на рассвете — пустите время.` : `Ответ: ${last[1]} — ${r}.`;
}

/* ----- the goal bar at the top of the map ----- */
let guideKey = '';
function heroGuideRender(force) {
  const el = $('heroGoal'); if (!el) return;
  if (!heroOn()) { el.hidden = true; guideKey = ''; return; }
  document.body.classList.toggle('hero-sel', sel === S.hero.id); // the hero's own card would repeat the «Герой» tab
  const a = heroA(), g = a.group && S._g.get(a.group);
  const steps = heroPath(a, g), cur = steps.find(s => !s.done), i = cur ? steps.indexOf(cur) : steps.length;
  const trouble = heroTrouble(a, g), wait = heroWaiting();
  const askBar = typeof choiceBar === 'function' ? choiceBar() : '';
  const seasonB = typeof seasonBar === 'function' ? seasonBar(a) : '';
  const orderB = typeof chiefOrderBar === 'function' ? chiefOrderBar() : ''; // КМ9.1
  const k = `${a.id}|${JSON.stringify(typeof seasonParts === 'function' ? seasonParts(a) : null)}|${steps.map(s => +s.done).join('')}|${Math.floor(S.tick / 30)}|${trouble}|${wait}|${playing}|${typeof CHOICE !== 'undefined' && CHOICE.ff}|${GUIDE.toast}|${Math.round(a.wealth)}|${askBar}|${seasonB}|${orderB}`;
  if (!force && k === guideKey) return;
  guideKey = k;
  el.hidden = false;
  const dots = steps.map((s, j) => `<i class="${s.done ? 'done' : j === i ? 'now' : ''}" title="${esc(s.title)}${s.done ? ' — сделано' : j === i ? ` — ${s.now}` : ''}"></i>`).join('');
  // КМ8: what the hero has chosen to do leads; the path of a life stays below, as a reminder, not as an order
  const W = typeof seasonParts === 'function' ? seasonParts(a) : null;
  const head = W ? `<em>Ваше дело · ${esc(SEASON_NAME[W.s] || 'сезон')}</em><b>${esc(W.label)}</b>`
    : cur ? `<em>Цель ${i + 1} из ${steps.length}</em><b>${esc(cur.title)}</b>` : '<em>Путь пройден</em><b>Живите своей жизнью</b>';
  const text = W ? [W.tail ? W.tail[0].toUpperCase() + W.tail.slice(1) + '.' : '', W.last ? `Недавно: ${W.last}.` : '', W.habit ? habitWords(W.habit) : W.quiet ? 'Совета не собирали: ни одно дело вождя в эту пору ничего не стоило. Затеять своё можно с карточки вождя.' : 'Это дело на один сезон.'].filter(Boolean).join(' ')
    : cur ? cur.now : 'Главное сделано: у вас есть семья и взрослый наследник. Дальше — ваша воля: мельница, поле, своё дело, переезд. Всё это — во вкладке «Герой».';
  const pathLine = W && cur ? `<p class="hg-path">Путь жизни, веха ${i + 1} из ${steps.length}: ${esc(cur.title.toLowerCase())}</p>` : '';
  el.innerHTML = `<div class="hg-top">${head}<span class="hg-dots" aria-label="Путь жизни">${dots}</span></div>
    ${GUIDE.toast ? `<p class="hg-toast">✓ ${esc(GUIDE.toast)}</p>` : ''}
    ${askBar}
    ${seasonB}
    ${orderB}
    ${trouble ? `<p class="hg-trouble">${esc(trouble)}</p>` : ''}
    <p class="hg-text">${esc(text)}</p>
    ${pathLine}
    ${wait ? `<p class="hg-wait">${esc(wait)}</p>` : ''}
    <div class="hg-acts">${cur ? cur.acts : PLAY_BTN('Пустить время')}${typeof CHOICE !== 'undefined' && CHOICE.ff ? '<button type="button" disabled>⏩ Быстро до решения…</button>' : `<button type="button" data-hero-ff title="Время бежит быстро и вернётся к обычному ходу, когда жизнь спросит вас (свадьба, служба, беда) или кончится год">${W && W.habit ? 'До перемены ⏩' : 'До следующего решения ⏩'}</button>`}${playing ? '<button type="button" data-hero-stop>Пауза</button>' : ''}<button type="button" data-hero-open title="Всё о вашем герое: семья, дела, права и вести">Мой герой</button></div>`;
  // the play button says what it does
  for (const b of el.querySelectorAll('[data-hero-live]')) if (playing) { b.textContent = 'Время идёт…'; b.disabled = true; b.classList.remove('main'); }
}

// a step the world (or the player) has just brought: greet it, once
function heroGuideTick() {
  if (!heroOn()) { GUIDE.heroId = null; heroGuideRender(false); return; }
  const a = heroA(), g = a.group && S._g.get(a.group), steps = heroPath(a, g);
  if (GUIDE.heroId !== a.id) { GUIDE.heroId = a.id; GUIDE.done = new Set(steps.filter(s => s.done).map(s => s.key)); GUIDE.toast = null; }
  const fresh = steps.filter(s => s.done && !GUIDE.done.has(s.key));
  if (fresh.length) {
    for (const f of fresh) GUIDE.done.add(f.key);
    const last = fresh[fresh.length - 1], next = steps.find(s => !s.done);
    GUIDE.toast = last.doneText; GUIDE.toastAt = S.tick;
    if ($('focus').hidden && fresh.some(f => f.key === 'spouse' || f.key === 'kids' || f.key === 'heir' || f.key === 'year')) heroMilestone(fresh, next);
  } else if (GUIDE.toast && S.tick - GUIDE.toastAt > 10) GUIDE.toast = null; // СХ.1: a word, not a sign that hangs for a season
  heroGuideRender(false);
}
// СХ.1: a reached goal is a letter in the corner (49-choice campNote); the clock keeps going
function heroMilestone(done, next) {
  campNote(`<em>${done.length > 1 ? 'Цели достигнуты' : 'Цель достигнута'}</em><strong>${esc(done.map(x => x.title).join(' · '))}</strong>${done.map(x => `<p>${esc(x.doneText)}</p>`).join('')}
    ${next ? `<p><b>Следующая цель — ${esc(next.title.toLowerCase())}.</b> ${esc(next.now)}</p>` : '<p><b>Главное сделано.</b> Дальше — ваша воля.</p>'}`);
}

/* ----- choosing a hero: three different starts instead of a list of names ----- */
function heroSuggest() {
  const ok = a => a.age >= 17 && a.age < 42 && a.group && S._g.has(a.group);
  const pool = S.agents.filter(ok).sort((x, y) => x.id - y.id);
  const used = new Set(), pick = f => { const a = pool.find(x => !used.has(x.id) && f(x)); if (a) used.add(a.id); return a; };
  const out = [];
  const single = pick(a => !a.spouse && a.age < 30 && a.role !== 'leader');
  if (single) out.push([single, `${sexW(single, 'Молодой, не женат', 'Молодая, не замужем')}`, `Начните с нуля: найдите ${sexW(single, 'жену', 'мужа')}, крышу и хлеб. Самый понятный старт.`, 'просто']);
  const wed = pick(a => a.spouse && a.role !== 'leader');
  if (wed) out.push([wed, `${sexW(wed, 'Женат', 'Замужем')}, семья уже есть`, 'Ваша забота — дом, дети и запас на зиму. Хорошо, если хотите сразу вести хозяйство.', 'просто']);
  const head = pick(a => a.role === 'leader');
  if (head) out.push([head, 'Глава общины', 'За вами идут люди, но мир не подыгрывает и вам: голод, обиды и соседи — ваша забота.', 'сложнее']);
  for (const a of pool) { if (out.length >= 3) break; if (!used.has(a.id)) { used.add(a.id); out.push([a, a.spouse ? sexW(a, 'Женат', 'Замужем') : sexW(a, 'Не женат', 'Не замужем'), 'Обычная жизнь первого поселенца.', 'просто']); } }
  return out;
}
function heroChooser() {
  playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
  const box = $('focus'); box.style.setProperty('--c', C.slate);
  const cards = heroSuggest().map(([a, tag, why, hard]) => {
    const g = S._g.get(a.group);
    return `<button type="button" class="hero-pick" data-hero-be="${a.id}"><b>${esc(a.name)}, ${esc(yearsW(a.age))}</b><span class="hp-tag">${esc(tag)} · «${esc(g.name)}» · ${esc(hard)}</span><span>${esc(why)}</span></button>`;
  }).join('');
  box.innerHTML = `<em>Игра за человека</em><strong>Кем вы будете?</strong>
    <p>Вы проживёте жизнь одного из первых поселенцев. Цель простая: <b>выжить, завести семью и вырастить детей</b>. Когда герой умрёт, игра продолжится за его взрослым ребёнком — так можно провести род через века.</p>
    <div class="hero-picks">${cards}</div>
    <p class="who">Можно выбрать и любого другого взрослого: нажмите на человека на карте и «Играть за него».</p>
    <div class="acts"><button type="button" id="go">Назад, просто смотреть</button></div>`;
  box.hidden = false;
  $('go').onclick = () => { box.hidden = true; lastStop = performance.now(); playing = true; syncPlay(); };
}

/* ----- campaign stops: only what is about the hero and his own people ----- */
const HERO_STOP = new Set(['drought', 'thirst', 'revenge', 'plague', 'coup', 'schism', 'famine', 'battle', 'conquest', 'revolt', 'exodus', 'merge']);
function heroStopOk(e) {
  const a = heroA(); if (!a) return false;
  if (typeof lifeClaims === 'function' && lifeClaims(e)) return false; // ИВ1: its own card stops the clock, no letter
  const fam = new Set([a.id, a.spouse, ...heroKids(a).grown.map(c => c.id)].filter(Boolean));
  if ((e.who || []).some(id => fam.has(id)) && !e.first) return true;
  return HERO_STOP.has(e.type) && !!a.group && (e.gs || []).includes(a.group);
}

/* ----- clicks of the guide ----- */
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-hero-live],[data-hero-ff],[data-hero-stop],[data-hero-open],[data-hero-choose],[data-full-ui]');
  if (!t || !S) return;
  const ds = t.dataset;
  if (ds.heroLive !== undefined) { holdTime(false); if (focusEv || !$('focus').hidden) { if (typeof closeFocus === 'function') closeFocus(); } lastStop = performance.now(); playing = true; syncPlay(); heroGuideRender(true); return; }
  if (ds.heroFf !== undefined) { if (typeof fastForward === 'function') fastForward(); return; }
  if (ds.heroStop !== undefined) { holdTime(true); if (typeof ffEnd === 'function') ffEnd(); playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay(); heroGuideRender(true); return; }
  if (ds.heroOpen !== undefined) { openHeroPane(); return; }
  if (ds.heroChoose !== undefined) { heroChooser(); return; }
  if (ds.fullUi !== undefined) { document.body.classList.toggle('full-ui'); heroRender(true); }
});
