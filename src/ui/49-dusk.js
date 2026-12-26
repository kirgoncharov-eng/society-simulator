/* ---------- «Успеть»: the fire of the hero who has died (58-dusk, docs/HERO.md) ---------- */
// A life of choices ended with a card. Now the village stands round the fire in the evening and those who knew him speak in
// turn, each over his own head: what he really did to them (S.hero.fire: every line has a record behind it). Then the card
// of the heirs, with the same words written down. Without 3D, on a phone or with less motion there is the card alone.
// Only the show: the words, their order and who has come are the engine's; the film is 49-stage-war's (beats).
const DUSKV = { seen: null, at: -1, x: null, no: '' };
const duskKey = H => `${S.seed}:${H.id}:${H.dead}`;
// may the fire be shown? '' or what stands in the way (the check asks the same)
function duskNo() {
  const H = S && S.hero, F = H && H.dead && !H.ended && H.fire; if (!F || F.of !== H.id || !F.lines.length) return 'нет костра'; if (DUSKV.seen === duskKey(H) || HERO_UI.deathSeen === H.since && !(STG.on && STG.x.k === 'dusk')) return 'уже показан';
  if (!V3.on || !V3.ready || V3.ctxLost || !V3.houseById) return 'нет объёма'; if (innerWidth <= 820 || reduce) return 'без показа'; if (WIN.on || WOO.on || NINE.on || SEA.on || document.body.classList.contains('title-screen')) return `занято: ${['WIN', 'WOO', 'NINE', 'SEA'].filter((k, i) => [WIN, WOO, NINE, SEA][i].on).join() || 'заставка'}`;
  const g = S._g.get(F.g); return !g || !g.home || g.dead ? 'нет деревни' : '';
}
// the moment to be played, or null
function duskFilm() {
  const no = duskNo(); if (no) { DUSKV.no ||= S && S.hero && S.hero.dead ? no : ''; return null; } const H = S.hero, F = H.fire, id = `dusk${duskKey(H)}`;
  if (!DUSKV.x || DUSKV.x.id !== id) DUSKV.x = { id, k: 'dusk', place: F.g, title: '', cast: F.lines.map(l => l.id).filter(q => S._a.has(q)) }; return DUSKV.x;
}
const duskRead = t => 2.4 + t.length * 0.052; // seconds a line stays: long enough to be read aloud
function duskSet(x) {
  playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay(); $('focus').hidden = true; DUSKV.at = -1; document.body.classList.add('campaign'); // the page of a hero without its panels, though the hero is no more
  const H = S.hero, F = H.fire, g = S._g.get(x.place), light = SIM.daylightHours(S.tick), f = winFire(g), p = SIM.personOf(S, H.id), s = { key: 'dusk.fire', g, h: light.sunset + 0.02, light, goals: new Map(), start: new Map(), fire: { ...f, kind: 'funeral' }, yaw: 0, low: STG_LOW, cast: x.cast, crowd: true, near: 40 };
  const put = (id, r, a, k = 0.82) => { const q = a * Math.PI / 180, [X, Y] = townClear(g, f.x + Math.cos(q) * r, f.y + Math.sin(q) * r * k); s.goals.set(id, { x: X, y: Y, look: f, load: 0 }); };
  // those who speak stand nearer, in a half-circle open to the camera; the rest of the village behind them
  x.cast.forEach((id, i, L) => put(id, 11, L.length < 2 ? 200 : 168 + 204 * i / (L.length - 1)));
  g.members.filter(id => !x.cast.includes(id) && (S._a.get(id) || {}).age >= 12).slice(0, 14).forEach((id, i, L) => put(id, 19 + (i % 2) * 3, 196 + 148 * (i + 0.5) / L.length + (L.length % 2 === x.cast.length % 2 ? 9 : 0)));
  // the beats: one speaks, then the next; the last word is of those who did not come
  let t = 3.6; s.beats = [{ t: 0, cap: F.sea ? `Моря не спросишь. Костёр зажгли и без ${sexW(p, 'него', 'неё')}` : `Вечером к костру приходит вся деревня. Говорят о ${sexW(p, 'том', 'той')}, кого больше нет`, sound: 'gather' }];
  F.lines.forEach((l, i) => { if (!S._a.has(l.id)) return; s.beats.push({ t, cap: l.text ? `${l.name}${l.tag ? `: ${l.tag}` : ''}` : `${l.name} ${sexW(l, 'хотел', 'хотела')} что-то сказать и не ${sexW(l, 'смог', 'смогла')}`, run: () => { DUSKV.at = i; duskDraw(stageRoot()); } }); t += l.text ? duskRead(l.text) : 3; });
  if (F.miss.length) { s.beats.push({ t, cap: duskMiss(F), run: () => { DUSKV.at = -1; duskDraw(stageRoot()); } }); t += 3.6; }
  s.beats.push({ t, last: 1, run: () => setTimeout(duskEnd, 0) }); return s;
}
const duskMiss = F => { const one = F.miss.length === 1, m = F.miss[0]; return `${one ? `${m.name} не ${sexW(m, 'пришёл', 'пришла')}` : `Не пришли: ${F.miss.map(q => q.name).join(' и ')}`}`; };
function duskEnd() { if (!S || !S.hero || !S.hero.dead) return; DUSKV.seen = duskKey(S.hero); document.body.classList.remove('campaign'); if (STG.on && STG.x && STG.x.k === 'dusk') stageClose(); heroDeath(); }
function duskDraw(el) {
  const F = S.hero && S.hero.fire; if (!F || !STG.set) return; const now = F.lines[DUSKV.at];
  el.hidden = false; el.className = 'wn town';
  el.innerHTML = `<div class="wn-town"><svg class="wn-lines" aria-hidden="true"></svg>${STG.set.cast.filter(id => S._a.has(id)).map(id => { const p = S._a.get(id), i = F.lines.findIndex(l => l.id === id), l = F.lines[i], on = now && now.id === id; return `<div class="wn-tok${on ? ' sg-lead dk-on' : i < DUSKV.at ? '' : ' dk-wait'}${on && l.tone === 'bad' ? ' no' : on && l.tone === 'good' ? ' yes' : ''}" data-tok="${id}">${on ? `<q class="sg-say">${esc(l.text || '…')}</q>` : ''}<span class="wn-por">${winPort(id, 's')}</span><strong>${esc(p.name)}</strong></div>`; }).join('')}</div><div class="sg-cap"><b>${esc(document.querySelector('#stage .sg-cap b')?.textContent || '')}</b><span class="dk-acts"><button type="button" data-dusk-next>Дальше</button><button type="button" data-stage-skip>К наследникам</button></span></div>`;
  STG.live = false;
}
// the words of the fire, written down on the card of the heirs
function duskFireHtml(H) {
  const F = H && H.fire; if (!F || F.of !== H.id || !F.lines.length) return ''; const L = F.lines.filter(l => l.text);
  return L.length ? `<div class="cm-sec dk-fire"><span class="cm-kicker">Что сказали у костра</span><ul>${L.map(l => `<li class="${l.tone === 'good' ? 'yes' : l.tone === 'bad' ? 'no' : ''}"><span class="wn-por">${S._a.has(l.id) ? winPort(l.id, 'd') : ''}</span><p>«${esc(l.text)}»<small>${esc(l.name)}${l.tag ? `, ${esc(l.tag)}` : ''}</small></p></li>`).join('')}</ul>${F.miss.length ? `<p class="cm-quiet">${esc(duskMiss(F))}.</p>` : ''}</div>` : '';
}
document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('[data-dusk-next]') && STG.film && STG.set && STG.set.beats) { const b = STG.set.beats[STG.film.i]; if (b) STG.film.t = Math.max(STG.film.t, b.t); } });
window.__labDusk = { no: duskNo, first: () => DUSKV.no, fire: () => S && S.hero && S.hero.fire, at: () => DUSKV.at, seen: () => DUSKV.seen, on: () => STG.on && STG.x && STG.x.k === 'dusk' };
