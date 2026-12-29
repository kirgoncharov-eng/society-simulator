/* ---------- Сцена на глазах: a question of the campaign is played in the village, not in a form (docs/HERO.md) ---------- */
// When the card of a question about people opens over the 3D village, the camera goes to them: the one who has come stands
// at the hero's door, his words over his head, the choices aside. After the answer the night passes and the same people show
// what came of it: who is closer to the hero now, who is further, what it cost. An ordinary outcome stops nothing: the days
// run on while it is seen (the plaque of 49-came); only a turn of life holds the clock for its card.
// Only the show. The question, the choices and every word are the engine's; the card is 49-scene's; the walk, the light, the
// camera and the portraits are lent from the winter's board (49-winter-town), one of the two at a time.
// Without 3D, on a phone, on a voyage or where the thing happens far from the village the card opens as it always did.
const STG = { on: false, ask: 0, x: null, g: 0, phase: '', key: '', set: null, was: null, end: null, sentAt: 0, from: null, live: false, run: 0, film: null };
const STG_LOW = { x: 0, y: 0.5, z: 0.86 }, STG_AFAR = /^(swan\.(whale|hoard)|stones\.(told|night|judge|last)|woods\.(track|again|guests|snares|hut|storm)|hungry\.gate|tale\.sea\.(shore|sail))$/, STG_YARD = /^(yard\.|stray|confidence)/, STG_LIFE = /^(marriage|birth|kid|death|case|coup|battle|ransom)$/, STG_WAR = /^(war|threat)$/, STG_CROWD = /^(life\.(marriage|death|case|coup)|feast\.|ties\.(wedding|store)|echo\.(honor|broken)|mut\.(meet|won)|hungry\.(open|bowl|spring)|elder\.(meet|turn|tie|won|lost)|will\.(rise|cast|crown|brawl|faith))/;
const stageCast = x => { if (x.k === 'life') return x.cast.filter(id => S._a.has(id)); if (STG_WAR.test(x.k)) return warCast(x); const sc = x.k === 'scene' && sceneForAsk(x), far = new Set(sc ? sc.cast.filter(c => c.far).map(c => c.id) : []), all = sc && STG_ROUND.test(sc.key), ids = sc && sc.key === 'dusk.eve' ? SIM.duskCircle(S) : all ? (/^mut/.test(sc.key) ? SIM.mutCircle(S) : SIM.elderCircle(S)) : sc ? sc.cast.map(c => c.id) : [x.who, x.w2, x.A, x.B]; return [...new Set([x.who, ...ids])].filter(id => id != null && !far.has(id) && id !== S.hero.id && S._a.has(id)).slice(0, all ? 6 : 5); };
const STG_NEAR = /^(near\.(grief|build|court)|mut\.(bread|share|grudge|quarrel|seat|fear|far|why|again|face)|hungry\.(old|bed|two|own|grave)|dusk\.(foe|word|blame|gone|child|thanks))$/; // «Соседи», «Успеть»: the hero has come to them — the scene is at their door, or by the frame of the new house
const STG_ROUND = /^(elder\.(meet|turn|tie|won|lost)|mut\.(meet|won))$/; // the gathering of the chiefs, or of his own village against him: all of them sit round the fire
// a talk in another village: the hero has walked there, and the host stands at his own door (58-elder)
const stageAway = (x, a) => { const sc = x && x.k === 'scene' ? sceneForAsk(x) : null; return sc && /^(elder|dusk)\./.test(sc.key) && sc.g != null && a && sc.g !== a.group && a.visit && a.visit.g === sc.g ? sc.g : null; };
// may this question be played? the hero is at home, it is about people, and it happens in his village
function stageFor() {
  { const x = duskFilm(); if (x) return x; } // the fire of the hero who has died (49-dusk)
  if (STG.phase === 'sent' || STG.phase === 'end' || STG.phase === 'soft') return STG.x;
  const box = $('focus'); if (!box || box.hidden) return null;
  const life = CHOICE.open == null && LIFE.open && STG_LIFE.test(LIFE.open.type) && !LIFE.open.secret && box.querySelector('.life-moment') ? LIFE.open : null; if (CHOICE.open == null && !life) return null;
  if (!S || !S.hero || !heroOn() || WIN.on || WOO.on || NINE.on || !V3.on || !V3.ready || V3.ctxLost || innerWidth <= 820 || !V3.houseById) return null;
  if (document.body.classList.contains('title-screen') || roofRun || !life && !box.querySelector('.sc-modal')) return null;
  if (STG.on && STG.ask === (life ? `life${life.id}` : CHOICE.open)) return STG.x;
  const x = life ? stageMoment(life) : choiceAsks().find(y => y.id === CHOICE.open), a = S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group); if (!x || !g || !g.home || g.dead || x.k === 'brink' || x.k === 'will' && x.what === 'affair') return null; if (x.war) return x; // the river, the sea and the field of battle are not at his door (58-danger)
  const sc = x.k === 'scene' ? sceneForAsk(x) : null; if (sc && (STG_AFAR.test(sc.key) || sc.key === 'mut.go' || sc.key === 'dusk.bed' || sc.bed || sc.g != null && sc.g !== g.id && !stageAway(x, a))) return null;
  return stageCast(x).length || sc && STG_YARD.test(sc.key) || x.k === 'life' && x.type === 'death' ? x : null; // his own yard: it happens even when nobody has come
}
// a moment of the hero's own family (49-life) is no question, but it is seen the same way: a wedding by the fire with the
// whole village round it, a birth at the door by night, a farewell, a dispute before the people
function stageMoment(e) {
  if (e.type === 'battle' || e.type === 'ransom') return warMoment(e); // 49-stage-war
  const me = S._a.get(S.hero.id), born = e.type === 'birth' || e.type === 'kid', here = o => o && o.id !== me.id && o.group === me.group && o.age >= 6; if (!me) return null;
  const kin = [me.spouse, me.mother, me.father].map(id => S._a.get(id)).concat(S.agents.filter(o => o.mother === me.id || o.father === me.id)), friends = Object.entries(me.bonds || {}).filter(([, b]) => ['friend', 'sworn', 'love'].includes(b[0])).map(([id]) => S._a.get(+id));
  // the mother is in bed: at the door wait the kin and the friends
  const near = born || e.type === 'death' ? kin.concat(friends).filter(here).filter(o => !(born && o.id === me.spouse && o.sex === 'f')) : [], some = near.length || !born ? near : S.agents.filter(o => here(o) && o.id !== me.spouse && o.age >= 16);
  return { id: `life${e.id}`, k: 'life', type: e.type, title: e.text || '', cast: [...new Set([...lifeIds(e).filter(id => id !== me.id && !(born && id === me.spouse)), ...some.map(o => o.id)])].filter(id => S._a.has(id)).slice(0, born ? 3 : 4) };
}
/* --- the hour, the place and who stands where --- */
function stageSet(x) {
  if (x.k === 'dusk') return duskSet(x);
  if (x.war || STG_WAR.test(x.k)) return warSet(x);
  const sc = x.k === 'scene' ? sceneForAsk(x) : null, key = sc ? sc.key : x.k === 'life' ? `life.${x.type}` : x.k === 'will' ? `will.${x.what === 'bye' && x.how === 'cast' ? 'cast' : x.what}` : x.k, me = S.hero.id, away = stageAway(x, S._a.get(me)), g = S._g.get(away || S._a.get(me).group), T = x.title.toLowerCase(), light = SIM.daylightHours(S.tick), cast = stageCast(x), calls = STG_NEAR.test(key), host = (away || calls) && cast.length ? cast[0] : me, guests = host === me ? cast : [me, ...cast.slice(1)];
  const crowd = STG_CROWD.test(key) || /пир|свадьб|чаш|сход в/.test(T);
  const h = /life\.(birth|kid)|yard\.orphan/.test(key) || /ноч|метел/.test(T) && !/ночью (на холме|пустили)/.test(T) ? 21.5 : /рассвет|утр/.test(T) || key === 'will.bye' ? light.sunrise + 0.4 : crowd || /вечер/.test(T) || /^mut\./.test(key) ? light.sunset - 0.05 : key === 'near.grief' ? light.sunset - 0.6 : key === 'near.build' ? 11.5 : [light.sunrise + 1.4, 11.5, 13.5, light.sunset - 0.9][(x.id | 0) % 4];
  const goals = new Map(), put = (id, x0, y0, look) => { const [x, y] = townClear(g, x0, y0); goals.set(id, { x, y, look }); }, rest = g.members.filter(id => id !== me && !cast.includes(id) && S._a.get(id)?.age >= 14);
  let yaw = 0, fire = null, from;
  if (crowd) {
    fire = winFire(g); const f = fire, two = key === 'life.marriage' ? (cast.length > 1 ? cast.slice(0, 2) : [cast[0], me]) : [], out = { x: f.x, y: f.y + 60 }; if (key === 'life.death') fire = { ...f, kind: 'funeral' };
    put(me, f.x + 7, f.y + 3, f); if (STG_ROUND.test(key)) cast.forEach((id, i, L) => { const r = (115 + 195 * (i + 0.5) / L.length) * Math.PI / 180; put(id, f.x + Math.cos(r) * 11, f.y + Math.sin(r) * 9, f); }); else cast.forEach((id, i) => put(id, f.x - 6 - (i % 2) * 5, f.y + 2 - i * 4.4, f)); two.forEach((id, i) => put(id, f.x + (i ? 2 : -2), f.y + 7, out)); // the young ones stand before the fire, side by side
    rest.slice(0, 10).forEach((id, i, L) => { const a = (205 + 130 * (i + 0.5) / L.length) * Math.PI / 180; put(id, f.x + Math.cos(a) * 19, f.y + Math.sin(a) * 14, f); }); from = f;
  } else {
    // at the hero's own door: he on the doorstep, they before him; the camera looks along the wall, from the side where it is clearer
    const frame = key === 'near.build' && g.site && g.site.kind === 'house' ? g.site : null, fa = frame ? stageOpenSide(g, frame) : 0, fx = Math.cos(fa), fy = Math.sin(fa);
    const d = frame ? { x: frame.x + fx * 6.5, y: frame.y + fy * 6.5 } : winDoor(host), o = frame ? { x: d.x + fx * 4, y: d.y + fy * 4 } : winDoor(host, 1); let nx = o.x - d.x, ny = o.y - d.y, n = Math.hypot(nx, ny); if (n < 0.5) { nx = 0; ny = 1; n = 1; } nx /= n; ny /= n;
    const at = (out, side) => [d.x + nx * out - ny * side, d.y + ny * out + nx * side], hero = { x: at(1.5, 0)[0], y: at(1.5, 0)[1] };
    // two who have fallen out stand apart, the hero between them; two who came together stand together
    const pair = calls ? 0 : guests.length === 2 ? (/feud|wronged|court|heart\.choose/.test(key) ? 5 : 2.6) : 0;
    const who = key === 'near.court' && cast[1] != null ? [[cast[1], ...at(1.5, 6)], [me, ...at(6.4, 3)]] : guests.map((id, i) => [id, ...(pair ? at(pair > 4 ? 5 : 7.4, i ? -pair : pair) : at(7.6 + (i >> 1) * 2.4, i ? (i % 2 ? -4.4 : 4.4) : 0))]); put(host, ...at(1.5, 0), pair || !who.length ? { x: at(7, 0)[0], y: at(7, 0)[1] } : { x: who[0][1], y: who[0][2] }); for (const [id, px, py] of who) put(id, px, py, hero);
    if (frame) rest.filter(id => S._a.get(id).job === 'build').slice(0, 4).forEach((id, i) => { const p = at(-1 - (i >> 1) * 5, i % 2 ? -8.5 : 8.5); who.push([id, ...p]); put(id, ...p, frame); }); // those who build stand round it
    const near = p => Math.min(...who.map(q => Math.hypot(q[1] - p.x, q[2] - p.y)), Math.hypot(hero.x - p.x, hero.y - p.y));
    if (h > light.sunrise && h < light.sunset) for (const id of rest) { const p = STG.from && STG.from.get(id); if (p && p.stop?.pose !== 'inside' && near(p) > 11) put(id, p.x, p.y); }
    const mid = { x: at(frame ? 2 : 4.5, 0)[0], y: at(frame ? 2 : 4.5, 0)[1] }, base = Math.atan2(nx, ny);
    yaw = (frame ? [22, -22, 38, -38, 8, 55, -55] : [62, -62, 40, -40, 85, -85]).map(q => base + q * Math.PI / 180).map((q, i) => [q, stageBlock(g, mid, q) + i * 0.3 + (Math.cos(q) < -0.2 ? 1.5 : 0)]).sort((p, q) => p[1] - q[1])[0][0];
    from = { nx, ny };
  }
  const start = new Map(); if (!crowd) for (const id of guests) { const p = goals.get(id); if (p) start.set(id, { x: p.x + from.nx * 15, y: p.y + from.ny * 15 }); } // those who come, come walking
  return { key, g, h, light, goals, start, fire, yaw, low: STG_LOW, cast, crowd };
}
// the open side of a house that is being raised: no neighbour's wall where the people stand, if possible towards the middle of the village
function stageOpenSide(g, c) {
  const home = Math.atan2(g.home.y - c.y, g.home.x - c.x); let best = home, cost = Infinity;
  for (let i = 0; i < 16; i++) {
    const a = home + i * Math.PI / 8, x = Math.cos(a), y = Math.sin(a); let w = 0.5 * (1 - Math.cos(a - home));
    for (const [r, s] of [[7.5, 0], [11, 0], [14.5, 0], [7.5, 8.5], [7.5, -8.5]]) { const px = c.x + x * r - y * s, py = c.y + y * r + x * s; if (isPointInsideBuilding3D(px, py, 1.5)) w += s ? 1 : 3; for (const h of g.houses) if (!h.ruined && Math.hypot(h.x - px, h.y - py) < 7) w += s ? 0.6 : 1.5; if (gh(px, py) < 0.2) w += 4; }
    if (w < cost - 1e-6) { cost = w; best = a; }
  }
  return best;
}
// what stands between the camera and the people: houses, and ground that rises
function stageBlock(g, c, yaw, low = STG_LOW, wide = 4) {
  let w = 0; for (const k of [0, -wide, wide]) if (townHidden(c.x + Math.cos(yaw) * k, c.y - Math.sin(yaw) * k, yaw, low)) w += 1.4; const y0 = Math.max(0, gh(c.x, c.y)), sx = Math.sin(yaw), sz = Math.cos(yaw);
  for (let r = 6; r <= 56; r += 5) { const x = c.x + sx * r * STG_LOW.z, z = c.y + sz * r * STG_LOW.z, y = y0 + 3 + r * STG_LOW.y; if (gh(x, z) > y - 2) w += 2; if (r < 24 && isPointInsideBuilding3D(x, z, 1)) w += 1; for (const h of g.houses) if (!h.ruined && Math.hypot(h.x - x, h.y - z) < 9 && gh(h.x, h.y) + 11 > y) w += 1; for (const b of g.builds || []) if (Math.hypot(b.x - x, b.y - z) < 7 && gh(b.x, b.y) + 9 > y) w += 1; }
  // and a bare slope for a backdrop is dull: a village behind them is better
  for (let r = 14; r <= 62; r += 12) if (gh(c.x - sx * r, c.y - sz * r) > y0 + r * 0.3) w += 0.8;
  return w;
}
/* --- it opens and closes --- */
function stageOpen(x) {
  if (STG.on) stageClose(true);
  const base = D; winTownCam(true); winTownReset(); STG.from = base; STG.on = true; STG.x = x; STG.ask = x.id; STG.phase = 'ask'; STG.end = null; STG.live = false; STG.run++; STG.film = null;
  const a = S._a.get(S.hero.id); STG.g = x.place || stageAway(x, a) || a.group; const s = STG.set = stageSet(x); townCut(s); document.body.classList.toggle('stage-film', !!s.beats); STG.was = stageLook(); document.body.classList.add('stage-on'); if (!s.beats) winSound(s.h > 20 ? 'owl' : s.crowd ? 'gather' : 'day'); stageDraw();
}
// the 3D village walks its people from where they stood; here it is a cut, and back again a cut
function stageActors() { if (V3.actors && STG.set) for (const id of STG.set.goals.keys()) V3.actors.delete(id); }
function stageClose(keep) {
  if (!STG.on) return;
  stageActors();
  STG.on = false; STG.phase = ''; STG.x = null; STG.ask = 0; STG.run++; STG.film = null; document.body.classList.remove('stage-on', 'stage-dark', 'stage-film', 'stage-soft'); const el = $('stage'); if (el) { el.hidden = true; el.innerHTML = ''; }
  const box = $('focus'); if (!keep && box.querySelector('.sg-end')) { box.hidden = true; box.classList.remove('cm-wide'); }
  const fly = V3.fly; winTownCam(false); if (fly) V3.fly = fly; // a click that leaves the stage for a place on the map goes there
  winTownReset(); routineWorld = null;
}
/* --- how people stand to the hero, before and after --- */
const stageRel = p => { const e = STG.x && STG.x.k === 'scene' && STG.set && /^elder\./.test(STG.set.key) ? SIM.elderWord(S, p.id) : STG.x && STG.x.k === 'scene' && STG.set && /^mut\./.test(STG.set.key) ? (mutSeated(p.id) && STG.was && STG.was.P.get(p.id)) || SIM.mutWord(S, p.id) : null; if (e) return { ...e, keep: 1 }; const r = SCENE_UI.rel ? SCENE_UI.rel(p) : null; return r ? { label: r.label, tone: r.tone } : { label: '', tone: 'neutral' }; };
const stageLook = () => cameLook(STG.set.cast); // the counting and the card of the outcome are 49-came's: they serve where there is no stage too
/* --- drawing: portraits, the words over the head --- */
// a quotation is said aloud; the name of a village stands in the same marks and is not
function stageWords(text) {
  const names = new Set([...S._g.values()].map(g => g.name)); for (const m of String(text || '').matchAll(/«([^«»]{6,120})»/g)) if (!names.has(m[1]) && /[\s?!]/.test(m[1])) return m[1]; return '';
}
function stageRoot() { let el = $('stage'); if (!el) { el = document.createElement('section'); el.id = 'stage'; el.className = 'wn town'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); } return el; }
function stageDraw() {
  if (STG.x && STG.x.k === 'dusk') return duskDraw(stageRoot());
  const el = stageRoot(), x = STG.x, me = S.hero && S._a.get(S.hero.id); if (!me) return;
  const said = mutSaying(), hits = new Map((STG.end && !said ? STG.end.moves : []).map(m => [m.id, m.d])), words = said ? said.say : stageWords(STG.end ? STG.end.text : x.title), lead = said ? said.id : STG.set.cast[0];
  const tok = (p, rel, cls) => `<div class="wn-tok ${cls} ${rel.tone === 'good' || rel.tone === 'gold' ? 'yes' : rel.tone === 'bad' ? 'no' : ''}" data-tok="${p.id}">${p.id === lead && words ? `<q class="sg-say">${esc(words)}</q>` : ''}<span class="wn-por">${winPort(p.id, 's')}</span>${hits.get(p.id) ? `<span class="wn-hit ${hits.get(p.id) > 0 ? 'yes' : 'no'}">${hits.get(p.id) > 0 ? '▲' : '▼'}</span>` : ''}<strong>${esc(cls === 'wn-me' ? 'Вы' : p.name)}</strong>${rel.label ? `<small>${esc(rel.keep ? rel.label : rel.label.toLowerCase())}</small>` : ''}</div>`;
  el.hidden = false; el.className = `wn town${STG.set.h > 20 ? ' night' : ''}`;
  el.innerHTML = `<div class="wn-town"><svg class="wn-lines" aria-hidden="true"></svg>${STG.set.cast.filter(id => S._a.has(id)).map(id => { const p = S._a.get(id); return tok(p, x && x.label ? { label: x.war && x.war.led && x.war.led.includes(id) && !(STG.film && STG.film.done) ? '' : x.label.get(id) || '', tone: x.war && x.war.led && x.war.led.includes(id) ? 'bad' : '' } : stageRel(p), id === lead ? 'sg-lead' : ''); }).join('')}${STG.set.goals.has(me.id) ? tok(me, { label: '', tone: '' }, 'wn-me') : ''}${(STG.set.tags || []).filter(q => STG.set.goals.has(q[0])).map(([id, text]) => `<div class="wn-tok sg-tag" data-tok="${id}"><strong>${esc(text)}</strong></div>`).join('')}</div>${STG.set.beats && !(STG.film && STG.film.done) ? '<div class="sg-cap"><b></b><button type="button" data-stage-skip>Пропустить</button></div>' : ''}`;
  STG.live = false;
}
function stageFree() { const b = $('focus').getBoundingClientRect(), film = document.body.classList.contains('stage-film'), wide = !film && b.width && b.left > innerWidth * 0.4, q = STG.phase === 'soft' && $('cameSoft') ? $('cameSoft').getBoundingClientRect() : null; return { l: 14, r: (wide ? b.left : q && q.width && q.left > innerWidth * 0.4 ? q.left : innerWidth) - 14, t: 14, b: innerHeight - (film ? 92 : 14) }; }
// a frame of the stage; false: nothing is played, the campaign draws its own
function stageFrame(now) {
  // never left standing: the card of the end was closed by something else, or the night did not come back
  if (STG.phase === 'end' && ($('focus').hidden || !$('focus').querySelector('.sg-end'))) stageDone();
  if (STG.phase === 'sent' && now - STG.sentAt > 20000) { stageClose(); resumeTime(); }
  // Фаза А: what came of an ordinary answer is seen on the same people while the days run on: the clock and the panels live as
  // in the village; the next question, a card or the end of the plaque takes the stage away
  if (STG.phase === 'soft') { if (!CAME.soft || !$('focus').hidden || CHOICE.open != null || !S.hero || S.hero.dead || !S._g.get(STG.g)) stageClose(true); else { const raw = Math.max(0, now - (STG.softT || now)); STG.softT = now; advanceViewClock(Math.min(1000, raw)); if (now - lastUi > 350) { ui(); lastUi = now; } if (STG.phase !== 'soft') return false; } }
  const x = stageFor(); if (!x) { if (STG.on) stageClose(); return false; }
  if (!STG.on || STG.ask !== x.id) { STG.phase = ''; stageOpen(x); }
  if (window.__winterFast && STG.live && winIdle(now)) return true;
  stageBeats(now); const el = $('stage'), s = STG.set; townShow(now, { ...s, cast: [S.hero.id, ...s.cast].filter(id => s.goals.has(id)) }, stageFree(), el && !el.hidden ? el : null, `${STG.run}.${STG.film ? STG.film.i : ''}`);
  STG.live = true; return true;
}
/* --- what came of it --- */
// the answer is on its way (49-choice): the stage waits though the question is no longer open; ok = false: it was not written down
function stageSent(id, ok = true) { if (STG.on && STG.ask === id && STG.phase !== 'end') { STG.phase = ok ? 'sent' : 'ask'; STG.sentAt = performance.now(); } }
// he has said yes: the morning is the wedding itself, by the fire with the whole village round it — one moment, not two cards
// (the chronicle's card does not tell it again: 49-life looks at STG.wed)
function stageWed(x) {
  const me = S._a.get(S.hero.id); if (x.k !== 'wed' || me.spouse !== x.who) return null;
  const e = SIM.eventById(S, me.marryEv), m = e && S.tick - e.t < 3 && stageMoment(e), g = m && S._g.get(S._a.get(S.hero.id).group); if (!m || !g || !g.home || g.dead) return null; STG.wed = `${S.seed}:${e.id}`; return m;
}
// the answer is written down (49-choice): the stage takes the night upon itself and shows the morning. false: it was not on the stage
function stageOutcome(x, label) {
  if (!STG.on || STG.ask !== x.id || STG.phase !== 'sent') return false;
  if (heldByPlayer || CHOICE.back) { stageClose(); return false; } // the player holds the time himself, or goes back to the council
  const run = STG.run, was = STG.was; document.body.classList.add('stage-dark'); CHOICE.open = null;
  if (mainRunner.busy) mainRunner.reset();
  const step = new Promise(done => mainRunner.advance(1, done));
  Promise.all([step, new Promise(done => setTimeout(done, window.__winterFast ? 20 : 650))]).then(([ok]) => {
    if (run !== STG.run) return;
    const last = ok && S.hero && SIM.heroAsks(S).last; routineWorld = null; projection = null;
    if (!last || last.title !== x.title || S.tick - last.t > 2 || !S._a.has(S.hero.id)) { stageDone(); return; }
    CHOICE.saidT = last.t; const now = stageLook(), text = choiceSaid(last), moves = cameMoves(was, now);
    const feast = stageWed(x); if (feast) { stageActors(); STG.x = feast; STG.ask = feast.id; STG.g = S._a.get(S.hero.id).group; townCut(STG.set = stageSet(feast)); STG.run++; }
    STG.end = { text, moves, label }; const box = $('focus');
    if (!last.turn) { // told in passing: the people stand there with ▲ and ▼ over them, and the time goes on
      STG.phase = 'soft'; STG.softT = 0; box.hidden = true; box.classList.remove('cm-wide'); document.body.classList.remove('stage-dark'); document.body.classList.add('stage-soft'); STG.set.cast = STG.set.cast.filter(id => S._a.has(id));
      if (STG.set.after) STG.set.after(); cameSoft(label, text, was, now, moves, last.goal); stageDraw(); dayAdvanced(true); if (!stopForChoice()) resumeTime(); heroGuideRender(true); return;
    }
    STG.phase = 'end'; CAME.hard++;
    box.innerHTML = cameHtml(label, text, was, now, moves, last.goal).replace('data-came-next', 'data-stage-next');
    box.hidden = false; box.classList.add('cm-wide'); box.scrollTop = 0; document.body.classList.remove('stage-dark'); STG.set.cast = STG.set.cast.filter(id => S._a.has(id)); if (STG.set.after) STG.set.after();
    winSound(moves.some(m => m.d < 0) && !moves.some(m => m.d > 0) ? 'no' : 'yes'); stageDraw();
    box.querySelector('.sg-next').addEventListener('animationend', stageDone, { once: true });
  });
  return true;
}
function stageDone() {
  if (!STG.on) return; stageClose(); const box = $('focus'); box.hidden = true; box.classList.remove('cm-wide'); CHOICE.open = null;
  dayAdvanced(true); if (!stopForChoice()) resumeTime(); heroGuideRender(true);
}
document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('[data-stage-next]')) stageDone(); });
document.addEventListener('pointerdown', ev => { if (STG.phase === 'soft' && ev.target.tagName === 'CANVAS') cameGone(); }, true); // a touch of the map gives the map back
window.__labStage = () => ({ on: STG.on, phase: STG.phase, ask: STG.ask, key: STG.set && STG.set.key, cast: STG.set ? STG.set.cast.filter(id => STG.set.goals.has(id)) : [], live: STG.live, film: STG.film ? { t: STG.film.t, i: STG.film.i, done: !!STG.film.done } : null, war: STG.x && STG.x.war || null, extra: STG.set && STG.set.extra ? STG.set.extra.size : 0 });
