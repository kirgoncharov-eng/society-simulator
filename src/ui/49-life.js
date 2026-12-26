/* ---------- ИВ1 «Вы в летописи»: what happens to the hero's own family stops the clock ---------- */
// An event of the chronicle where the hero, a husband or a wife, or a child takes part (a wedding, a birth, a death and
// its cause, a dispute he is a side of, his stand against the chief and what came of it, a guardian for the children)
// and a secret someone told him: the world stops and the card «Почему + участники» opens, the same card the observer
// has. Where the engine has an answer, the card offers it (1–3 buttons); otherwise one button. Births and deaths the
// chronicle does not keep come from the hero's own memory (SIM: heroLife pages, negative ids).
// Show only: neither S nor S.rng is touched; the answers go through the same commands as the hero's sheet.
const LIFE = { key: null, S: null, t: 0, ev: 0, page: 0, told: new Set(), q: [], shown: [], open: null };
const LIFE_LINE = new Set(['sea', 'grown', 'built', 'word', 'farewell', 'near', 'call', 'elder']); // a page of his story told by a line, never by a stop
const lifeLine = m => LIFE_LINE.has(m.type) && !m.back; // one who has come back is worth a look: he waited for this
const LIFE_WAIT = 60; // days an event may wait to reach the hero (news from another village) before it is dropped
// the hero, a husband or a wife, the grown children (the small ones are not people of the world yet)
function lifeFamily(a) {
  const m = new Map([[a.id, 'self']]);
  if (a.spouse) m.set(a.spouse, 'spouse');
  for (const o of S.agents) if (o.mother === a.id || o.father === a.id) m.set(o.id, 'child');
  return m;
}
const lifeIds = e => [...(e.who || []), ...(e.author ? [e.author] : []), ...(e.against || [])];
const LIFE_WARD = /опекун|взять .*детей|к себе осиротевш/;
// which of the world's events are the hero's own moments (the list of ИВ1); the hero's memory pages always are
function lifeClaims(e) {
  if (!e || !heroOn()) return false;
  if (e.id < 0) return true;
  const a = heroA(), ids = lifeIds(e);
  if (e.secret) { const k = S.hero.ev[e.id]; return !!(k && k[1] === 'told'); }
  if (e.type === 'case' && e.court && /(^|\. )Вы решаете /.test(e.text || '')) return false; // he judged it himself: the question was his moment
  const Q = S.hero.woo; if (e.type === 'marriage' && Q && Q.a === a.id && ids.includes(a.id) && e.t >= Q.t0 && e.t <= Q.at) return false; // the end of the five evenings has told it
  if (e.type === 'marriage' && STG.wed === `${S.seed}:${e.id}`) return false; // he has said yes and has been shown the wedding on the stage (49-stage) or on the card of the outcome (49-came)
  const N9 = S.hero.nine; if (N9 && (e.type === 'case' || e.type === 'exile') && e.t >= N9.t0 && e.t <= N9.at) return false; // the nine days have told it on their own page
  if (e.type === 'marriage' || e.type === 'case') { const fam = lifeFamily(a); return ids.some(id => fam.has(id)); }
  const W = S.hero.winter; if (W && W.camp && e.t >= W.t0 && e.t <= W.t0 + 90 && (e.type === 'coup' || e.type === 'exile')) return false; // the end of the winter's page has told it
  if (e.type === 'coup') return (e.who || [])[0] === a.id; // he stood against the chief
  if (e.type === 'exile') return ids.includes(a.id);      // what came of it
  if (e.type === 'ransom') { const q = SIM.heroAsks(S).last; if (q && /^(war|threat)$/.test(q.k) && !q.late && e.t >= q.t && e.t - q.t < 3) return false; } // the chief has answered it himself and has seen them go
  if (e.type === 'battle' || e.type === 'ransom') return ids.includes(a.id) || !!a.group && (e.gs || []).slice(0, 2).includes(a.group) && !e.causes; // his village's war: how it ended (the plundered garden and the captives are its follow-ups)
  if (e.type === 'rite') return ids.includes(a.id) && LIFE_WARD.test(e.text || '');
  return false;
}
// once a day: what is new since the last look; a new hero, an heir or a loaded game start from now
function lifeTick() {
  if (!heroOn()) return;
  const H = S.hero, key = `${H.id}:${H.since}`;
  // the runner sends a fresh copy of the world every day (a worker): the same life goes on while the day moves forward
  // and nothing is taken back; a new hero, an heir, a load of another day start from now
  const goesOn = LIFE.key === key && (LIFE.S === S || (S.tick >= LIFE.t && S.tick - LIFE.t <= LIFE_WAIT && (S.evId || 0) >= LIFE.ev && (H.lifeId || 0) <= LIFE.page));
  LIFE.S = S; LIFE.t = S.tick;
  if (!goesOn) {
    LIFE.resets = (LIFE.resets || 0) + 1;
    // the day the hero begins (or the heir, or a loaded game) still counts: what happened on it is not lost
    const fresh = e => e && e.t >= S.tick - 1 && e.t >= H.since;
    LIFE.q = [];
    for (let id = -1; id >= (H.lifeId || 0); id--) if (fresh(H.mem && H.mem[id]) && !lifeLine(H.mem[id])) LIFE.q.push([id, S.tick]);
    for (let id = S.evId || 0; id > 0; id--) { const e = SIM.eventById(S, id); if (e && e.t < S.tick - 1) break; if (fresh(e) && !e.secret && lifeClaims(e)) LIFE.q.unshift([id, S.tick]); }
    Object.assign(LIFE, { key, ev: S.evId || 0, page: H.lifeId || 0 });
    LIFE.told = new Set((S.secrets || []).filter(id => H.ev[id] && H.ev[id][1] === 'told'));
    return;
  }
  for (let id = LIFE.ev + 1; id <= (S.evId || 0); id++) { const e = SIM.eventById(S, id); if (e && !e.secret && lifeClaims(e)) LIFE.q.push([id, S.tick]); }
  LIFE.ev = S.evId || 0;
  for (let id = LIFE.page - 1; id >= (H.lifeId || 0); id--) { const m = H.mem && H.mem[id]; if (m && lifeLine(m)) { GUIDE.toast = m.you; GUIDE.toastAt = S.tick; } else LIFE.q.push([id, S.tick]); } // a child is grown: a line, not a stop
  LIFE.page = H.lifeId || 0;
  for (const id of S.secrets || []) if (!LIFE.told.has(id) && H.ev[id] && H.ev[id][1] === 'told') { LIFE.told.add(id); LIFE.q.push([id, S.tick]); }
}
// the first moment that has reached the hero opens its card; one that never reached him in LIFE_WAIT days is dropped
function lifeStop() {
  lifeTick();
  while (LIFE.q.length) {
    const [id, t0] = LIFE.q[0], e = visibleEvent(id);
    if (!e) { if (S.tick - t0 > LIFE_WAIT) { LIFE.q.shift(); continue; } return false; }
    LIFE.q.shift();
    lifeCard(e);
    return true;
  }
  return false;
}
// who the event is to the hero, in one line
function lifeYou(e, a) {
  if (e.secret) return 'Вам рассказали. Это тайна: о ней знают немногие.';
  if (e.type === 'birth' || e.type === 'kid') return 'Ваш ребёнок';
  if (e.id < 0 && e.type === 'death') return e.rel === 'spouse' ? sexW(a, 'Ваша жена', 'Ваш муж') : 'Ваш ребёнок';
  if (e.id < 0 && e.back) return 'К вам вернулись';
  const fam = lifeFamily(a), ids = lifeIds(e);
  if (ids.includes(a.id)) return 'Вы — участник';
  if (e.type === 'battle' || e.type === 'ransom') return 'Война вашей деревни';
  const id = ids.find(x => fam.has(x)), o = id != null && S._a.get(id); if (!o) return '';
  return fam.get(id) === 'spouse' ? `${sexW(o, 'Ваш муж', 'Ваша жена')} ${o.name}` : `${sexW(o, 'Ваш сын', 'Ваша дочь')} ${o.name}`;
}
// the answers the engine has for this moment: [label, data attribute, keep the clock stopped]
function lifeOpts(e, a) {
  const out = [];
  if (e.id < 0 && e.type === 'death' && e.rel === 'spouse' && !a.spouse && a.age >= 18) out.push([sexW(a, 'Искать новую жену', 'Искать нового мужа'), 'data-hero-form="court"', true]);
  if (e.id < 0 && e.type === 'death' && e.hungry && SIM.feedHelps(S, a)) out.push([SIM.feedLabel(S, a), 'data-hero-cmd="feed"', false]);
  if (e.id < 0 && e.type === 'birth' && lifeNames(e).length < 2 && !(S.rights || []).some(r => r.what === 'ward' && r.of === a.id && r.end === undefined)) out.push(['Назвать опекуна для детей', 'data-hero-form="guardian"', true]);
  return out.slice(0, 2);
}
// the newborn has a name already; the others his parents may give him (58-kidname)
function lifeNames(e) { const k = e.born && (S.kids || []).find(c => c.t === e.born[0] && c.mo === e.born[1]); return k ? SIM.kidNames(S, k) : []; }
function lifeNamesHtml(e) {
  const N = e.type === 'birth' ? lifeNames(e) : []; if (!N.length) return '';
  const f = e.kid === 'f', it = f ? 'её' : 'его';
  return `<div class="life-names"><p>${f ? 'Дочь' : 'Сына'} зовут <b>${esc(N[0].nm)}</b>.${N.length > 1 ? ` Можно назвать ${it} иначе:` : ''}</p>${N.slice(1).map((x, i) => `<button type="button" class="cm-btn-sec" data-life-name="${i + 1}"><b>${esc(x.nm)}</b><small>${esc(!x.by ? x.text[0].toUpperCase() + x.text.slice(1) : `Это имя предлагает ${(S._a.get(x.by) || {}).name || 'друг'}. Для ${sexW(S._a.get(x.by) || { sex: 'm' }, 'него', 'неё')} это честь, ${sexW(S._a.get(x.by) || { sex: 'm' }, 'он', 'она')} станет вам ближе`)}</small></button>`).join('')}</div>`;
}
function lifeCard(e) {
  const a = heroA(); if (!a) return;
  focusEv = null;
  focusFromGame(e.id < 0 && e.you ? { ...e, text: e.you, why: e.youWhy || e.why } : e); // the same day it is said to him; the page keeps the words for those who read it later
  LIFE.shown.push({ id: e.id, t: S.tick, type: e.type, text: e.text, ...(e.id < 0 && e.you && { you: e.you }) });
  if (LIFE.shown.length > 40) LIFE.shown.shift();
  const box = $('focus'), you = lifeYou(e, a);
  LIFE.open = e; if (box.firstElementChild) box.firstElementChild.classList.add('life-moment'); // the stage plays it (49-stage)
  const meta = box.querySelector('.cm-ev-meta, em');
  const lost = warLosses(e); if (you && meta) meta.insertAdjacentHTML('afterend', `<p class="life-you">${esc(you)}${lost ? `. ${esc(lost)}` : ''}</p>`);
  const acts = box.querySelector('.cm-ev-acts, .acts'), opts = lifeOpts(e, a);
  if (acts) acts.insertAdjacentHTML('beforebegin', lifeNamesHtml(e));
  for (const b of box.querySelectorAll('[data-life-name]')) b.addEventListener('click', () => {
    const x = lifeNames(e)[+b.dataset.lifeName]; if (!x) return;
    heroOrder('name', { by: a.id, t: e.born[0], mo: e.born[1], nm: x.nm }, `назвать ${e.kid === 'f' ? 'дочь' : 'сына'} ${x.nm}`);
    GUIDE.toast = `${e.kid === 'f' ? 'Вашу дочь' : 'Вашего сына'} зовут ${x.nm}${x.for ? `, ${x.text}` : x.by ? `. Имя ${sexW(S._a.get(x.by), 'дал', 'дала')} ${S._a.get(x.by).name}` : ''}`; GUIDE.toastAt = S.tick;
    box.classList.remove('cm-wide'); endFocus();
  });
  if (acts && opts.length) {
    acts.insertAdjacentHTML('afterbegin', opts.map(([label, attr], i) => `<button type="button" class="cm-btn-sec life-opt" data-life-opt="${i}" ${attr}>${esc(label)}</button>`).join(''));
    for (const b of acts.querySelectorAll('[data-life-opt]')) b.addEventListener('click', () => {
      const stay = opts[+b.dataset.lifeOpt][2];
      box.classList.remove('cm-wide');
      if (stay) { focusResume = focusGame = false; closeFocus(); } else endFocus();
    });
  }
  ffTick(); heroGuideRender(true);
}
// tools/life-check.mjs --page: what was shown, a mother due soon (to become her), the hero's story
window.__labLife = {
  shown: () => LIFE.shown.slice(), waiting: () => LIFE.q.length, resets: () => LIFE.resets || 0,
  hero: () => S && S.hero && { id: S.hero.id, on: heroOn(), pages: Object.keys(S.hero.mem || {}).filter(k => +k < 0), q: LIFE.q.slice(), key: LIFE.key, page: LIFE.page },
  due: (lo, hi) => { const a = S && S.agents.find(o => o.preg && o.preg.due - S.tick > lo && o.preg.due - S.tick < hi && o.group && S._g.get(o.group).home); return a ? a.id : null; },
  story: () => heroOn() ? SIM.storyOf(S, S.hero.id, 30).map(x => x.ev.text) : []
};
