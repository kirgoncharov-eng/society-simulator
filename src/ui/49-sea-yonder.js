/* ---------- «За морем»: the strangers' island on the screen (rules — 58-tongue, scenes — 58-scenes-yonder) ---------- */
// What is new to the page of the sea: a chart where one chooses the shore, the book of words, their words seen as theirs
// in every line, and the places of that island: the silent market with its goods on the sand, the great fire, the children.
const SEA_FAR = /^isle\.(sand|hall|mute|kids|hearth|old|rite|shy|shy2|part)$/;
const seaDays4 = n => ({ 2: 'Два дня пути', 3: 'Три дня пути', 4: 'Четыре дня пути' })[n] || `${dayWord(n)} пути`;

/* --- the words --- */
const seaWordsHtml = (W, open) => (W && W.n ? `<details class="sea-words"${open ? ' open' : ''}><summary>Вы знаете слов: ${W.n} из ${W.all}</summary><p>${W.list.map(([t, r]) => `<span><i>${esc(t)}</i> ${esc(r)}</span>`).join('')}</p></details>` : '');
// their words in a line of the card or of a talk are seen as theirs
function seaForeign(root) {
  const book = S && S.sea && SIM.farBook(S); if (!root || !book || !book.length) return; const by = new Map(book), re = new RegExp(`(?<![а-яё])(${book.map(q => q[0]).join('|')})(?![а-яё])`, 'gi'), list = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (!w.currentNode.parentNode.closest('.far-w,.sea-words')) list.push(w.currentNode);
  for (const n of list) { re.lastIndex = 0; if (!re.test(n.data)) continue; const box = document.createDocumentFragment(); let at = 0; n.data.replace(re, (m, k, i) => { box.append(n.data.slice(at, i)); const el = document.createElement('i'), ru = by.get(m.toLowerCase()); el.className = `far-w${ru ? ' known' : ''}`; el.title = ru ? `Это «${ru}»` : 'Этого слова вы ещё не знаете'; el.textContent = m; box.append(el); at = i + m.length; return m; }); box.append(n.data.slice(at)); n.replaceWith(box); }
}

/* --- the chart of the sea: where to --- */
const seaMap = I => (I && I.map ? { n: Math.round(Math.sqrt(I.map.length)), land: Uint8Array.from(I.map), at: I.at.map(([x, y, n]) => [x / 1000, y / 1000, n]) } : null);
const seaGoal = V => V.isles.find(I => I.id === SEA.to) || V.isle;
function seaChoiceHtml(V) {
  if (V.isles.length < 2) return ''; const to = seaGoal(V).id;
  const say = I => (I.need ? 'ждут обещанный хлеб' : I.promise ? `ждёт ${esc(I.promise.name)}` : I.far ? (I.met ? 'говорят не по-нашему' : 'там никто из ваших не бывал') : I.met ? SEA_REL_WORD(I.rel).replace('вам здесь', 'вам там').replace('вы здесь', 'вы там') : 'там горел огонь');
  return `<div class="sea-map"><canvas aria-hidden="true"></canvas></div><div class="sea-tos">${V.isles.slice().sort((p, q) => q.id - p.id).map(I => `<button type="button" class="sea-to${I.id === to ? ' on' : ''}" data-sea-act="to:${I.id}" aria-pressed="${I.id === to}"><b>${I.name ? `«${esc(I.name)}»` : I.far ? 'Чужой остров' : 'Остров с огнём'}</b><small>${esc(seaDays4(I.way))}, ${say(I)}</small></button>`).join('')}</div>${V.three ? `<p class="sea-three">${esc(threeWord(V.three))}.</p>` : ''}`;
}
function seaInk(x, o, cx, cy, R) { // an island as a hand draws it
  const m = document.createElement('canvas'), n = o.n; m.width = m.height = n; const q = m.getContext('2d'), im = q.createImageData(n, n); for (let i = 0; i < n * n; i++) { const t = o.land[i]; im.data.set(t ? [...(t > 1 ? [150, 128, 88] : [196, 178, 128]), 255] : [0, 0, 0, 0], i * 4); } q.putImageData(im, 0, 0);
  x.save(); x.imageSmoothingEnabled = true; const b = R / 190; x.filter = `blur(${Math.max(0.6, 2 * b)}px) brightness(.36)`; for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) x.drawImage(m, cx - R / 2 + dx * b, cy - R / 2 + dy * b, R, R); x.filter = `blur(${Math.max(0.6, 2 * b)}px)`; x.drawImage(m, cx - R / 2, cy - R / 2, R, R); x.restore();
  for (const [a, c, k] of o.at) { const px = cx - R / 2 + a * R, py = cy - R / 2 + c * R, s = (5 + Math.min(8, k / 5)) * Math.max(0.55, b); x.fillStyle = '#6a3a22'; x.beginPath(); x.moveTo(px - s, py); x.lineTo(px, py - s * 1.3); x.lineTo(px + s, py); x.fill(); x.fillRect(px - s * 0.7, py, s * 1.4, s * 0.8); }
}
function seaMapPaint(cv, V) {
  const box = cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = cv.width = Math.max(200, box.width * k | 0), h = cv.height = Math.max(100, box.height * k | 0), x = cv.getContext('2d'), key = `${S.seed}|${S.tick}|${w}`; x.fillStyle = '#e6d7b2'; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(84,104,104,.28)'; x.lineWidth = k; for (let i = 0; i < 44; i++) { const a = (i * 197) % w, b = (i * 61) % h, s = 5 * k; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + s, b - s * 0.8, a + 2 * s, b); x.quadraticCurveTo(a + 3 * s, b - s * 0.8, a + 4 * s, b); x.stroke(); }
  const R = h * 0.86, at = { 0: [w * 0.57, h * 0.52, R], 1: [w * 0.88, h * 0.44, R * 0.8], 2: [w * 0.14, h * 0.5, R * 0.84] }; if (SEA.mapKey !== key) { SEA.mapKey = key; SEA.mapHome = seaOutline(S); }
  const goal = seaGoal(V).id, line = (id, on) => { const [ax, ay] = at[0], [bx, by] = at[id], s = Math.sign(bx - ax), x0 = ax + s * R * 0.4, x1 = bx - s * R * 0.36; x.setLineDash(on ? [6 * k, 5 * k] : [2 * k, 6 * k]); x.lineWidth = (on ? 2.2 : 1.2) * k; x.strokeStyle = on ? '#8c3a26' : 'rgba(110,80,50,.5)'; x.beginPath(); for (let i = 0; i <= 24; i++) { const t = i / 24, px = x0 + (x1 - x0) * t, py = ay + (by - ay) * t - Math.sin(t * Math.PI) * h * 0.12; if (i) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke(); x.setLineDash([]); if (on) { const px = (x0 + x1) / 2, py = (ay + by) / 2 - h * 0.12, s2 = 7 * k; x.fillStyle = '#4a2c1a'; x.beginPath(); x.moveTo(px - s2, py); x.quadraticCurveTo(px, py + s2 * 0.8, px + s2, py); x.fill(); x.fillStyle = '#f7eed6'; x.strokeStyle = '#4a2c1a'; x.lineWidth = k; x.beginPath(); x.moveTo(px, py - s2 * 1.6); x.quadraticCurveTo(px + s * s2, py - s2 * 0.8, px, py - 1); x.closePath(); x.fill(); x.stroke(); } };
  if (V.three && at[1] && at[2]) { // the way of the two foreign shores to each other goes past ours
    const T = V.three, bad = T.st !== 'fair' && T.rel < -0.15, [ax, ay] = at[2], [bx, by] = at[1], y0 = ay + R * 0.34, y1 = by + R * 0.34, my = h * 0.985; x.lineWidth = (T.st === 'fair' ? 2.6 : 1.8) * k; x.strokeStyle = bad ? '#a8351f' : T.st === 'fair' ? '#5b7a34' : 'rgba(110,80,50,.6)'; x.setLineDash(T.st === 'fair' ? [] : T.st === 'mid' ? [2 * k, 5 * k] : [7 * k, 5 * k]); x.beginPath(); x.moveTo(ax + R * 0.1, y0); x.bezierCurveTo(w * 0.3, my + h * 0.06, w * 0.7, my + h * 0.06, bx - R * 0.1, y1); x.stroke(); x.setLineDash([]);
    const px = w * 0.36, py = my - h * 0.045, s = 6 * k; x.lineWidth = 2 * k; if (bad) { x.strokeStyle = '#7a2414'; x.beginPath(); x.moveTo(px - s, py - s); x.lineTo(px + s, py + s); x.moveTo(px + s, py - s); x.lineTo(px - s, py + s); x.stroke(); } else if (T.st === 'fair') { x.fillStyle = '#5b7a34'; x.beginPath(); x.arc(px, py, s * 0.8, 0, 7); x.fill(); } }
  for (const I of V.isles) if (at[I.id]) line(I.id, I.id === goal); seaInk(x, SEA.mapHome, ...at[0]);
  for (const I of V.isles) { const p = at[I.id], o = seaMap(I); if (!p) continue; if (o) seaInk(x, o, ...p); else { const g = x.createRadialGradient(p[0], p[1], 2, p[0], p[1], R * 0.42); g.addColorStop(0, 'rgba(140,116,74,.55)'); g.addColorStop(0.6, 'rgba(140,116,74,.3)'); g.addColorStop(1, 'rgba(140,116,74,0)'); x.fillStyle = g; x.fillRect(p[0] - R / 2, p[1] - R / 2, R, R); x.font = `600 ${R * 0.34 | 0}px Georgia, serif`; x.fillStyle = 'rgba(74,48,28,.75)'; x.textAlign = 'center'; x.fillText('?', p[0], p[1] + R * 0.12); } }
}
// what is said of the shore he looks at
function seaAboutFar(I) {
  const C = I.cast, W = I.words, nm = C && SIM.nameCase({ name: C.name, sex: C.sex }, 'genitive'), ac = C && SIM.nameCase({ name: C.name, sex: C.sex }, 'accusative'), he = C && C.sex === 'f' ? 'она' : 'он', him = C && C.sex === 'f' ? 'её' : 'его', aboard = I.host && SEA.pick && SEA.pick.has(I.host.id);
  const where = I.met ? `Там «${esc(I.name)}», ${esc(SEA_REL_WORD(I.rel).replace('здесь ', '').replace('вы свои', 'вы там свои'))}.${I.pact === 'guest' ? ' Вы разломили с ними один хлеб.' : I.pact === 'trade' ? ' У вас уговор о торге.' : ''}` : C && C.st === 'here' ? `Там родной дом ${esc(nm)}. Говорят там не по-нашему.` : 'Кто там живёт, неизвестно. Говорят точно не по-нашему.';
  return `${where}${C && C.st === 'back' ? ` Там снова живёт ${esc(C.name)}.` : ''}${I.vow && I.host ? ` Вы обещали отвезти ${esc(ac)} домой.` : ''}${I.host ? (aboard ? ` ${esc(C.name)} плывёт с вами и будет переводить.` : ` ${esc(C.name)} знает и дорогу, и язык: возьмите ${him} с собой.`) : ''}`.replace('  ', ' ') + (W && he ? '' : '');
}

/* --- things on the sand --- */
const SEA_PROP = { made: new Map() };
function seaPropMake(k) {
  const m = seabMelt(THREE), sack = (x, z, s, c = 0xcdb78a) => { m.ball(x, 0.62 * s, z, 0.78 * s, 0.66 * s, 0.62 * s, c); m.ball(x, 1.22 * s, z, 0.26 * s, 0.22 * s, 0.24 * s, 0xb79b67); };
  if (k === 'plank') { m.box(0, 0.16, 0, 5.4, 0.22, 0.95, 0x8a6a48, 0.05, 0, 0.03); m.box(1.9, 0.3, 0, 0.14, 0.1, 0.95, 0x5c4028); m.box(-0.7, 0.3, 0, 0.14, 0.1, 0.95, 0x5c4028); }
  else if (k === 'awning1' || k === 'awning2') { // a striped cloth on four poles over the goods, one for each shore
    const c = k === 'awning1' ? 0xa8452f : 0x3e6c78; for (const [x, z] of [[-2.7, -1.9], [2.7, -1.9], [-2.7, 1.9], [2.7, 1.9]]) m.bar([x, 0, z], [x, x < 0 ? 4.5 : 3.7, z], 0.13, 0x7a5834); for (let i = 0; i < 7; i++) { const z = -2.1 + i * 0.7, q = i % 2 ? 0xe8dcc2 : c; m.bar([-3, 4.62, z], [3, 3.72, z], 0.36, q); m.box(3.05, 3.42, z, 0.07, 0.56, 0.62, q); }
  }
  else if (k === 'flags') { // poles along the shore and pennants between them
    const C = [0xa8452f, 0xe8dcc2, 0x3e6c78, 0xd0a040, 0x7d8f5a]; for (let p = 0; p < 4; p++) { const x = -13.5 + p * 9; m.bar([x, 0, 0], [x, 6.6, 0], 0.16, 0x7a5834); m.box(x, 6.75, 0, 0.42, 0.42, 0.42, 0xd0a040, 0, 0.8); if (p < 3) for (let i = 1; i < 9; i++) { const t = i / 9, y = 6.2 - Math.sin(t * Math.PI) * 1.5; m.box(x + t * 9, y - 0.42, 0, 0.62, 0.8, 0.06, C[(p * 2 + i) % 5], 0, 0); } if (p < 3) for (let i = 0; i < 9; i++) { const f = t => [x + t * 9, 6.2 - Math.sin(t * Math.PI) * 1.5, 0]; m.bar(f(i / 9), f((i + 1) / 9), 0.05, 0x5c4630); } }
  }
  else if (k === 'sacks') { sack(0, 0, 1); sack(1.35, 0.3, 0.9); sack(0.55, 1.15, 0.85); }
  else { m.box(0, 0.07, 0, 4.6, 0.12, 3.2, 0xb9a47c); // a spread cloth, and on it what they have
    if (k === 'cloth') [[-1.2, 0xa3512f], [-0.2, 0x5d7488], [0.8, 0xd2b271]].forEach(([x, c], i) => { m.bar([x, 0.48, -1], [x, 0.48, 1], 0.36, c); if (i === 1) m.bar([0.3, 1.05, -0.9], [0.3, 1.05, 0.9], 0.34, 0x7d8f5a); });
    else if (k === 'iron') for (let i = 0; i < 7; i++) m.box(-1.2 + (i % 4) * 0.8, 0.28 + (i > 3 ? 0.32 : 0), (i % 2) * 0.7 - 0.4, 0.66, 0.28, 0.42, 0x4c4f55, 0, i * 0.3);
    else if (k === 'salt') { sack(-0.9, -0.3, 0.8, 0xe9e4d8); sack(0.5, 0.2, 0.85, 0xe9e4d8); sack(1.5, -0.5, 0.7, 0xe9e4d8); }
    else [[-1.3, 0.2], [-0.4, -0.1], [0.5, 0.15], [1.35, -0.15]].forEach(([x, r], i) => { m.bar([x - 0.1, 0.24, -1.05], [x + r, 0.24, 1], 0.09, 0x8a6236); m.box(x + r, 0.28, 0.86, i % 2 ? 0.3 : 0.66, 0.16, i % 2 ? 0.8 : 0.36, 0x6c7178, 0, r); }); }
  const o = m.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })); o.castShadow = o.receiveShadow = true; o.visible = false; V3.scene.add(o); return o;
}
// s.props: [{ k, x, y, a }] — what lies in this scene; everything else is put away
function seaProps(s) { if (!V3.scene) return; const on = new Map((s && s.props || []).map(q => [q.k, q])); for (const [k, m] of SEA_PROP.made) if (!on.has(k)) m.visible = false; for (const [k, q] of on) { let m = SEA_PROP.made.get(k); if (!m) SEA_PROP.made.set(k, m = seaPropMake(k)); m.visible = true; m.position.set(q.x, groundTop(q.x, q.y) + 0.05, q.y); m.rotation.y = q.a || 0; } }
const groundTop = (x, y) => Math.max(gh(x, y), WATER_Y + 0.1);

/* --- the places --- */
function seaFarSet(key, x, s) {
  const k = key.slice(5), P = S.sea.at, B = seaBrink(P), me = S.hero.id, cast = seaCastOf(x), lead = cast[0], mates = S.guests.map(m => m.id).filter(id => id !== me && !cast.includes(id)), rest = seaFolk(s, [...cast, ...S.sea.folk]);
  s.cast = cast.slice(0, 2); s.lead = lead; s.low = { x: 0, y: 0.36, z: 0.93 };
  const view = (at, list) => { s.yaw = list.map((q, i) => [seaUp(B.u) + q, stageBlock(S._g.get(s.g), at, seaUp(B.u) + q, s.low) + i * 0.2]).sort((p, q) => p[1] - q[1])[0][0]; };
  if (k === 'mute') { // the goods lie by the water; whoever owns them looks from the dunes
    const sc = S.scenes.open.find(o => o.ask === x.id), kind = sc.c.kind, goods = B.at(-9, 0), mine = B.at(-9, 4.6); s.props = [{ k: kind, ...goods, a: -Math.atan2(B.u.y, B.u.x) }]; s.goals.set(me, { ...B.at(-5.4, 1.6), look: goods }); s.goals.set(lead, { ...B.at(-21, -7), look: goods, pose: 'sit' }); mates.slice(0, 3).forEach((id, i) => s.goals.set(id, { ...B.at(-3.4, 5 + i * 2.6), look: goods }));
    s.pts = [B.at(-20, -8), B.at(-2, 6)]; s.near = 34; view(B.at(-10, 0), [0.75, -0.75, 1.1, -1.1]);
    s.after = opt => { const got = Object.values(S.sea.goods).some(n => n > 0) && S.sea.goods[kind] > 0; if (opt === 'd') { s.props = []; s.goals.set(me, { ...B.at(-2.2, 0), look: B.at(20, 0) }); } else if (opt !== 'e') { s.props = got ? [{ k: 'sacks', ...B.at(-13, -2) }, { k: kind, ...B.at(-4.4, 2.2) }] : [{ k: kind, ...goods }, { k: 'sacks', ...mine }]; s.goals.set(lead, { ...B.at(got ? -14.6 : -12.4, got ? -3.4 : 1), look: got ? B.at(-4, 0) : mine, pose: got ? 'cheer' : '' }); s.goals.set(me, { ...B.at(-2.6, 3), look: goods }); } }; return s;
  }
  if (k === 'kids') { s.mum = 1; // the words are the children's, and they have no names here
    const g = S._g.get(s.g), hero = B.at(-6.4, 0.6), L = SIM.farKids(S, g).slice(0, 8); s.goals.set(me, { ...hero, look: B.at(-11, 0) }); s.goals.set(lead, { ...B.at(-15.5, -5.5), look: hero }); rest.slice(0, 3).forEach((id, i) => s.goals.set(id, { ...B.at(-18 - i, 5 + i * 3), look: hero }));
    s.kids = L.map((k, i) => { const a = (i + 0.5) / L.length * Math.PI, r = L.length > 1 ? 4.4 : 3.2, q = B.at(-6.4 - Math.sin(a) * r, 0.6 + Math.cos(a) * r * 1.15); return { key: `far-kid-${i}`, plan: {}, kid: { born: k.t, mother: k.mo, father: k.fa, sex: k.sex, age: (S.tick - k.t) / 360 }, ...q, doing: 'play', pose: 'play', overview: false, g }; }); mates.slice(0, 2).forEach((id, i) => s.goals.set(id, { ...B.at(-1.6, 4 + i * 2.6), look: hero }));
    s.pts = [B.at(-12, -5), B.at(-12, 5), B.at(-1, 0)]; s.near = 27; view(B.at(-8, 0), [0.75, -0.75, 1.1, -1.1]); return s;
  }
  if (k === 'rite') { // around the great fire, after dark
    const g = S._g.get(s.g), W = SEA.at || { x: g.home.x + 9, y: g.home.y - 6 }, c = townSpot(g, W.x, W.y, 3, 24, 9); s.h = s.light.sunset + 0.7; s.fire = { x: c.x, y: c.y }; const yaw = [0, 0.7, -0.7, 1.5, -1.5, 2.3, -2.3, 3.1].map((q, i) => { const y = seaUp(seaDirOf(P)) + q; return [y, stageBlock(g, c, y) + i * 0.12]; }).sort((p, q) => p[1] - q[1])[0][0]; s.yaw = yaw; const sn = Math.sin(yaw), cs = Math.cos(yaw), at = (px, pz) => ({ x: c.x + px * cs + pz * sn, y: c.y - px * sn + pz * cs }), f = { x: c.x, y: c.y };
    s.goals.set(me, { ...at(3.4, 4.2), look: f }); s.goals.set(lead, { ...at(-3.4, 4), look: at(3.4, 4.2) }); if (cast[1]) s.goals.set(cast[1], { ...at(6, 3), look: f }); mates.slice(0, 2).forEach((id, i) => s.goals.set(id, { ...at(7.4 + i * 1.6, 1.4 - i * 1.8), look: f })); rest.slice(0, 15).forEach((id, i, L) => { const a = (150 + 240 * (i + 0.5) / L.length) * Math.PI / 180, r = 8.4 + (i % 2) * 2.4; s.goals.set(id, { ...at(Math.cos(a) * r, Math.sin(a) * r * 0.85), look: f }); });
    s.pts = [at(-9, -2), at(9, -2)]; s.near = 38; s.low = STG_LOW; s.after = opt => { for (const [id, q] of s.goals) if (id !== me && opt === 'c') q.pose = 'sit'; else if (opt === 'd' || opt === 'a') q.pose = id % 3 === 0 ? 'cheer' : ''; if (opt === 'c') s.goals.get(me).pose = 'sit'; }; return s;
  }
  return null;
}
/* --- at home: a man by the water --- */
function seaDriftSet(s, x, V, B) {
  const me = S.hero.id, cast = s.cast, lead = s.lead, hero = B.at(-6.6, 1), him = B.at(-2.4, 0); s.h = Math.max(6.2, s.light.sunrise + 0.7); SEA.mist = sailMist(70, 560, 0.24); s.props = [{ k: 'plank', ...B.at(-1.1, -3.2), a: 0.7 - Math.atan2(B.u.y, B.u.x) }];
  s.goals.set(lead, { ...him, look: hero, pose: 'sit' }); s.goals.set(me, { ...hero, look: him }); s.start.set(me, B.at(-20, 4)); cast.filter(id => id > 0).slice(0, 1).forEach(id => { s.goals.set(id, { ...B.at(-8.6, -3.4), look: him }); s.start.set(id, B.at(-26, -6)); }); seaFolk(s, [me, ...cast]).slice(0, 7).forEach((id, i, L) => { const a = (i + 0.5) / L.length * 2 - 1; s.goals.set(id, { ...B.at(-11.4 - (i % 2) * 2.2, a * 9.5), look: him }); s.start.set(id, B.at(-26 - i * 2, a * 14)); });
  s.pts = [B.at(2, -4), B.at(2, 4), B.at(-12, 0)]; s.near = 30; s.after = () => { const now = S._a.has(lead) ? lead : (S.sea.isles.find(I => I.far && I.cast) || { cast: {} }).cast.here; if (now && S._a.has(now) && S._a.get(now).group === s.g) { s.goals.delete(lead); s.goals.set(now, { ...B.at(-5.4, -1), look: hero }); s.cast = [now, ...s.cast.filter(id => id !== lead && id > 0)]; s.lead = now; WTN.fig.set(now, { x: him.x, y: him.y }); } else { s.goals.delete(lead); s.cast = s.cast.filter(id => id !== lead); } WTN.fit = ''; }; return s;
}
