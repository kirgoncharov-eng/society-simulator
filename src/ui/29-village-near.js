/* ---------- «Соседи»: a notice over a house that can be answered (движок — 58-neighbours.js) ---------- */
// What happened next door is not only news: while the door is open (some two weeks for a death or a dispute, as long as the
// house is being raised), the notice stays over the house with the word «Пойти». A click sends the hero there with the next
// morning, and the scene is played at once (49-stage). Beyond the frame the notice waits at its edge. While he is with a
// neighbour, a quiet notice says how long. Only for one who waits for him the fast run gives way to the even pace.
// The view only reads SIM.heroNear and sends the ordinary command «near».
const NEAR = { key: '', tags: [], view: null, sent: 0, sentT: 0, why: 0, whyT: 0, told: new Set(), here: null };
const NEAR_ICON = { grief: 'death', build: 'home', court: 'court' };
const nearSeen = W0 => { const key = `${W0.seed}|${W0.tick}|${W0.hero ? W0.hero.id : 0}`; if (NEAR.key !== key) { NEAR.key = key; NEAR.view = SIM.heroNear(W0); nearNote(W0); } return NEAR.view; };
// the plain notice of the same thing would say it twice
function nearNotices(W0, list) {
  const V = nearSeen(W0); if (!V) return list; const fresh = V.open.filter(o => W0.tick - o.t < 2);
  return list.filter(m => !fresh.some(o => (o.k === 'grief' && m.k === 'death' && (o.kid ? m.kid && m.id === o.who : o.name && m.text.includes(o.name))) || (o.k === 'court' && m.k === 'court' && (m.id === o.who || m.id === o.w2))));
}
function nearClear() { for (const m of NEAR.tags) if (m.node) m.node.remove(); NEAR.tags = []; }
// the notices of this day; each keeps its node while its occasion stands
function nearTags(W0) {
  const V = nearSeen(W0), B = seaTag(W0); if (!V && !B) { nearClear(); return []; }
  const want = (V ? V.open : []).map(o => ({ key: `n${o.id}`, k: NEAR_ICON[o.k], o, x: o.x, y: o.y }));
  if (B) want.push(B); // «За морем»: the boat on the shore (49-sea)
  if (V && V.busy) { const p = V.busy.w != null && nearPlace(W0, V.busy); if (p) want.push({ key: `h${V.busy.t}`, k: V.busy.site ? 'home' : 'death', here: V.busy, x: p.x, y: p.y }); }
  for (const m of NEAR.tags) if (!want.some(w => w.key === m.key) && m.node) m.node.remove();
  NEAR.tags = want.map(w => Object.assign(NEAR.tags.find(m => m.key === w.key) || { key: w.key, near: 1, born: performance.now() }, w));
  for (const m of NEAR.tags) nearDraw(W0, m);
  return NEAR.tags;
}
function nearPlace(W0, B) {
  const me = W0._a.get(W0.hero.id), g = me && W0._g.get(me.group), m = W0._a.get(B.w); if (!g || !m) return null;
  return B.site && g.site && g.site.id === B.site ? g.site : (g.houses || []).find(h => h.id === m.house) || g.home;
}
function nearDraw(W0, m) {
  let box = $('villageNear');
  if (!box) { box = document.createElement('section'); box.id = 'villageNear'; box.className = 'vm-box'; box.setAttribute('aria-label', 'Соседи'); $('dayScenePins').before(box); }
  const o = m.o, sea = m.sea, sent = o && NEAR.sent === o.id && W0.tick - NEAR.sentT < 2, why = o && NEAR.why === o.id && performance.now() - NEAR.whyT < 4000, last = o && o.left <= 4;
  const word = sea ? sea.word : m.here ? '' : sent ? 'Идёте…' : why ? o.no : o.no ? 'Не сейчас' : 'Пойти', text = sea ? sea.text : m.here ? `Вы здесь ещё ${dayWord(Math.max(1, m.here.left))}` : o.text, key = `${text}|${word}|${last}`;
  if (m.drawn === key && m.node && m.node.isConnected) return;
  let n = m.node; if (!n || !n.isConnected) { n = m.node = document.createElement(m.here ? 'span' : 'button'); n.className = `vm-tag is-${m.k} ${m.here ? 'is-here' : 'is-near'}`; if (o) { n.type = 'button'; n.dataset.near = o.id; } if (sea) { n.type = 'button'; n.dataset.sea = 'open'; } box.appendChild(n); m.dodge = []; }
  m.drawn = key; n.classList.toggle('is-last', !!last);
  if (o) { n.setAttribute('aria-disabled', String(!!(o.no || sent))); n.title = o.no || `${o.tie ? `${o.tie[0].toUpperCase()}${o.tie.slice(1)}: там вас ждут. ` : ''}${last ? 'Скоро будет поздно. ' : ''}Что сделать, решите на месте`; }
  n.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${VM_ICON[m.k]}</svg><span>${esc(text)}</span>${word ? `<b>${esc(word)}</b>` : ''}`; m.w = n.offsetWidth;
}
// where the notice stands when its house is out of the frame: on the line towards it, at the edge
function nearEdge(v) {
  let x = v.x, y = v.y; if (v.z > 1) { x = -x; y = -1; } const k = Math.max(Math.abs(x) / 0.94, Math.abs(y) / 0.8, 1e-3); v.x = x / k; v.y = y / k; v.z = 0;
}
// without the 3D village (or while it is not seen) the same comes as a letter in «Вести»
function nearNote(W0) {
  const V = NEAR.view; if (!V || typeof V3 !== 'undefined' && V3.on && V3.ready || CHOICE.ff) return;
  for (const o of V.open) { const k = `${W0.seed}:${o.id}`; if (NEAR.told.has(k) || o.no || W0.tick - o.t > 6) continue; NEAR.told.add(k); campNote(`<em>Соседи</em><p>${esc(o.text)}</p><button type="button" class="cn-more" data-near="${o.id}">Пойти</button>`); }
}
// the fast run gives way when somebody waits for the hero: once for each occasion
function nearFast() {
  if (!CHOICE.ff || !S || !heroOn() || typeof SIM.heroNear !== 'function') return false;
  const V = nearSeen(S), o = V && V.open.find(q => q.tie && !q.no && !NEAR.told.has(`ff${S.seed}:${q.id}`)); if (!o) return false;
  NEAR.told.add(`ff${S.seed}:${o.id}`); ffEnd(); nearNote(S); return true;
}
document.addEventListener('click', async ev => {
  const b = ev.target.closest && ev.target.closest('[data-near]'); if (!b || !S || !heroOn()) return;
  const id = +b.dataset.near, V = SIM.heroNear(S), o = V && V.open.find(q => q.id === id); if (b.closest('#campNote')) noteDone();
  if (!o) { campNote('<em>Соседи</em><p>Поздно: там управились без вас.</p>', 6000); return; }
  if (o.no) { NEAR.why = id; NEAR.whyT = performance.now(); return; }
  if (NEAR.sent === id && S.tick - NEAR.sentT < 2) return;
  NEAR.sent = id; NEAR.sentT = S.tick; const who = S._a.get(o.who);
  await heroOrder('near', { by: S.hero.id, id }, `пойти к ${SIM.nameCase(who, 'dative')}`);
  if (!playing) resumeTime();
});
// while he is with a neighbour, the hero's card and his name on the map say so
function nearHere() {
  const V = S && heroOn() && nearSeen(S), B = V && V.busy, m = B && S._a.get(B.w); if (!m) return null;
  const at = SIM.nameCase(m, 'genitive'); return { text: B.site ? `На срубе у ${at}` : `В доме ${at}`, tip: `Вы у соседей ещё ${dayWord(Math.max(1, B.left))}. Потом вернётесь к своему делу` };
}
