/* ---------- «Строю сам»: the hero chooses what to raise and where (движок — src/engine/58-raise.js) ---------- */
// The button «Строить» stands beside the hero's card. It opens a sheet: what may be raised, what goes on now, what
// already stands and what may be done there. A kind chosen, its ghost stands on the ground under the pointer: whole
// and warm where it may stand, red where not, with the reason in words. A press puts it down, another press moves it;
// «Поставить здесь» is the order (kind «raise»), carried out at dawn like the rest. What is being raised and the
// ghost are meshes of their own (18-raise-forms), rebuilt only when the work has moved.
const RAISE_UI = { open: false, tab: 'own', common: false, k: null, at: null, fixed: false, ok: null, key: '', wait: null, say: null, sheet: null, btn: null, tag: null, ghost: null, plot: null, site: null, seats: new Map(), down: null, moved: 0, view: null, viewK: '' };
const RAISE_ICON = {
  swing: '<path d="M5 21L9 4M13 21L9 4M35 21L31 4M27 21L31 4M7 4.6h26M16 4.8v10M24 4.8v10M14.5 15h11"/>',
  well: '<path d="M10 12h20v9H10zM10 16.5h20M16.5 12v9M23.5 12v9M12 12V6M28 12V6M8 6.5L20 1.5l12 5M12 8.6h16M20 8.6v3"/>',
  bath: '<path d="M9 21V11.5h22V21M6 12.5L20 4l14 8.5M17 21v-6h6v6M27 7.6V4M27 2.4c1.6-1 1.4-2 .2-2.4M9 15h8M23 15h8M9 18h8M23 18h8"/>',
  larder: '<path d="M10 17V9h20v8zM7 10L20 2l13 8M12 17v4M20 17v4M28 17v4M17.5 17v-5h5v5M10 13h7M23 13h7"/>'
};
const raiseSvg = k => { const t = raiseThumb(k); return t ? `<img src="${t}" alt="">` : `<svg viewBox="0 0 40 22" aria-hidden="true">${RAISE_ICON[k] || ''}</svg>`; };
// its picture is the very form that will stand on the ground, drawn once into a small canvas
const RAISE_PIC = {};
const raiseWears = k => { if (!RAISE_WEARS.has(k)) return undefined; const a = S && S.hero && S._a.get(S.hero.id); return raiseLook(a && S._g.get(a.group)); };
function raiseThumb(kind) {
  const look = raiseWears(kind), k = look ? `${kind} ${look.color} ${look.pattern} ${look.day}` : kind; if (RAISE_PIC[k] !== undefined) return RAISE_PIC[k]; if (!V3.on || !V3.ready || !V3.ren || !V3.kit) return '';
  RAISE_PIC[k] = '';
  try {
    const W = 232, H = 184, T = THREE, geo = raiseGeo3D(kind, null, look), mat = new T.MeshStandardMaterial({ map: yardSheet3D(T), vertexColors: true, roughness: 1, side: T.DoubleSide }), sc = new T.Scene(), m = new T.Mesh(geo, mat), sun = new T.DirectionalLight(0xfff1d6, 2.6);
    sun.position.set(-5, 9, 8); sc.add(m, sun, new T.HemisphereLight(0xf4f0e2, 0x8a7a5e, 1.7)); geo.computeBoundingSphere(); const s = geo.boundingSphere, r = s.radius * 0.86, cam = new T.OrthographicCamera(-r * W / H, r * W / H, r, -r, 0.1, 100);
    cam.position.set(s.center.x + 14, s.center.y + 11, s.center.z + 21); cam.lookAt(s.center); const rt = new T.WebGLRenderTarget(W, H, { samples: 4 }), was = V3.ren.getRenderTarget(), col = V3.ren.getClearColor(new T.Color()), al = V3.ren.getClearAlpha(), sh = V3.ren.shadowMap.autoUpdate;
    V3.ren.shadowMap.autoUpdate = false; V3.ren.setRenderTarget(rt); V3.ren.setClearColor(0, 0); V3.ren.clear(); V3.ren.render(sc, cam); const px = new Uint8Array(W * H * 4); V3.ren.readRenderTargetPixels(rt, 0, 0, W, H, px); V3.ren.setRenderTarget(was); V3.ren.setClearColor(col, al); V3.ren.shadowMap.autoUpdate = sh;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), lin = v => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = ((H - 1 - y) * W + x) * 4, b = (y * W + x) * 4, q = px[a + 3] / 255 || 1; for (let c = 0; c < 3; c++) im.data[b + c] = lin(Math.min(1, px[a + c] / 255 / q)); im.data[b + 3] = px[a + 3]; }
    g.putImageData(im, 0, 0); RAISE_PIC[k] = cv.toDataURL(); rt.dispose(); geo.dispose(); mat.dispose();
  } catch (e) { RAISE_PIC[k] = ''; }
  return RAISE_PIC[k];
}
const raiseSeen = () => { // read once a day and after every order
  if (!S || !heroOn() || typeof SIM.heroRaise !== 'function') return null;
  const R = S.hero.raise, k = `${S.seed}:${S.tick}:${S.hero.id}:${R ? R.n + (R.site ? 's' : '') : ''}:${(S.dayIntents || []).length}`;
  if (RAISE_UI.viewK !== k) { RAISE_UI.viewK = k; RAISE_UI.view = SIM.heroRaise(S); }
  return RAISE_UI.view;
};
const raiseDraft = () => (S && S.dayIntents || []).find(d => d.status === 'draft' && d.kind === 'raise');
const raiseCamp = () => S && heroOn() && document.body.classList.contains('campaign') && !document.body.classList.contains('full-ui') && !document.body.classList.contains('title-screen');

/* --- the sheet --- */
function raiseOpen(on) {
  const V = on && raiseSeen(); if (V && V.common && !V.site && !RAISE_UI.seenTab) { RAISE_UI.tab = 'common'; RAISE_UI.seenTab = 1; }
  RAISE_UI.open = on; if (!on && RAISE_UI.k) raiseLeave(); RAISE_UI.key = '';
  if (on) document.body.classList.add('drawer-closed');
  raiseDraw();
}
function raiseActsHtml(m) { // three choices that wait for the same thing are one line
  const same = m.acts.length > 1 && m.acts.every(x => x.no && x.no === m.acts[0].no); return (same ? m.acts.slice(0, 1).map(x => ({ ...x, label: x.label.replace(/\. .*/, '') })) : m.acts).map(x => `<button type="button" class="ra-act" data-raise-use="${esc(m.bid)}|${x.act}|${x.to || ''}|${m.common || ''}"${x.no ? ' disabled' : ''}><b>${esc(x.label)}</b><small>${esc(x.no || x.sub || '')}</small></button>`).join('');
}
function raiseCommonHtml(V) {
  const c = V.common, d = raiseDraft(), O = c.order;
  const now = O ? `<section class="ra-now"><div class="ra-ico">${raiseSvg(O.k)}</div><div><b>${esc(O.word)}</b>${O.begun ? `<span class="ra-bar"><i style="width:${Math.max(3, O.pct)}%"></i></span>` : ''}<small>${esc(O.why)}</small></div></section><div class="ra-row">${O.x != null ? `<button type="button" class="ra-link" data-raise-look="${O.x},${O.y}">Показать на карте</button>` : ''}${O.begun || d ? '' : '<button type="button" class="ra-link" data-raise="drop">Передумать</button>'}</div>` : d ? '<p class="ra-note">Ждёт рассвета…</p>' : '';
  const row = x => `<button type="button" class="ra-kind${x.ask ? ' is-asked' : ''}" data-raise-kind="${x.k}" data-common${x.no || d ? ' disabled' : ''}><span class="ra-ico">${raiseSvg(x.k)}</span><span><b>${esc(x.word)}</b>${x.ask ? `<i class="ra-ask">Просят: ${esc(x.ask)}</i>` : ''}<small>${esc(x.no ? x.no[0].toUpperCase() + x.no.slice(1) : x.give)}</small>${x.no ? '' : `<em>${esc(x.cost)}</em>${x.votes ? `<em class="${x.pass ? '' : 'is-against'}">${esc(x.votes)}</em>` : ''}`}</span></button>`;
  // first what the village asks for, then by what it is for; what may not be built goes to the end of its part
  const asked = c.kinds.filter(x => x.ask && !x.no), rest = c.kinds.filter(x => !asked.includes(x)), sects = [...new Set(rest.map(x => x.sect))];
  const list = `${c.mood ? `<p class="ra-note is-against">${esc(c.mood)}</p>` : ''}${asked.length ? `<h4>Чего ждёт деревня</h4><div class="ra-list">${asked.map(row).join('')}</div>` : ''}`, more = `${sects.map(t => `<h4>${esc(t)}</h4><div class="ra-list">${rest.filter(x => x.sect === t).sort((p, q) => !!p.no - !!q.no).map(row).join('')}</div>`).join('')}`;
  const stands = c.stands.length ? `<h4>Уже стоит</h4>${c.stands.map(raiseMineHtml).join('')}` : '';
  return now + list + stands + more;
}
const raiseMineHtml = m => `<section class="ra-mine"><button type="button" class="ra-ico" data-raise-look="${m.x},${m.y}" title="Показать на карте">${raiseSvg(m.k)}</button><div><b>${esc(m.word)}</b><small>${esc(m.line)}</small></div></section><div class="ra-acts">${raiseActsHtml(m)}</div>`;
function raiseSheetHtml(V) {
  const st = V.site, d = raiseDraft(), chief = !!V.common, tab = chief && RAISE_UI.tab === 'common' ? 'common' : 'own';
  const head = t => `<header class="ra-head"><strong>${t}</strong><button type="button" class="ra-x" data-raise="close" aria-label="Закрыть">×</button></header>${chief ? `<div class="ra-tabs" role="tablist">${[['common', 'Для деревни'], ['own', 'Для себя']].map(([k, w]) => `<button type="button" role="tab" data-raise-tab="${k}" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}">${w}</button>`).join('')}</div>` : ''}`;
  if (tab === 'common') return `${head('Строить')}<div class="ra-body">${raiseCommonHtml(V)}</div>`;
  const now = st ? `<section class="ra-now"><div class="ra-ico">${raiseSvg(st.k)}</div><div><b>${esc(st.word)}</b><span class="ra-bar"><i style="width:${Math.max(3, st.pct)}%"></i></span><small>${esc(st.why)}${st.hand ? ` · с вами ${esc(st.hand)}` : ''}</small></div></section>
    <div class="ra-acts">${d ? '<p class="ra-note">Ждёт рассвета…</p>' : `${st.call ? `<button type="button" class="ra-act" data-raise="call"><b>Созвать толоку: придут ${st.call.n}</b><small>${esc(measW(st.call.food))} зерна на угощение${st.call.stay.length ? `. Не придут: ${esc(st.call.stay.slice(0, 4).join(', '))}${st.call.stay.length > 4 ? ` и ещё ${st.call.stay.length - 4}` : ''}` : ''}</small></button>` : st.noCall && !/уже звали/.test(st.noCall) ? `<button type="button" class="ra-act" disabled><b>Созвать толоку</b><small>${esc(st.noCall)}</small></button>` : ''}
      ${st.hire ? `<button type="button" class="ra-act" data-raise="hire"><b>Нанять: ${esc(st.hire.name)}</b><small>${esc(measW(st.hire.cost))} зерна, и до конца стройки у вас лишняя пара рук</small></button>` : ''}
      <div class="ra-row"><button type="button" class="ra-link" data-raise="look">Показать на карте</button><button type="button" class="ra-link" data-raise="stop">Бросить стройку</button></div>`}</div>` : '';
  const mine = V.mine.length ? `<h4>Поставлено вами</h4>${V.mine.map(raiseMineHtml).join('')}` : '';
  const kinds = V.kinds.filter(x => !x.own), can = V.can && !d;
  const list = kinds.length ? `<h4>${st ? 'Потом можно' : 'Что поставить'}</h4>${!V.can && !st && V.why ? `<p class="ra-note">${esc(V.why[0].toUpperCase() + V.why.slice(1))}</p>` : ''}<div class="ra-list">${kinds.map(x => `<button type="button" class="ra-kind" data-raise-kind="${x.k}"${can ? '' : ' disabled'}><span class="ra-ico">${raiseSvg(x.k)}</span><span><b>${esc(x.word)}</b><small>${esc(x.give)}</small><em>${esc(x.cost)} · вечеров: ${x.days}</em></span></button>`).join('')}</div>` : '';
  return `${head('Строить')}<div class="ra-body">${now}${st ? mine + list : list + mine}</div>`;
}
function raisePlaceHtml(V) {
  const com = RAISE_UI.common, x = (com ? V.common ? V.common.kinds : [] : V.kinds).find(y => y.k === RAISE_UI.k), c = RAISE_UI.ok, line = c && c.line;
  const name = i => { const m = S._a.get(i); return m ? m.name : ''; }, no = c && c.ok && c.against.length ? `${c.against.map(name).join(', ')} против: ${{ swing: 'визг под окнами', bath: 'дым в окна', market: 'шум и возы под окнами', smokehouse: 'дым в окна', drybarn: 'огонь под боком', games: 'крик под окнами' }[RAISE_UI.k] || 'мешает'}` : '';
  const notes = !c ? '' : !c.ok ? `<span class="is-no">${esc(c.why[0].toUpperCase() + c.why.slice(1))}</span>` : [...c.good.map(t => `<span class="is-good">${esc(t)}</span>`), ...c.bad.map(t => `<span class="is-bad">${esc(t)}</span>`), no ? `<span class="is-bad">${esc(no)}</span>` : '', com && x && x.votes ? `<span class="${x.pass ? '' : 'is-bad'}">${esc(x.votes)}</span>` : ''].join('') || '<span>Место как место</span>';
  return `<div class="rp-what"><span class="ra-ico">${raiseSvg(RAISE_UI.k)}</span><b>${esc(x ? x.word : '')}</b></div><div class="rp-notes">${notes}</div>
    <div class="rp-btns"><button type="button" data-raise="back">Назад</button>${line ? '' : '<button type="button" data-raise="turn" title="Повернуть (R)">Повернуть</button>'}<button type="button" class="is-main" data-raise="put"${c && c.ok ? '' : ' disabled'}>${com ? 'Велеть' : 'Поставить здесь'}</button></div>`;
}
function raiseDraw() {
  const U = RAISE_UI, on = raiseCamp(), V = on ? raiseSeen() : null;
  if (!U.btn) {
    U.btn = document.createElement('button'); U.btn.type = 'button'; U.btn.id = 'raiseBtn'; U.btn.className = 'raise-btn'; U.btn.dataset.raise = 'toggle'; U.btn.title = 'Строить (B)'; document.body.appendChild(U.btn);
    U.sheet = document.createElement('section'); U.sheet.id = 'raiseSheet'; U.sheet.className = 'raise-sheet'; U.sheet.hidden = true; U.sheet.setAttribute('aria-label', 'Строить'); document.body.appendChild(U.sheet);
    U.tag = document.createElement('div'); U.tag.className = 'raise-tag'; U.tag.hidden = true; plate.appendChild(U.tag);
    U.say = document.createElement('div'); U.say.className = 'raise-say'; U.say.hidden = true; plate.appendChild(U.say);
  }
  const usable = V && V.kinds.length;
  U.btn.hidden = !usable || !!U.k; if (!usable) { if (U.k) raiseLeave(); U.open = false; }
  const st = V && V.site, ord = V && V.common && V.common.order && V.common.order.begun ? V.common.order : null, bk = `${st ? `${st.k}${st.pct}` : ''}${ord ? `${ord.k}${ord.pct}` : ''}${U.open}`;
  if (U.btnK !== bk) { U.btnK = bk; U.btn.classList.toggle('on', U.open); U.btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l9-9M10.5 6.5l3-3 7 7-3 3-2.2-2.2-1.6 1.6-3-3 1.6-1.6z"/></svg><span>${st ? `${esc(st.word)} · ${st.pct} %` : ord ? `${esc(ord.word)} · ${ord.pct} %` : 'Строить'}</span>`; }
  document.body.classList.toggle('raise-on', !!(U.open || U.k)); document.body.classList.toggle('raise-place', !!U.k);
  U.sheet.hidden = !(U.open || U.k); if (U.sheet.hidden) return;
  U.sheet.classList.toggle('is-place', !!U.k);
  const html = U.k ? raisePlaceHtml(V) : raiseSheetHtml(V);
  if (U.html !== html) { const y = U.sheet.querySelector('.ra-body')?.scrollTop || 0; U.html = html; U.sheet.innerHTML = html; const b = U.sheet.querySelector('.ra-body'); if (b && y) b.scrollTop = y; }
}
// on the card of a building he has raised: what may be done there
function raiseCardHtml(g, b) {
  if (!raiseCamp()) return '';
  const V = raiseSeen(), m = V && (V.mine.find(x => x.bid === b.id) || V.common && V.common.stands.find(x => x.bid === b.id));
  return m ? `${m.line ? `<p class="rel">${esc(m.line)}</p>` : ''}<div class="ra-acts">${raiseActsHtml(m)}</div>` : '';
}

/* --- the place --- */
// from where the ground at (x, z) is seen past the hills: as he looks now, else from the usual side, else round it, else
// from higher up. false: the camera keeps its own side
function raiseEye(tx, tz, dist, x, z) {
  if (!V3.heights) return false; const y1 = gh(x, z) + 1.5, ty = Math.max(0, gh(tx, tz));
  const clear = e => { const X = tx + dist * e.x, Z = tz + dist * e.z, Y = Math.max(ty + dist * e.y, gh(X, Z) + 14); for (let i = 1; i < 30; i++) { const k = i / 30; if (gh(x + (X - x) * k, z + (Z - z) * k) + 1.5 > y1 + (Y - y1) * k) return false; } return true; };
  const d = V3.cam.position.clone().sub(V3.ctl.target).normalize(); if (clear(d)) return false;
  for (const up of [1, 1.35, 1.8]) for (const t of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, 3.14]) { const c = Math.cos(t), s = Math.sin(t), flat = 1 / up, e = { x: (FLY_EYE.x * c - FLY_EYE.z * s) * flat, y: Math.min(1, FLY_EYE.y * up), z: (FLY_EYE.x * s + FLY_EYE.z * c) * flat }; if (clear(e)) return e; }
  return { x: 0.1, y: 1, z: 0.25 };
}
async function raiseEnter(k, common = false) {
  const U = RAISE_UI; U.k = k; U.common = !!common; U.open = true; U.fixed = true; U.ok = null;
  if (playing) { playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay(); }
  if (!V3.on && typeof set3D === 'function') set3D(true);
  const p = SIM.raiseSpot(S, k, U.common), a = heroA(), g = S._g.get(a.group), h = U.common ? g.home : (g.houses || []).find(o => o.id === a.house) || g.home;
  U.at = p || { x: h.x + 14, y: h.y, angle: h.angle || 0 };
  raiseTry();
  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  follow = false; followVillage = directed = null; const fx = (U.at.x + h.x) / 2, fz = (U.at.y + h.y) / 2 + 4, far = U.common ? Math.max(120, Math.hypot(U.at.x - h.x, U.at.y - h.y) * 1.7) : innerWidth < 700 ? 120 : 92; fly3D(fx, fz, false, far, false, raiseEye(fx, fz, far, U.at.x, U.at.y));
  raiseDraw();
}
function raiseLeave() { const U = RAISE_UI; U.k = null; U.at = null; U.ok = null; U.tag.hidden = true; for (const n of ['ghost', 'plot']) if (U[n]) { U[n].removeFromParent(); U[n].geometry.dispose(); U[n] = null; } U.ghostK = ''; }
function raiseTry() { const U = RAISE_UI; U.ok = SIM.raiseCheck(S, U.k, U.at.x, U.at.y, U.at.angle, U.common); U.plotK = ''; }
function raisePoint(e) {
  const r = V3.ren.domElement.getBoundingClientRect(); V3.ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); V3.ray.setFromCamera(V3.ptr, V3.cam);
  const q = V3.ground && V3.ray.intersectObject(V3.ground)[0]; return q ? { x: Math.round(q.point.x * 10) / 10, y: Math.round(q.point.z * 10) / 10 } : null;
}
function raiseMove(e, fix) { const U = RAISE_UI, q = U.ok && U.ok.line ? null : raisePoint(e); if (!q) return; // a bridge and a wall lie where the land lets them
  U.at = { ...U.at, ...q }; U.fixed = fix; raiseTry(); raiseDraw(); }
const raiseOnMap = e => RAISE_UI.k && V3.on && V3.ren && e.target === V3.ren.domElement;
addEventListener('pointerdown', e => { if (raiseOnMap(e)) RAISE_UI.down = [e.clientX, e.clientY]; }, true);
addEventListener('pointermove', e => { // the mouse carries the ghost until it is set down; a drag turns the camera
  if (!raiseOnMap(e) || e.pointerType !== 'mouse' || e.buttons || RAISE_UI.fixed) return;
  const now = performance.now(); if (now - RAISE_UI.moved < 40) return; RAISE_UI.moved = now; raiseMove(e, false);
}, true);
addEventListener('pointerup', e => {
  if (!raiseOnMap(e)) return; const d = RAISE_UI.down; RAISE_UI.down = null;
  if (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) <= 7) raiseMove(e, true);
}, true);
function raiseTurn() { const U = RAISE_UI; U.at = { ...U.at, angle: U.at.angle + Math.PI / 8 }; raiseTry(); raiseDraw(); }
async function raiseSend(args, label) {
  const n0 = HERO_UI.cmd, ok = await heroOrder('raise', { by: S.hero.id, ...args }, label); RAISE_UI.viewK = ''; if (!ok) return false;
  const d = raiseDraft(); RAISE_UI.wait = d && HERO_UI.cmd > n0 ? d.id : null; raiseDraw(); if (!playing) { holdTime(false); resumeTime(); } return true;
}
document.addEventListener('click', async ev => {
  const t = ev.target.closest && ev.target.closest('[data-raise],[data-raise-kind],[data-raise-use],[data-raise-look],[data-raise-tab]'); if (!t || t.disabled || !S || !heroOn()) return;
  const U = RAISE_UI, ds = t.dataset, act = ds.raise;
  if (ds.raiseTab) { U.tab = ds.raiseTab; U.sheet.querySelector('.ra-body').scrollTop = 0; return raiseDraw(); }
  if (ds.raiseKind) return raiseEnter(ds.raiseKind, ds.common !== undefined);
  if (ds.raiseLook) { const [x, y] = ds.raiseLook.split(',').map(Number); follow = false; directed = null; fly3D(x, y, false, 62, false, raiseEye(x, y, 62, x, y)); return; }
  if (ds.raiseUse) { const [bid, a, to, com] = ds.raiseUse.split('|'); return raiseSend({ op: 'use', bid, act: a, ...(to && { to: +to }), ...(com && { common: true }) }, t.querySelector('b').textContent.toLowerCase()); }
  if (act === 'toggle') return raiseOpen(!U.open);
  if (act === 'close') return raiseOpen(false);
  if (act === 'back') { raiseLeave(); U.key = ''; raiseDraw(); if (typeof focusHeroYard === 'function') focusHeroYard({ force: true }); return; }
  if (act === 'turn') return raiseTurn();
  if (act === 'put') { if (!U.ok || !U.ok.ok) return; const k = U.k, at = U.at; const ok = await raiseSend({ op: 'start', k, ...(U.common && { common: true }), x: at.x, y: at.y, ang: Math.round(at.angle * 1000) / 1000 }, `поставить: ${RAISE_NAME[k] || SIM.BUILD_KINDS[k].word}`); if (ok) { raiseLeave(); U.open = false; raiseDraw(); } return; }
  if (act === 'look') { const st = S.hero.raise && S.hero.raise.site; if (st) { follow = false; directed = null; fly3D(st.x, st.y, false, 62); } return; }
  if (act === 'hire' || act === 'call') return raiseSend({ op: act }, act === 'call' ? 'созвать толоку' : 'нанять помощника');
  if (act === 'drop') return raiseSend({ op: 'stop', common: true }, 'отменить стройку');
  if (act === 'stop') return raiseSend({ op: 'stop' }, 'бросить стройку');
});
const RAISE_NAME = { swing: 'качели', well: 'колодец', bath: 'баня', larder: 'амбар' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || /^(input|textarea|select)$/i.test(e.target.tagName || '') || !raiseCamp()) return;
  if (RAISE_UI.k && e.code === 'KeyR') { e.preventDefault(); raiseTurn(); }
  else if (e.code === 'KeyB') { if (RAISE_UI.btn && (!RAISE_UI.btn.hidden || RAISE_UI.k)) raiseOpen(!RAISE_UI.open); }
  else if (e.key === 'Escape' && (RAISE_UI.k || RAISE_UI.open)) { e.stopPropagation(); if (RAISE_UI.k) { raiseLeave(); raiseDraw(); } else raiseOpen(false); }
}, true);

/* --- every frame: the ghost, the frame that grows, the seats that swing, what came of an order --- */
function raiseMat3D() { if (!V3.raiseMat) V3.raiseMat = V3.kit.applySnowShader(new THREE.MeshStandardMaterial({ map: yardSheet3D(THREE), vertexColors: true, roughness: 0.96, side: THREE.DoubleSide, envMapIntensity: 0.32 }), 0.83); return V3.raiseMat; }
function raiseMesh3D(geo, mat) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; V3.scene.add(m); return m; }
function raiseSit3D(m, b) { m.position.set(b.x, Math.max(WATER_Y + 0.4, gh(b.x, b.y)), b.y); m.rotation.y = -(b.angle || 0); }
function raiseGhost3D(now) {
  const U = RAISE_UI, ok = !!(U.ok && U.ok.ok);
  if (U.ghostK !== U.k) { if (U.ghost) { U.ghost.removeFromParent(); U.ghost.geometry.dispose(); } U.ghostM ??= new THREE.MeshStandardMaterial({ map: yardSheet3D(THREE), vertexColors: true, roughness: 1, transparent: true, side: THREE.DoubleSide, emissiveIntensity: 0.5 }); U.ghost = raiseMesh3D(raiseGeo3D(U.k, null, raiseWears(U.k)), U.ghostM); U.ghost.castShadow = false; U.ghostK = U.k; }
  U.ghostM.color.setHex(ok ? 0xffffff : 0xff9a86); U.ghostM.emissive.setHex(ok ? 0x4a5a20 : 0x7a1c10); U.ghostM.opacity = 0.74 + 0.1 * Math.sin(now / 260); raiseSit3D(U.ghost, U.at);
  // the ground it takes, laid on the land
  const pk = `${U.at.x}:${U.at.y}:${U.at.angle}:${ok}`; if (U.plotK === pk && U.plot) return; U.plotK = pk;
  const K = U.ok && U.ok.line ? [1, 1] : SIM.BUILD_KINDS[U.k].fp, A = K[0] / 2 + 0.5, F = K[1] / 2 + 0.5, c = Math.cos(U.at.angle), s = Math.sin(U.at.angle), P = [], I = [], n = 6;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = -A + 2 * A * j / n, v = -F + 2 * F * i / n, x = U.at.x + u * c - v * s, z = U.at.y + u * s + v * c; P.push(x, Math.max(WATER_Y + 0.4, gh(x, z)) + 0.16, z); if (i && j) { const q = i * (n + 1) + j; I.push(q - n - 2, q - 1, q - n - 1, q - n - 1, q - 1, q); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I);
  U.plotM ??= new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); U.plotM.color.setHex(ok ? 0xe9d27c : 0xc4503a);
  if (U.plot) { U.plot.geometry.dispose(); U.plot.geometry = G; } else { U.plot = new THREE.Mesh(G, U.plotM); U.plot.renderOrder = 3; V3.scene.add(U.plot); }
}
function raiseSites3D(now) {
  const U = RAISE_UI, st = S.hero && S.hero.raise && S.hero.raise.site, k = st ? `${st.id}:${Math.floor(st.prog / st.need * 24)}:${Math.round(st.got * 3)}:${V3.padKey}` : '';
  if (U.siteK !== k) { U.siteK = k; if (U.site) { U.site.removeFromParent(); U.site.geometry.dispose(); U.site = null; } if (st) { U.site = raiseMesh3D(raiseGeo3D('site ' + st.id, st), raiseMat3D()); raiseSit3D(U.site, st); } }
  // the seat goes to and fro by day while somebody is about, and hangs still at night and in the frost
  const a = heroA(), g = a && S._g.get(a.group), live = new Set(); if (!g) return;
  for (const b of g.builds || []) if (b.kind === 'swing' && b.state !== 'ruin' && b.state !== 'burned') {
    live.add(b.id); let q = U.seats.get(b.id), up = 6.5 * RAISE_SCALE.swing;
    if (!q) { const p = yardPaint3D(THREE, formRoll3D('seat')); raiseSeat3D(p, up); q = { m: raiseMesh3D(p.finish(), raiseMat3D()), amp: 0 }; U.seats.set(b.id, q); }
    raiseSit3D(q.m, b); q.m.position.y += up;
    let near = false; if (V3.kidsAt) for (const o of V3.kidsAt) if (Math.hypot(o.x - b.x, o.y - b.y) < 9) near = true; if (!near) for (const id of g.members) { const o = V3.actors && V3.actors.get(id); if (o && !o.hidden && Math.hypot(o.x - b.x, o.z - b.y) < 7) { near = true; break; } }
    q.amp += ((near ? 0.62 : 0.05) - q.amp) * 0.02; q.m.rotation.order = 'YXZ'; q.m.rotation.x = reduce ? 0 : Math.sin(now / 620) * q.amp;
  }
  for (const [id, q] of U.seats) if (!live.has(id)) { q.m.removeFromParent(); q.m.geometry.dispose(); U.seats.delete(id); }
}
function raiseAtScreen(el, x, y, up) { const v = new THREE.Vector3(x, Math.max(0, gh(x, y)) + up, y).project(V3.cam); const off = v.z > 1 || Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.02; el.style.visibility = off ? 'hidden' : ''; if (!off) { el.style.left = `${Math.round((v.x + 1) / 2 * plate.clientWidth)}px`; el.style.top = `${Math.round((1 - v.y) / 2 * plate.clientHeight)}px`; } return !off; }
function raiseFrame(now) {
  requestAnimationFrame(raiseFrame);
  const U = RAISE_UI; if (!U.btn) return;
  const d3 = V3.on && V3.ready && V3.kit && V3.heights;
  if (d3 && S) raiseSites3D(now);
  if (d3 && U.k && U.at) {
    raiseGhost3D(now); const c = U.ok; U.tag.hidden = !c; if (c) { const t = c.ok ? 'Можно' : c.why[0].toUpperCase() + c.why.slice(1); if (U.tag.textContent !== t) U.tag.textContent = t; U.tag.classList.toggle('is-no', !c.ok); raiseAtScreen(U.tag, U.at.x, U.at.y, 9); }
  }
  // what came of the order: said over the place itself
  if (U.wait) { const r = S && S.intentResults && S.intentResults[U.wait]; if (r) { U.wait = null; U.viewK = ''; const x = r.result || {}, a = heroA(), t = x.ok ? x.said : x.why ? `Не вышло: ${x.why}` : ''; if (t) { U.said = { x: x.x ?? (a && a.x), y: x.y ?? (a && a.y), till: now + Math.max(6500, t.length * 95) }; U.say.textContent = t; U.say.hidden = false; U.say.classList.toggle('is-no', !x.ok); if (!d3) campNote(`<em>Своими руками</em><p>${esc(t)}</p>`); } raiseDraw(); } }
  if (U.said) { if (now > U.said.till || !d3) { U.said = null; U.say.hidden = true; } else if (!raiseAtScreen(U.say, U.said.x, U.said.y, 10)) { U.say.style.visibility = ''; U.say.style.left = '50%'; U.say.style.top = '26%'; } }
}
requestAnimationFrame(raiseFrame);
setInterval(raiseDraw, 250);
window.__labRaise = { view: () => raiseSeen(), builds: () => S._g.get(heroA().group).builds.map(b => ({ k: b.kind, x: b.x, y: b.y, a: b.angle || 0, w: b.footprint?.width || 8, common: b.owner?.type !== 'family' })), state: () => ({ open: RAISE_UI.open, k: RAISE_UI.k, at: RAISE_UI.at, ok: RAISE_UI.ok, said: RAISE_UI.said ? RAISE_UI.say.textContent : null, site: !!RAISE_UI.site, seats: RAISE_UI.seats.size }), open: raiseOpen, enter: raiseEnter, tab: k => { RAISE_UI.tab = k; raiseDraw(); }, move: (x, y, angle) => { RAISE_UI.at = { x, y, angle: angle ?? RAISE_UI.at.angle }; raiseTry(); raiseDraw(); } };
