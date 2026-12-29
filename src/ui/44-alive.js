/* ---------- Живой мир: на карте кликается всё, люди отвечают, когда к ним подходишь ---------- */
// One picker for the 2D map and the 3D ground: a person, a house, any village building (кузня, амбар, колодец, мельница,
// святилище…), a field, a place of memory or a trace of the Former, a ruin, the village itself. Each has a card that
// reads the world (SIM views); nothing here changes it. A person clicked on the map says what matters to them right
// now (SIM.voiceOf): the words appear over their head and at the top of their card; a second click asks about the next.
let selThing = null;
const SAY = { id: null, i: 0, v: null, until: 0, el: null };
const THING_WORD = { cemetery: 'кладбище', thing: 'место схода', castle: 'деревянный замок на насыпи', hillfort: 'городище' };
const thingWord = k => BUILD_LABEL[k] || THING_WORD[k] || SIM.BUILD_KINDS?.[k]?.word || 'постройка';
const capWord = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const yrOf = t => Math.floor((t || 0) / 360);
// who works at a building: the job that belongs to it
const WORK_AT = { smithy: ['forgeIron', 'craft'], bloomery: ['forgeIron'], kiln: ['firePots'], saltern: ['boilSalt'], charcoal: ['burnCharcoal'], shrine: ['pray'], priesthouse: ['pray'], chapel: ['pray'], temple: ['pray'], well: ['water'], workshop: ['craft'], pier: ['fish'], haybarn: ['hay'], shepherdHut: ['herd'], granary: ['farm'], inn: ['trade'], tavern: ['trade'], mill: ['farm'] };

function inRect(wx, wy, b, ang, pad) {
  const fp = b.footprint || { width: 8, depth: 8 }, dx = wx - b.x, dy = wy - b.y, ca = Math.cos(-ang), sa = Math.sin(-ang);
  const lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
  return Math.abs(lx) <= fp.width * 0.5 + pad && Math.abs(ly) <= fp.depth * 0.5 + pad;
}
function inPoly(x, y, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
// the nearest thing under the pointer; tol is in world units (grows when the camera is far)
function pickWorld(x, y, tol) {
  if (!S) return null;
  let best = null, bd = Infinity;
  const take = (d, hit) => { if (d < bd) { bd = d; best = hit; } };
  for (const g of S.groups) {
    if (!g.home || Math.hypot(g.home.x - x, g.home.y - y) > 320) continue;
    for (const b of g.builds || []) {
      if (b.kind === 'palisade' || b.kind === 'bridge' || b.x == null) continue;
      if (inRect(x, y, b, b.angle || 0, 1.5 + tol * 0.15)) take(Math.hypot(b.x - x, b.y - y) * 0.6, { kind: 'build', gid: g.id, bid: b.id });
    }
    (g.fields || []).forEach((f, i) => {
      const pts = f.strip && f.strip.points;
      const on = pts && pts.length > 2 ? inPoly(x, y, pts) : Math.hypot(f.x - x, f.y - y) < 8;
      if (on) take(6 + Math.hypot(f.x - x, f.y - y) * 0.3, { kind: 'field', gid: g.id, fi: i });
    });
    const dv = Math.hypot(g.home.x - x, g.home.y - y);
    if (dv < 16 + tol) take(14 + dv, { kind: 'village', gid: g.id });
  }
  for (const p of S.places || []) { const d = Math.hypot(p.x - x, p.y - y); if (d < 10 + tol) take(d + 2, { kind: 'place', id: p.id }); }
  (S.ruins || []).forEach((r, i) => { const d = Math.hypot(r.x - x, r.y - y); if (d < 26 + tol) take(d + 8, { kind: 'ruin', i }); });
  return best;
}
// the person nearest the pointer on the ground, within tol
function pickPersonNear(x, y, tol) {
  let best = null, bd = tol;
  for (const a of S.agents) {
    const p3 = V3.on && V3.actors && V3.actors.get(a.id), d0 = p3 ? { x: p3.x, y: p3.z } : D.get(a.id);
    if (!d0) continue;
    const d = Math.hypot(d0.x - x, d0.y - y);
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}

/* ---------- the person speaks ---------- */
function speak(id) {
  if (!SIM.voiceOf) return;
  const again = SAY.id === id && performance.now() < SAY.until;
  SAY.i = again ? SAY.i + 1 : 0;
  SAY.id = id;
  SAY.v = SIM.voiceOf(S, id, SAY.i);
  SAY.until = performance.now() + 9000;
  if (!SAY.el) {
    SAY.el = document.createElement('div');
    SAY.el.className = 'say-bubble';
    SAY.el.setAttribute('aria-live', 'polite');
    plate.appendChild(SAY.el);
  }
  const a = S._a.get(id), v = SAY.v;
  SAY.el.innerHTML = v ? `<b>${esc(a ? a.name : '')}</b><span>${esc(v.text)}</span>${v.saying ? `<i>Как у нас говорят: «${esc(v.saying)}»</i>` : ''}${v.n > 1 ? `<small>${SAY.i + 1} из ${v.n} · нажмите ещё раз — расскажет другое</small>` : ''}` : '';
  SAY.el.hidden = !v;
}
function voiceCardHtml(a) {
  if (!SIM.voiceOf) return '';
  const v = SAY.id === a.id && SAY.v ? SAY.v : SIM.voiceOf(S, a.id, 0);
  if (!v) return '';
  return `<div class="say-card"><q>${esc(v.text)}</q>${v.saying ? `<p class="say-saw">Как у нас говорят: «${esc(v.saying)}»</p>` : ''}<p class="say-why">${esc(capWord(v.why))}${evLink(v.ev)}${v.n > 1 ? ` · <button type="button" class="evlink" data-say="${a.id}">Спросить о другом</button>` : ''}</p></div>`;
}
function placeSayBubble() {
  requestAnimationFrame(placeSayBubble);
  const el = SAY.el;
  if (!el || el.hidden) return;
  const a = SAY.id != null && S && S._a.get(SAY.id);
  if (!a || performance.now() > SAY.until) { el.hidden = true; return; }
  let sx, sy;
  if (V3.on && V3.cam) {
    const p3 = V3.actors && V3.actors.get(a.id), d = p3 ? { x: p3.x, y: p3.z } : D.get(a.id) || a;
    const v = new THREE.Vector3(d.x, Math.max(0, gh(d.x, d.y)) + headLift3D(7.5), d.y).project(V3.cam);
    if (v.z > 1) { el.style.visibility = 'hidden'; return; }
    sx = (v.x + 1) / 2 * plate.clientWidth; sy = (1 - v.y) / 2 * plate.clientHeight;
  } else {
    const d = D.get(a.id) || a, r = cv.getBoundingClientRect(), k = cv.width / Math.max(1, r.width);
    sx = (d.x * T.k + T.ox) / k; sy = (d.y * T.k + T.oy) / k - 10;
  }
  const w = el.offsetWidth, h = el.offsetHeight;
  el.style.visibility = '';
  el.style.left = `${Math.round(Math.max(8, Math.min(plate.clientWidth - w - 8, sx - w / 2)))}px`;
  el.style.top = `${Math.round(Math.max(8, sy - h - 12))}px`;
}
requestAnimationFrame(placeSayBubble);

/* ---------- cards of things ---------- */
// padezh: the name in a case («замужем за Лазором»), else as it is
const personBtn = (id, padezh) => { const p = id != null && S._a.get(id); return p ? `<button type="button" class="evlink" data-person="${p.id}">${esc(padezh ? SIM.nameCase(p, padezh) : p.name)}</button>` : ''; };
function eventsNear(x, y, r, gid, n = 4) {
  return S.events.filter(e => e.x != null && Math.hypot(e.x - x, e.y - y) < r && (!gid || !e.gs || e.gs.includes(gid))).slice(0, n);
}
const evList = list => list.length ? `<div class="rel"><b>Что здесь было</b><ul>${list.map(e => `<li>г.${yrOf(e.t)}: ${esc(e.text)}${evLink(e.id)}</li>`).join('')}</ul></div>` : '';
// a worker here says a word: the place is lived in
function voiceAt(people, title) {
  const p = people.find(o => SIM.voiceOf);
  if (!p) return '';
  const v = SIM.voiceOf(S, p.id, 0);
  return v ? `<div class="say-card"><q>${esc(v.text)}</q><p class="say-why">${title ? `${esc(title)} ` : ''}${personBtn(p.id)}${evLink(v.ev)}</p></div>` : '';
}
function buildCard(g, b) {
  const word = thingWord(b.kind), yrB = yrOf(b.built);
  const ageY = typeof buildingAgeYears3D === 'function' ? buildingAgeYears3D(S, b.built) : Math.max(0, yrOf(S.tick) - yrB);
  const ageStr = typeof buildingAgeWords3D === 'function' ? buildingAgeWords3D(ageY) : `стоит с г.${yrB}`;
  const bits = [b.state === 'ruin' ? 'развалины' : b.state === 'burned' ? 'сгорел' : (b.wear || 0) > 0.75 ? `обветшал, просит починки · с г.${yrB}` : `с г.${yrB} (${ageStr})`];
  const approver = typeof personNameAndVerb3D === 'function' ? personNameAndVerb3D(S, b.approvedBy) : (b.approvedBy != null && S._a.get(b.approvedBy) ? { name: S._a.get(b.approvedBy).name, verb: 'велел' } : null);
  const bTag = typeof heroOn === 'function' && heroOn() && typeof buildingOwnerTag3D === 'function' ? buildingOwnerTag3D(S, b, g.id) : null;
  if (bTag === 'hero') bits.push('★ по вашему приказу');
  else if (bTag === 'line' && approver) bits.push(`★ ${approver.verb} ваш предок ${esc(approver.name)}`);
  else if (approver) bits.push(`ставить ${approver.verb} ${esc(approver.name)}`);
  const own = b.owner?.type === 'family' && S._a.get(b.owner.id) ? `Хозяин: ${personBtn(b.owner.id)}.` : b.owner?.type === 'faith' ? 'Принадлежит вере деревни.' : 'Общее, всей деревни.';
  const lines = [];
  const cv0 = SIM.craftView ? SIM.craftView(S, g) : null, st = cv0 && cv0.stocks;
  if (b.kind === 'granary') lines.push(`В общем амбаре ${goodsTxt(g.treasury, 'food')} на ${g.members.length} едоков.`);
  if (b.kind === 'well' && g.wsrc) lines.push(`До воды ${Math.round(g.wd || 0)} шагов${g.wNeed ? `, воду носят ${g.wNeed}` : ''}${g.dirty > 0.35 ? '; вода мутная' : ''}.`);
  if (st && b.kind === 'kiln' && st.pots >= 1) lines.push(`Горшков в деревне: ${Math.round(st.pots)}.`);
  if (st && b.kind === 'saltern' && st.salt >= 1) lines.push(`Соли наварено: ${goodsTxt(st.salt, 'salt')}.`);
  if (st && b.kind === 'bloomery' && st.iron >= 1) lines.push(`Железа в крицах: ${goodsTxt(st.iron, 'iron')}.`);
  if (cv0 && b.kind === 'smithy' && cv0.tools) lines.push(`Орудий в деревне: каменных ${Math.round(cv0.tools.stone || 0)}, железных ${Math.round(cv0.tools.iron || 0)}.`);
  const meet = SIM.meetView ? SIM.meetView(S, g) : null, mill = SIM.millView ? SIM.millView(S, g) : null, holy = SIM.holyView ? SIM.holyView(S, g) : null;
  if (b.kind === 'inn' && meet?.inn?.keeper) lines.push(`Держит постоялый двор ${esc(meet.inn.keeper)}.`);
  if (b.kind === 'thing' && meet?.thing) lines.push(meet.thing.overgrown ? 'Камни схода зарастают: сход давно не собирался.' : 'Здесь собирается сход: все взрослые решают дела деревни.');
  if (b.kind === 'tavern' && mill?.tavern) lines.push(`Корчму держит ${esc(mill.tavern.keeper)}.`);
  if (b.kind === 'mill' && mill?.mill) lines.push(`Мельница ${mill.mill.owner ? `в руках ${esc(String(mill.mill.owner))}` : 'общая'}.`);
  if ((b.kind === 'shrine' || b.kind === 'temple') && holy?.shrine) lines.push(`${capWord(holy.shrine.word)}${g.faith && S.faiths?.[g.faith] ? ` · ${esc(S.faiths[g.faith].name)}` : ''}.`);
  const jobs = WORK_AT[b.kind] || [];
  const workers = g.members.map(id => S._a.get(id)).filter(a => a && jobs.includes(a.job));
  const near = workers.length ? workers : [];
  return `<h3>${esc(capWord(word))} · «${esc(g.name)}»</h3>
    <p class="role">${bits.join(' · ')}.</p>
    <p class="rel">${own}</p>
    ${lines.map(t => `<p class="rel">${t}</p>`).join('')}
    ${near.length ? `<p class="rel"><b>Здесь трудятся:</b> ${near.slice(0, 6).map(a => personBtn(a.id)).join(', ')}${near.length > 6 ? ` и ещё ${near.length - 6}` : ''}.</p>` : ''}
    ${voiceAt(near, near.length ? '' : '')}
    ${typeof heroPlaceActs === 'function' ? heroPlaceActs(g, b.kind) : ''}
    ${evList(eventsNear(b.x, b.y, 14, g.id))}
    <div class="fbtn"><button type="button" data-vcard="${g.id}">О деревне</button><button type="button" data-vh="${g.id}">Как «${esc(g.name)}» стала такой</button></div>`;
}
function fieldCard(g, f, i) {
  const o = f.owner != null && S._a.get(f.owner);
  const fert = (f.fert || 0) >= 0.75 ? 'тучная земля' : (f.fert || 0) >= 0.45 ? 'добрая земля' : 'скудная земля';
  const yr0 = yrOf(S.tick), sown = f.cropYear === yr0 && f.sown, season = SIM.seasonOf(S.tick, S.climate);
  const crop = sown ? (season === 3 ? (f.tended ? 'хлеб убирают' : 'урожай поспел') : f.tended ? 'засеяно и прополото' : 'засеяно') : season === 0 ? 'под снегом, ждёт весны' : season === 1 ? 'ещё не засеяно' : 'в этом году не засеяно';
  const share = f.share && SIM.dealView ? SIM.dealView(S, f.share) : null, pledge = f.pledge && SIM.dealView ? SIM.dealView(S, f.pledge) : null;
  const workers = (o ? [o] : []).concat(g.members.map(id => S._a.get(id)).filter(a => a && a !== o && a.job === 'farm' && (o ? a.house === o.house : true))).slice(0, 4);
  return `<h3>Поле · «${esc(g.name)}»</h3>
    <p class="role">${fert} · ${crop}.</p>
    <p class="rel">${o ? `Хозяин поля — ${personBtn(o.id)}.` : g.land === 'private' ? 'Поле без хозяина.' : 'Поле общее: урожай идёт в общий амбар.'}</p>
    ${share ? `<p class="rel">Отдано исполу по ряду: ${esc(share.what || '')}${share.askerName ? ` — пашет ${esc(share.askerName)}` : ''}.${evLink(share.ev)}</p>` : ''}
    ${pledge ? `<p class="rel"><b>В залоге:</b> ${esc(pledge.what || '')}.${evLink(pledge.ev)}</p>` : ''}
    ${voiceAt(workers, 'Говорит')}
    ${typeof heroPlaceActs === 'function' ? heroPlaceActs(g, 'field', f) : ''}
    <div class="fbtn"><button type="button" data-vcard="${g.id}">О деревне</button></div>`;
}
const STONES_SEASON_NOM = ['зима', 'весна', 'лето', 'осень'];
function stonesPlaceText(p) {
  if (!S || !p || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroStones !== 'function') return '';
  const st = SIM.heroStones(S);
  if (!st || !st.known || !st.place || st.place.id !== p.id) return '';
  if (st.count == null) return 'Камни здесь никто из ваших не считал.';
  const sIdx = st.countT != null && typeof SIM.seasonOf === 'function' ? SIM.seasonOf(st.countT, S.climate) : null;
  const sWord = sIdx != null && STONES_SEASON_NOM[sIdx] ? `${STONES_SEASON_NOM[sIdx]} ` : '';
  const yr = st.countT != null ? Math.floor(st.countT / 360) : null;
  const when = yr != null ? `, ${sWord}года ${yr}` : '';
  return `В последний раз насчитали ${st.count}${when}.`;
}
function placeCard(p) {
  const unfound = typeof unfoundPlaceHtml === 'function' ? unfoundPlaceHtml(p) : ''; if (unfound) return unfound; // КМ11.3
  const ov = p.old && SIM.oldView ? SIM.oldView(S).find(o => o.id === p.id) : null;
  const kind = ov ? ({ ring: 'каменный круг Прежних', ford: 'старый брод Прежних', mound: 'курган Прежних', spring: 'ключ, заваленный камнями Прежних' }[ov.old] || 'след Прежних') : p.guide ? 'стан проводника' : (PLACE_KIND[p.kind] || 'место памяти');
  const sv = p.seal && SIM.ownView ? SIM.ownView(S).sealed : null;
  const stonesTxt = stonesPlaceText(p);
  const myths = (S.events || []).filter(e => e.type === 'myth' && e.text && e.text.includes(p.name)).slice(0, 3);
  return `<h3>${esc(p.name)}</h3>
    <p class="role">${esc(kind)}${ov?.sacred ? ' · святое место' : ''}${ov?.defiled ? ' · осквернено' : ''} · ${p.t > 0 ? `с г.${yrOf(p.t)}` : 'стояло до людей'}.${evLink(p.ev)}</p>
    ${stonesTxt ? `<p class="rel">${esc(stonesTxt)}</p>` : ''}
    ${sv ? `<p class="rel">${esc({ sealed: 'Ключ завален: воды нет. Кто разберёт камни, тот откроет воду, если она пресная.', digging: `Камни разбирают: сделано ${Math.round(100 * sv.dug / sv.need)} %.`, bitter: 'Вода пошла, но пока горькая.', fresh: `Вода пресная, не сохнет в засуху.${sv.host ? ` Земля «${sv.host}».` : ''}`, salt: 'Вода так и осталась солёной.' }[sv.st] || '')}${evLink(sv.ev)}</p>` : ''}
    ${typeof heroPlaceActs === 'function' && sv ? heroPlaceActs(null, 'sealed', sv) : ''}
    ${ov && ov.tales.length ? `<div class="rel"><b>Что говорят деревни</b><ul>${ov.tales.map(t => `<li>«${esc(t.village)}»: ${esc(t.tale)}</li>`).join('')}</ul></div>` : ''}
    ${myths.length ? `<div class="rel"><b>Предания</b><ul>${myths.map(e => `<li>${esc(e.text)}${evLink(e.id)}</li>`).join('')}</ul></div>` : ''}`;
}
function ruinCard(r) {
  const end = S.events.find(e => (e.type === 'collapse' || e.type === 'quit' || e.type === 'abandon') && e.text && e.text.includes(r.name));
  return `<h3>Развалины «${esc(r.name)}»</h3>
    <p class="role">опустела в г.${yrOf(r.t)} · домов ${(r.houses || []).length}, полей ${(r.fields || []).length}.</p>
    ${end ? `<p class="rel">${esc(end.text)}.${end.why ? ` <small>${esc(end.why)}</small>` : ''}${evLink(end.id)}</p>` : ''}
    ${evList(eventsNear(r.x, r.y, 40, null, 3))}`;
}
function villageCard(g) {
  const r = RC.get(g.id) || (SIM.regime ? SIM.regime(S, g) : null), L = S._a.get(g.leader);
  const says = SIM.sayingsView ? SIM.sayingsView(S, g.id) : [];
  const age = SIM.ageView ? SIM.ageView(S).now : null;
  const tales = (S.places || []).filter(p => p.old && g.oldTales && g.oldTales[p.id]).map(p => ({ p, t: SIM.OLD_TALE[g.oldTales[p.id].v] })).filter(x => x.t);
  // three people of the village, three different worries
  const seen = new Set(), voices = [];
  const people = g.members.map(id => S._a.get(id)).filter(Boolean).sort((x, y) => ((x.id * 2654435761) >>> 0) % 97 - ((y.id * 2654435761) >>> 0) % 97);
  for (const a of people) {
    if (voices.length >= 3) break;
    const v = SIM.voiceOf ? SIM.voiceOf(S, a.id, 0) : null;
    if (!v || seen.has(v.topic)) continue;
    seen.add(v.topic); voices.push([a, v]);
  }
  return `<h3>«${esc(g.name)}»</h3>
    <p class="role">${r ? esc(r.type.toLowerCase()) : 'деревня'} · ${g.members.length} ${g.members.length % 10 === 1 && g.members.length % 100 !== 11 ? 'житель' : 'жителей'} · с г.${yrOf(g.founded)}${L ? ` · вождь ${personBtn(L.id)}` : ''}</p>
    ${age ? `<p class="rel">${esc(age.name)}: ${esc(age.question)}</p>` : ''}
    ${voices.length ? `<div class="rel"><b>О чём говорят на улице</b>${voices.map(([a, v]) => `<div class="say-card small"><q>${esc(v.text)}</q><p class="say-why">${personBtn(a.id)}${evLink(v.ev)}</p></div>`).join('')}</div>` : ''}
    ${says.length ? `<div class="rel"><b>Присловья деревни</b><ul>${says.map(x => `<li>«${esc(x.text)}» <small>— ${x.from ? `принесли из «${esc(x.from)}»` : `помнят ${esc(x.why)}`}</small>${evLink(x.sev || x.ev)}</li>`).join('')}</ul></div>` : ''}
    ${tales.length ? `<div class="rel"><b>Про Прежних</b><ul>${tales.map(x => `<li>${esc(x.p.name)}: ${esc(x.t)} <button type="button" class="evlink" data-place="${x.p.id}">на карте</button></li>`).join('')}</ul></div>` : ''}
    <div class="fbtn"><button type="button" data-orbit="${g.id}">Облёт деревни</button><button type="button" data-vh="${g.id}">Как «${esc(g.name)}» стала такой</button></div>`;
}
function renderThingCard() {
  const el = $('card'), t = selThing;
  if (!t) return;
  let html = '';
  if (t.kind === 'build' || t.kind === 'field' || t.kind === 'village') {
    const g = S._g.get(t.gid);
    if (g && g.home) {
      if (t.kind === 'village') html = villageCard(g) + (typeof seenHtml === 'function' ? seenHtml(g.id) : ''); // КМ11.4
      else if (t.kind === 'build') { const b = (g.builds || []).find(x => x.id === t.bid); if (b) html = buildCard(g, b) + (typeof builtLineHtml === 'function' ? builtLineHtml(g.id, b.id) : '') + (typeof raiseCardHtml === 'function' ? raiseCardHtml(g, b) : '') + (typeof businessBuildSectionHtml === 'function' ? businessBuildSectionHtml(g, b) : ''); }
      else { const f = g.fields[t.fi]; if (f) html = fieldCard(g, f, t.fi); }
    }
  } else if (t.kind === 'place') { const p = (S.places || []).find(x => x.id === t.id); if (p) html = placeCard(p); }
  else if (t.kind === 'ruin') { const r = (S.ruins || [])[t.i]; if (r) html = ruinCard(r); }
  if (!html) { selThing = null; el.innerHTML = EMPTY; return; }
  el.innerHTML = html;
}
function selectThing(hit) {
  if (typeof SHOP_CARD !== 'undefined') SHOP_CARD.close();
  sel = null; follow = false; followVillage = directed = null;
  if (typeof selHouse !== 'undefined') selHouse = null;
  selThing = hit;
  renderThingCard();
}
// one answer for a click on the map, the same in 2D and 3D: a person first, then a house, a building, a field, a place,
// a village; a road only when nothing else is under the pointer
function clickWorld(x, y, tol, person) {
  if (typeof hideWayTip === 'function') hideWayTip(true);
  if (!person) { SAY.id = null; if (SAY.el) SAY.el.hidden = true; }
  if (person) {
    if (typeof SHOP_CARD !== 'undefined') SHOP_CARD.close();
    if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.onPersonClick && DAY_SCENE.onPersonClick(person)) return true;
    if (typeof selHouse !== 'undefined') selHouse = null;
    selThing = null; sel = person.id; followVillage = directed = null;
    speak(person.id); card();
    return true;
  }
  const hitH = typeof pickHouseAt === 'function' ? pickHouseAt(x, y) : null;
  if (hitH) { if (typeof SHOP_CARD !== 'undefined') SHOP_CARD.close(); selThing = null; selectHouseCard(hitH.gid, hitH.hid); return true; }
  const hit = pickWorld(x, y, tol);
  if (hit && hit.kind === 'build' && typeof SHOP_CARD !== 'undefined' && SHOP_CARD.tryOpen(hit.gid, hit.bid)) return true;
  if (typeof SHOP_CARD !== 'undefined') SHOP_CARD.close();
  if (hit && hit.kind !== 'village') { selectThing(hit); return true; }
  return hit ? (selectThing(hit), true) : false;
}
document.addEventListener('click', ev => {
  const s = ev.target.closest && ev.target.closest('[data-say]');
  if (s) { ev.preventDefault(); speak(+s.dataset.say); card(); return; }
  const v = ev.target.closest && ev.target.closest('[data-vcard]');
  if (v) { ev.preventDefault(); ev.stopPropagation(); const vh = $('vhist'); if (vh && v.closest('#vhist')) vh.hidden = true; selectThing({ kind: 'village', gid: +v.dataset.vcard }); }
  if (ev.target.closest && ev.target.closest('#cardx')) { selThing = null; SAY.id = null; if (SAY.el) SAY.el.hidden = true; }
});
// the village plaques over the 3D map are rebuilt every frame: catch the press, not the click
$('v3lab').addEventListener('pointerdown', ev => {
  const v = ev.target.closest && ev.target.closest('[data-vcard]');
  if (v) {
    ev.preventDefault(); ev.stopPropagation();
    selectThing({ kind: 'village', gid: +v.dataset.vcard });
    return;
  }
  const bc = ev.target.closest && ev.target.closest('[data-bcard]');
  if (bc) {
    ev.preventDefault(); ev.stopPropagation();
    const parts = bc.dataset.bcard.split(':');
    const gid = +parts[0], bid = parts.slice(1).join(':');
    if (typeof SHOP_CARD !== 'undefined' && SHOP_CARD.tryOpen(gid, bid)) return;
    selectThing({ kind: 'build', gid, bid });
    return;
  }
  const fs = ev.target.closest && ev.target.closest('[data-fish-spot]');
  if (fs) {
    ev.preventDefault(); ev.stopPropagation();
    const sid = +fs.dataset.fishSpot;
    const sp = typeof SIM.riverFishingView === 'function' ? (SIM.riverFishingView(S) || []).find(x => x.id === sid) : null;
    if (sp && typeof DAY_SCENE !== 'undefined' && DAY_SCENE.onRiverSpotClick) DAY_SCENE.onRiverSpotClick(sp);
    return;
  }
  const my = ev.target.closest && ev.target.closest('[data-mystery-key]');
  if (my) {
    ev.preventDefault(); ev.stopPropagation();
    if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.onMysteryClick) DAY_SCENE.onMysteryClick(my.dataset.mysteryKey);
    return;
  }
  const pl = ev.target.closest && ev.target.closest('[data-place]');
  if (pl) {
    ev.preventDefault(); ev.stopPropagation();
    selectThing({ kind: 'place', id: +pl.dataset.place });
  }
});
