/* ---------- «Строю сам»: the hero chooses what to raise and where (движок — src/engine/58-raise.js) ---------- */
// The button «Строить» stands beside the hero's card. It opens a sheet: what may be raised, what goes on now, what
// already stands and what may be done there. A kind chosen, its ghost stands on the ground under the pointer: whole
// and warm where it may stand, red where not, with the reason in words. A press puts it down, another press moves it;
// «Поставить здесь» is the order (kind «raise»), carried out at dawn like the rest. What is being raised and the
// ghost are meshes of their own (18-raise-forms), rebuilt only when the work has moved.
// One sheet for all that is built, in parts: «Для себя» (58-raise), «Для деревни» for a chief (58-town-raise) or
// «Предложить деревне» for everybody else (58-propose: who is for, who is against, what he puts in), and «Своё дело»
// where the world knows of it (SIM.businessCanFound). Without it the part is simply not there.
const RAISE_UI = { open: false, tab: 'own', common: false, put: { logs: 0, grain: 0 }, voice: null, ran: false, k: null, at: null, fixed: false, ok: null, key: '', wait: null, say: null, sheet: null, btn: null, tag: null, ghost: null, plot: null, site: null, seats: new Map(), down: null, moved: 0, view: null, viewK: '' };
const RAISE_ICON = {
  swing: '<path d="M5 21L9 4M13 21L9 4M35 21L31 4M27 21L31 4M7 4.6h26M16 4.8v10M24 4.8v10M14.5 15h11"/>',
  well: '<path d="M10 12h20v9H10zM10 16.5h20M16.5 12v9M23.5 12v9M12 12V6M28 12V6M8 6.5L20 1.5l12 5M12 8.6h16M20 8.6v3"/>',
  bath: '<path d="M9 21V11.5h22V21M6 12.5L20 4l14 8.5M17 21v-6h6v6M27 7.6V4M27 2.4c1.6-1 1.4-2 .2-2.4M9 15h8M23 15h8M9 18h8M23 18h8"/>',
  field: '<path d="M4 20h32M7 16h26M10 12h20M13 8h14M9 20L15 6M20 20V6M31 20L25 6"/>',
  fboat: '<path d="M5 13h30l-5 7H10zM20 13V2M20 3l9 8H20M3 21.5h34"/>',
  tavern: '<path d="M7 21V10h22v11M4 11L18 2.5 32 11M14 21v-6h6v6M29 13h6M34 13v3.4M32 16.6h4v3.6h-4zM36 17.4h1.6v2H36M10 14h2.6M22.6 14h3"/>',
  larder: '<path d="M10 17V9h20v8zM7 10L20 2l13 8M12 17v4M20 17v4M28 17v4M17.5 17v-5h5v5M10 13h7M23 13h7"/>'
};
// the two that are not buildings: ploughed land with its furrows and pegs, and a boat drawn up on the bank
Object.assign(RAISE_FORMS, {
  field(p) { const W = YARD_WOOD, soil = 0x7a5a3c; for (let i = 0; i < 11; i++) { const z = -7.5 + i * 1.5; p.loft([-10, -5, 0, 5, 10].map((x, j) => [[x, 0.05 + 0.03 * Math.sin(i * 2 + j), z], 0.62, 0.3]), 'earth', p.vary(soil, 0.1), { seg: 6 }); for (let j = 0; j < 16; j++) p.leaf([-9.4 + j * 1.25, 0.28, z + 0.1 * Math.sin(j * 3)], j * 2.4 + i, 0.55, 0.06, 0.9, 0.5, 'blade', p.vary(0x8fa650, 0.14)); } for (const x of [-10.8, 10.8]) for (const z of [-8.6, 8.6]) p.rod([x, -0.2, z], [x, 1.5, z], 0.1, 'log1', W.cut, { seg: 6 }); },
  tavern(p) { VILLAGE_FORMS.gallery(p, 10, 5, 'plank', 'tavern'); }, // «Своё дело»: the same house as 25-inn-crafts puts on the ground
  fboat(p) { p.at(0, 0.55, 0, 0, () => LAND_FORMS.hull(p), 0.6); for (const x of [-2.6, 2.6]) p.log([x, 0.1, -1.9], [x, 0.1, 1.9], 0.2, YARD_WOOD.log, { seg: 7 }); }
});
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
  const V = on && raiseSeen(), U = RAISE_UI; if (V && V.common && !V.common.folk && !V.site && !U.seenTab) { U.tab = 'common'; U.seenTab = 1; }
  if (on && !U.open) raiseHold(); if (!on && U.open) raiseLet();
  U.open = on; if (!on && U.k) raiseLeave(); U.key = '';
  if (on) document.body.classList.add('drawer-closed');
  raiseDraw();
}
// while he chooses, the days wait: no question comes and burns behind the open sheet
function raiseHold() { const U = RAISE_UI; U.ran = U.ran || playing; if (playing) { playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay(); } }
function raiseLet() { const U = RAISE_UI, ran = U.ran; U.ran = false; if (ran && $('focus').hidden && !(typeof choiceWaiting === 'function' && stopForChoice())) resumeTime(); }
// «Своё дело»: read as seldom as the rest of the sheet; a world that does not know of it has no such part
function raiseBiz() {
  if (typeof SIM.businessCanFound !== 'function' || !S || !S.hero) return [];
  if (RAISE_UI.bizK !== RAISE_UI.viewK) { RAISE_UI.bizK = RAISE_UI.viewK; const r = SIM.businessCanFound(S); RAISE_UI.biz = Array.isArray(r) ? r : []; }
  return RAISE_UI.biz;
}
const raiseTabs = V => [['own', 'Для себя'], ...(V.common ? [['common', V.common.folk ? 'Предложить деревне' : 'Для деревни']] : []), ...(raiseBiz().length ? [['biz', 'Своё дело']] : [])].sort((p, q) => (V.common && !V.common.folk ? (q[0] === 'common') - (p[0] === 'common') : 0));
function raiseBizHtml() {
  const d = raiseDraft() || (S.dayIntents || []).find(x => x.status === 'draft' && x.kind === 'business'), B = S.hero.build;
  const a = typeof heroA === 'function' ? heroA() : null;
  const haveGrain = a ? measW(a.wealth || 0) : '';
  const list = r => {
    const no = r.no || (B && B.k === r.kind ? 'это уже строят' : '');
    const woodPart = r.wood ? `брёвен нужно ${raiseNum(r.wood)}, своих ${raiseNum(r.own || 0)}${r.buy ? `, докупить ${raiseNum(r.buy)}` : ''}` : '';
    const pricePart = r.price
      ? (typeof r.price === 'string'
        ? r.price
        : `зерна нужно ${measW(r.price)}${no && haveGrain ? ` (у вас ${haveGrain})` : ''}`)
      : '';
    const costLine = [woodPart, pricePart].filter(Boolean).join('; ');
    return `<button type="button" class="ra-kind" data-raise-kind="${r.kind}" data-biz${no || d ? ' disabled' : ''}><span class="ra-ico">${raiseSvg(r.kind)}</span><span><b>${esc(r.title)}</b><small>${esc(no ? no[0].toUpperCase() + no.slice(1) : r.why || '')}</small>${!no && r.forecast ? `<em>${esc(r.forecast)}</em>` : ''}${costLine ? `<em${no ? ' class="ra-cost-need"' : ''}>${esc(costLine)}</em>` : ''}</span></button>`;
  };
  return `${d ? '<p class="ra-note">Ждёт рассвета…</p>' : ''}<div class="ra-list">${raiseBiz().map(list).join('')}</div>`;
}
function raiseActsHtml(m) { // three choices that wait for the same thing are one line
  const same = m.acts.length > 1 && m.acts.every(x => x.no && x.no === m.acts[0].no); return (same ? m.acts.slice(0, 1).map(x => ({ ...x, label: x.label.replace(/\. .*/, '') })) : m.acts).map(x => `<button type="button" class="ra-act" data-raise-use="${esc(m.bid)}|${x.act}|${x.to || ''}|${m.common || ''}"${x.no ? ' disabled' : ''}><b>${esc(x.label)}</b><small>${esc(x.no || x.sub || '')}</small></button>`).join('');
}
function raiseCommonHtml(V) {
  const c = V.common, d = raiseDraft(), O = c.order;
  const now = O ? `<section class="ra-now"><div class="ra-ico">${raiseSvg(O.k)}</div><div><b>${esc(O.word)}</b>${O.begun ? `<span class="ra-bar"><i style="width:${Math.max(3, O.pct)}%"></i></span>` : ''}<small>${esc(O.why)}</small></div></section><div class="ra-row">${O.x != null ? `<button type="button" class="ra-link" data-raise-look="${O.x},${O.y}">Показать на карте</button>` : ''}${O.begun || d ? '' : `<button type="button" class="ra-link" data-raise="drop">${O.folk ? 'Взять слово назад' : 'Передумать'}</button>`}</div>` : d ? '<p class="ra-note">Ждёт рассвета…</p>' : '';
  const row = x => `<button type="button" class="ra-kind${x.ask ? ' is-asked' : ''}" data-raise-kind="${x.k}" data-common${x.no || d ? ' disabled' : ''}><span class="ra-ico">${raiseSvg(x.k)}</span><span><b>${esc(x.word)}</b>${x.ask ? `<i class="ra-ask">Просят: ${esc(x.ask)}</i>` : ''}<small>${esc(x.no ? x.no[0].toUpperCase() + x.no.slice(1) : x.give)}</small>${x.no ? '' : `<em>${esc(x.cost)}</em>${x.votes ? `<em class="${x.pass ? '' : 'is-against'}">${esc(x.votes)}</em>` : ''}`}</span></button>`;
  // first what the village asks for, then by what it is for; what may not be built goes to the end of its part
  const asked = c.kinds.filter(x => x.ask && !x.no), rest = c.kinds.filter(x => !asked.includes(x)), sects = [...new Set(rest.map(x => x.sect))];
  const lead = c.folk && !O && !d ? `<p class="ra-note">Скажите на сходе, что поставить и где. ${esc(c.who)}</p>` : '';
  const list = `${lead}${c.mood ? `<p class="ra-note is-against">${esc(c.mood)}</p>` : ''}${asked.length ? `<h4>Чего ждёт деревня</h4><div class="ra-list">${asked.map(row).join('')}</div>` : ''}`, more = `${sects.map(t => `<h4>${esc(t)}</h4><div class="ra-list">${rest.filter(x => x.sect === t).sort((p, q) => !!p.no - !!q.no).map(row).join('')}</div>`).join('')}`;
  const stands = c.stands.length ? `<h4>Уже стоит</h4>${c.stands.map(raiseMineHtml).join('')}` : '';
  return now + list + stands + more;
}
const raiseMineHtml = m => `<section class="ra-mine"><button type="button" class="ra-ico" data-raise-look="${m.x},${m.y}" title="Показать на карте">${raiseSvg(m.k)}</button><div><b>${esc(m.word)}</b><small>${esc(m.line)}</small></div></section><div class="ra-acts">${raiseActsHtml(m)}</div>`;
function raiseSheetHtml(V) {
  const st = V.site, d = raiseDraft(), tabs = raiseTabs(V), tab = tabs.some(t => t[0] === RAISE_UI.tab) ? RAISE_UI.tab : tabs[0][0];
  const head = t => `<header class="ra-head"><strong>${t}</strong><button type="button" class="ra-x" data-raise="close" aria-label="Закрыть">×</button></header>${tabs.length > 1 ? `<div class="ra-tabs" role="tablist">${tabs.map(([k, w]) => `<button type="button" role="tab" data-raise-tab="${k}" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}">${w}</button>`).join('')}</div>` : ''}`;
  if (tab === 'common') return `${head('Строить')}<div class="ra-body">${raiseCommonHtml(V)}</div>`;
  if (tab === 'biz') return `${head('Строить')}<div class="ra-body">${raiseBizHtml()}</div>`;
  const now = st ? `<section class="ra-now"><div class="ra-ico">${raiseSvg(st.k)}</div><div><b>${esc(st.word)}</b><span class="ra-bar"><i style="width:${Math.max(3, st.pct)}%"></i></span><small>${esc(st.why)}${st.hand ? ` · с вами ${esc(st.hand)}` : ''}</small></div></section>
    <div class="ra-acts">${d ? '<p class="ra-note">Ждёт рассвета…</p>' : `${st.call ? `<button type="button" class="ra-act" data-raise="call"><b>Созвать толоку: придут ${st.call.n}</b><small>${esc(measW(st.call.food))} зерна на угощение${st.call.stay.length ? `. Не придут: ${esc(st.call.stay.slice(0, 4).join(', '))}${st.call.stay.length > 4 ? ` и ещё ${st.call.stay.length - 4}` : ''}` : ''}</small></button>` : st.noCall && !/уже звали/.test(st.noCall) ? `<button type="button" class="ra-act" disabled><b>Созвать толоку</b><small>${esc(st.noCall)}</small></button>` : ''}
      ${st.hire ? `<button type="button" class="ra-act" data-raise="hire"><b>Нанять: ${esc(st.hire.name)}</b><small>${esc(measW(st.hire.cost))} зерна, и до конца стройки у вас лишняя пара рук</small></button>` : ''}
      <div class="ra-row"><button type="button" class="ra-link" data-raise="look">Показать на карте</button><button type="button" class="ra-link" data-raise="stop">Бросить стройку</button></div>`}</div>` : '';
  const mine = V.mine.length ? `<h4>Поставлено вами</h4>${V.mine.map(raiseMineHtml).join('')}` : '';
  const kinds = V.kinds.filter(x => !x.own), can = V.can && !d;
  const list = kinds.length ? `<h4>${st ? 'Потом можно' : 'Что поставить'}</h4>${!V.can && !st && V.why ? `<p class="ra-note">${esc(V.why[0].toUpperCase() + V.why.slice(1))}</p>` : ''}<div class="ra-list">${kinds.map(x => `<button type="button" class="ra-kind" data-raise-kind="${x.k}"${can ? '' : ' disabled'}><span class="ra-ico">${raiseSvg(x.k)}</span><span><b>${esc(x.word)}</b><small>${esc(x.give)}</small><em>${esc(x.cost)} · вечеров: ${x.days}</em></span></button>`).join('')}</div>` : '';
  return `${head('Строить')}<div class="ra-body">${now}${st ? mine + list : list + mine}</div>`;
}
const raiseNum = v => String(Math.round(v * 10) / 10).replace('.', ',');
// the gathering before it is held: who is for, who is against and why, what the chief will say, and what he may put in
function raiseVoiceHtml(V, x) {
  const v = RAISE_UI.voice, h = V.common.have, P = RAISE_UI.put; if (!v || !x) return '';
  const side = (cls, t, n, l) => `<div class="${cls}"><b>${t}: ${n}</b>${l.slice(0, 3).map(w => `<span>${esc(w.why[0].toUpperCase() + w.why.slice(1))} <i>${esc(w.names.join(', '))}${w.n > w.names.length ? ` и ещё ${w.n - w.names.length}` : ''}</i></span>`).join('')}</div>`;
  const step = (f, t, most, tail) => `<div class="rp-put"><span>${t}</span><button type="button" data-raise-put="${f}:-1" aria-label="Меньше"${P[f] > 0 ? '' : ' disabled'}>−</button><b>${raiseNum(P[f])}</b><button type="button" data-raise-put="${f}:1" aria-label="Больше"${P[f] < most - 0.05 ? '' : ' disabled'}>+</button><small>${tail}</small></div>`;
  const logs = Math.min(h.logs, x.wood), grain = Math.min(h.grain, x.feed);
  return `<div class="rp-voice"><p class="rp-word ${v.pass ? 'is-yes' : 'is-no'}">${esc(v.word)}</p><div class="rp-sides">${side('is-for', 'За', v.yes, v.for)}${side('is-agst', 'Против', v.no, v.against)}</div>
    <div class="rp-puts">${x.wood ? step('logs', 'Ваши брёвна', logs, h.logs < 0.1 ? 'своего леса у вас нет' : `из ${raiseNum(x.wood)} нужных, у вас ${raiseNum(h.logs)}`) : ''}${step('grain', 'Зерно строителям', grain, h.grain < 1 ? 'лишнего зерна нет' : `хватит ${raiseNum(x.feed)}, у вас ${raiseNum(h.grain)}`)}<em>${P.logs || P.grain ? 'Возьмут, только если согласятся' : 'Можно вложить своё: так охотнее согласятся'}</em></div></div>`;
}
function raisePlaceHtml(V) {
  const biz = RAISE_UI.common === 'business', com = !!RAISE_UI.common && !biz, folk = com && V.common && V.common.folk, row = biz && raiseBiz().find(r => r.kind === RAISE_UI.k), x = row ? { word: row.title } : (com ? V.common ? V.common.kinds : [] : V.kinds).find(y => y.k === RAISE_UI.k), c = RAISE_UI.ok, line = c && c.line;
  const name = i => { const m = S._a.get(i); return m ? m.name : ''; }, no = c && c.ok && c.against.length ? `${c.against.map(name).join(', ')} против: ${{ swing: 'визг под окнами', bath: 'дым в окна', market: 'шум и возы под окнами', smokehouse: 'дым в окна', drybarn: 'огонь под боком', games: 'крик под окнами' }[RAISE_UI.k] || 'мешает'}` : '';
  const notes = !c ? '' : !c.ok ? `<span class="is-no">${esc(c.why[0].toUpperCase() + c.why.slice(1))}</span>` : [...c.good.map(t => `<span class="is-good">${esc(t)}</span>`), ...c.bad.map(t => `<span class="is-bad">${esc(t)}</span>`), no ? `<span class="is-bad">${esc(no)}</span>` : '', com && x && x.votes ? `<span class="${x.pass ? '' : 'is-bad'}">${esc(x.votes)}</span>` : ''].join('') || '<span>Место как место</span>';
  return `<div class="rp-what"><span class="ra-ico">${raiseSvg(RAISE_UI.k)}</span><b>${esc(x ? x.word : '')}</b></div><div class="rp-notes">${notes}</div>${folk ? raiseVoiceHtml(V, x) : ''}
    <div class="rp-btns"><button type="button" data-raise="back">Назад</button>${line ? '' : '<button type="button" data-raise="turn" title="Повернуть (R)">Повернуть</button>'}<button type="button" class="is-main" data-raise="put"${c && c.ok ? '' : ' disabled'}>${folk ? 'Вынести на сход' : com ? 'Велеть' : 'Поставить здесь'}</button></div>`;
}
function raiseDraw() {
  const U = RAISE_UI, on = raiseCamp(), V = on ? raiseSeen() : null;
  if (!U.btn) {
    const css = document.createElement('style'); css.textContent = RAISE_CSS; document.head.appendChild(css);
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
  U.sheet.classList.toggle('is-place', !!U.k); U.sheet.classList.toggle('is-folk', !!(U.k && U.voice));
  const html = U.k ? raisePlaceHtml(V) : raiseSheetHtml(V);
  if (U.html !== html) { const y = U.sheet.querySelector('.ra-body')?.scrollTop || 0; U.html = html; U.sheet.innerHTML = html; const b = U.sheet.querySelector('.ra-body'); if (b && y) b.scrollTop = y; }
}
// on the card of a building he has raised: what may be done there
function raiseCardHtml(g, b) {
  if (!raiseCamp()) return '';
  const V = raiseSeen(), m = V && (V.mine.find(x => x.bid === b.id) || V.common && V.common.stands.find(x => x.bid === b.id));
  return m ? `${m.line ? `<p class="rel">${esc(m.line)}</p>` : ''}<div class="ra-acts">${raiseActsHtml(m)}</div>` : '';
}

// what this file adds to the sheet's own look (index.template.html): the gathering under the ghost
const RAISE_CSS = `.raise-sheet.is-folk{max-height:min(46vh,420px);overflow:auto;gap:9px 14px}.rp-voice{grid-column:1/-1;order:9;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px 26px;border-top:1px solid rgba(154,114,54,.35);padding-top:8px}
.rp-word{grid-column:1/-1;margin:0;font:600 16px/1.35 "Source Serif 4",Georgia,serif;color:#34491a}.rp-word.is-no{color:#a0362a}
.rp-sides{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;align-content:start;font-size:13px;line-height:1.35}.rp-sides b{display:block;margin-bottom:2px}.rp-sides span{display:block}.rp-sides i{font-style:normal;color:#7a5a2a}.rp-sides .is-for b{color:#4d6a2c}.rp-sides .is-agst b{color:#a0362a}
.rp-puts{display:grid;grid-template-columns:1fr 1fr;gap:5px 18px;align-content:start;font-size:13px}.rp-puts em{grid-column:1/-1;font-style:normal;color:#7a5a2a}.rp-put{display:grid;grid-template-columns:34px 30px 34px 1fr;gap:2px 5px;align-items:center}.rp-put span{grid-column:1/-1;font-weight:600}.rp-put b{text-align:center;font-size:15px}.rp-put small{color:#6b5234;font-size:12px;line-height:1.25}
.rp-put button{width:34px;height:34px;border-radius:9px;border:1.2px solid rgba(143,98,28,.6);background:#fbf3df;color:#2a1d10;font:600 18px Inter,system-ui,sans-serif;cursor:pointer}.rp-put button:disabled{opacity:.4;cursor:default}
@media(max-width:900px){.raise-sheet.is-folk{max-height:62vh}.rp-voice{grid-template-columns:1fr;order:0}.raise-sheet .rp-btns button{flex:1 1 auto;padding:0 10px}}
@media(pointer:coarse){.rp-put{grid-template-columns:44px 30px 44px 1fr}.rp-put button{width:44px;height:44px}}
@media(max-width:900px){.rp-put small{grid-column:1/-1}}
body.raise-place .sc-quiet-toast{visibility:hidden!important}`;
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
  const U = RAISE_UI; U.k = k; U.common = common || false; U.open = true; U.fixed = true; U.ok = null; U.put = { logs: 0, grain: 0 }; raiseHold();
  if (!V3.on && typeof set3D === 'function') set3D(true);
  const own = common === 'business' && raiseBiz().find(r => r.kind === k), p = own && own.spot || SIM.raiseSpot(S, k, U.common), a = heroA(), g = S._g.get(a.group), h = U.common ? g.home : (g.houses || []).find(o => o.id === a.house) || g.home;
  U.at = p || { x: h.x + 14, y: h.y, angle: h.angle || 0 };
  raiseTry();
  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  follow = false; followVillage = directed = null; const slim = innerWidth < 700, w = slim ? 0.85 : 0.5 /* a narrow screen has no room for both the spot and the middle of the village: the spot matters */, fx = h.x + (U.at.x - h.x) * w, fz = h.y + (U.at.y - h.y) * w + (slim ? 9 : 4), far = U.common ? Math.max(120, Math.hypot(U.at.x - h.x, U.at.y - h.y) * 1.7) : slim ? 120 : 92; fly3D(fx, fz, false, far, false, raiseEye(fx, fz, far, U.at.x, U.at.y));
  raiseDraw();
}
function raiseLeave() { const U = RAISE_UI; U.k = null; U.at = null; U.ok = null; U.voice = null; U.tag.hidden = true; for (const n of ['ghost', 'plot']) if (U[n]) { U[n].removeFromParent(); U[n].geometry.dispose(); U[n] = null; } U.ghostK = ''; }
function raiseTry() {
  const U = RAISE_UI, c = U.ok = SIM.raiseCheck(S, U.k, U.at.x, U.at.y, U.at.angle, U.common); U.plotK = '';
  if (c && c.ok && c.snap) U.at = { ...c.snap }; // a field lies where the land is clear: the nearest such place takes the ghost
  const V = raiseSeen(); U.voice = c && c.ok && U.common === true && V && V.common && V.common.folk ? SIM.proposeVoice(S, U.k, U.at.x, U.at.y, U.at.angle, U.put) : null;
}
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
async function raiseSend(args, label, kind = 'raise') {
  const n0 = HERO_UI.cmd, ok = await heroOrder(kind, { by: S.hero.id, ...args }, label); RAISE_UI.viewK = ''; RAISE_UI.ran = false; if (!ok) return false;
  const d = (S && S.dayIntents || []).find(x => x.status === 'draft' && x.kind === kind); RAISE_UI.wait = d && HERO_UI.cmd > n0 ? d.id : null; raiseDraw(); if (!playing) { holdTime(false); resumeTime(); } return true;
}
document.addEventListener('click', async ev => {
  const t = ev.target.closest && ev.target.closest('[data-raise],[data-raise-kind],[data-raise-use],[data-raise-look],[data-raise-tab],[data-raise-put]'); if (!t || t.disabled || !S || !heroOn()) return;
  const U = RAISE_UI, ds = t.dataset, act = ds.raise;
  if (ds.raiseTab) { U.tab = ds.raiseTab; U.sheet.querySelector('.ra-body').scrollTop = 0; return raiseDraw(); }
  if (ds.raiseKind) return raiseEnter(ds.raiseKind, ds.biz !== undefined ? 'business' : ds.common !== undefined);
  if (ds.raisePut) { // a step of what he puts in: never more than is needed or than he has
    const [f, s] = ds.raisePut.split(':'), V = raiseSeen(), x = V && V.common && V.common.kinds.find(y => y.k === U.k); if (!x) return;
    const most = Math.min(V.common.have[f], f === 'logs' ? x.wood : x.feed), v = Math.max(0, Math.min(most, s > 0 ? Math.floor(U.put[f]) + 1 : Math.ceil(U.put[f]) - 1));
    U.put = { ...U.put, [f]: Math.round(v * 10) / 10 }; raiseTry(); return raiseDraw();
  }
  if (ds.raiseLook) { const [x, y] = ds.raiseLook.split(',').map(Number); follow = false; directed = null; fly3D(x, y, false, 62, false, raiseEye(x, y, 62, x, y)); return; }
  if (ds.raiseUse) { const [bid, a, to, com] = ds.raiseUse.split('|'); return raiseSend({ op: 'use', bid, act: a, ...(to && { to: +to }), ...(com && { common: true }) }, t.querySelector('b').textContent.toLowerCase()); }
  if (act === 'toggle') return raiseOpen(!U.open);
  if (act === 'close') return raiseOpen(false);
  if (act === 'back') { raiseLeave(); U.key = ''; raiseDraw(); if (typeof focusHeroYard === 'function') focusHeroYard({ force: true }); return; }
  if (act === 'turn') return raiseTurn();
  if (act === 'put') { if (!U.ok || !U.ok.ok) return; const k = U.k, at = U.at, spot = { x: at.x, y: at.y, ang: Math.round(at.angle * 1000) / 1000 }, folk = !!U.voice, P = U.put, row = U.common === 'business' && raiseBiz().find(r => r.kind === k), name = RAISE_NAME[k] || (SIM.BUILD_KINDS[k] || {}).word || k;
    const ok = row ? await raiseSend({ op: 'found', kind: k, ...(row.price != null && { price: row.price }), ...spot }, `своё дело: ${name}`, 'business') : await raiseSend({ op: 'start', k, ...(U.common && { common: true }), ...spot, ...(folk && P.logs && { logs: P.logs }), ...(folk && P.grain && { grain: P.grain }) }, `${folk ? 'предложить деревне' : 'поставить'}: ${name}`); if (ok) { raiseLeave(); U.open = false; raiseDraw(); } return; }
  if (act === 'look') { const st = S.hero.raise && S.hero.raise.site; if (st) { follow = false; directed = null; fly3D(st.x, st.y, false, 62); } return; }
  if (act === 'hire' || act === 'call') return raiseSend({ op: act }, act === 'call' ? 'созвать толоку' : 'нанять помощника');
  if (act === 'drop') return raiseSend({ op: 'stop', common: true }, V0Folk() ? 'взять слово назад' : 'отменить стройку');
  if (act === 'stop') return raiseSend({ op: 'stop' }, 'бросить стройку');
});
const V0Folk = () => !!(S && S.hero && S.hero.build && S.hero.build.folk);
const RAISE_NAME = { swing: 'качели', well: 'колодец', bath: 'баня', larder: 'амбар', field: 'новое поле' };
// «Моё дело» and the council name what the village waits for: from there the way leads here, to the map. The council's
// answer goes on by itself (58-roles takes it as «править»), and the sheet opens when its card has closed.
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-hero-cmd^="place:"],[data-hero-cmd^="shop:"],[data-ask-opt$=":build"]'); if (!t || t.disabled || !S || !heroOn()) return;
  if (t.dataset.heroCmd) { ev.stopPropagation(); ev.preventDefault(); const [how, k] = t.dataset.heroCmd.split(':'); raiseGoTo(k, how === 'shop'); return; }
  const x = choiceAsks().find(y => y.id === +t.dataset.askOpt.split(':')[0]), id = x && x.id, k = x && x.wait; if (!k) return;
  let n = 0; const run = setInterval(() => { if (++n > 80 || !S || !heroOn()) return clearInterval(run); if (CHOICE.sent.has(id) && $('focus').hidden) { clearInterval(run); raiseGoTo(k); } }, 100);
}, true);
function raiseGoTo(k, shop = false) {
  const V = raiseSeen(), x = shop ? raiseBiz().find(r => r.kind === k) : V && V.common && V.common.kinds.find(y => y.k === k); RAISE_UI.tab = shop ? 'biz' : 'common'; RAISE_UI.seenTab = 1;
  if (!$('focus').hidden) { $('focus').hidden = true; if (typeof CHOICE !== 'undefined') CHOICE.open = null; }
  raiseOpen(true); if (x && !x.no) raiseEnter(k, shop ? 'business' : true);
}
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
  const K = U.ok && U.ok.line ? [1, 1] : (SIM.BUILD_KINDS[U.k] || { fp: [22, 18] }).fp, A = K[0] / 2 + 0.5, F = K[1] / 2 + 0.5, c = Math.cos(U.at.angle), s = Math.sin(U.at.angle), P = [], I = [], n = 6;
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
    raiseGhost3D(now); const c = U.ok; U.tag.hidden = !c; if (c) { const t = c.ok ? U.voice ? U.voice.pass ? 'Согласятся' : 'Откажут' : 'Можно' : c.why[0].toUpperCase() + c.why.slice(1); if (U.tag.textContent !== t) U.tag.textContent = t; U.tag.classList.toggle('is-no', !c.ok || !!(U.voice && !U.voice.pass)); raiseAtScreen(U.tag, U.at.x, U.at.y, 9); }
  }
  // what came of the order: said over the place itself
  if (U.wait) { const r = S && S.intentResults && S.intentResults[U.wait]; if (r) { U.wait = null; U.viewK = ''; const x = r.result || {}, a = heroA(), t = x.ok ? x.said : x.why ? `Не вышло: ${x.why}` : ''; if (t) { U.last = t; U.said = { x: x.x ?? (a && a.x), y: x.y ?? (a && a.y), till: now + Math.max(6500, t.length * 95) }; U.say.textContent = t; U.say.hidden = false; U.say.classList.toggle('is-no', !x.ok); if (!d3) campNote(`<em>Своими руками</em><p>${esc(t)}</p>`); } raiseDraw(); } }
  if (U.said) { if (now > U.said.till || !d3) { U.said = null; U.say.hidden = true; } else if (!raiseAtScreen(U.say, U.said.x, U.said.y, 10)) { U.say.style.visibility = ''; U.say.style.left = '50%'; U.say.style.top = '26%'; } if (U.said && innerWidth <= 900) { const b = document.getElementById('campAim'), h = U.say.offsetHeight + 8, low = b && b.getClientRects().length ? b.getBoundingClientRect().bottom - plate.getBoundingClientRect().top + h : h; if (parseFloat(U.say.style.top) < low || U.say.style.top === '26%') U.say.style.top = `${Math.round(low)}px`; U.say.style.left = '50%'; } } // on a phone the words stand under «Моё дело», not behind it
}
requestAnimationFrame(raiseFrame);
setInterval(raiseDraw, 250);
window.__labRaise = { view: () => raiseSeen(), fresh: () => { RAISE_UI.viewK = RAISE_UI.bizK = ''; raiseDraw(); }, builds: () => S._g.get(heroA().group).builds.map(b => ({ k: b.kind, x: b.x, y: b.y, a: b.angle || 0, w: b.footprint?.width || 8, common: b.owner?.type !== 'family' })), state: () => ({ open: RAISE_UI.open, k: RAISE_UI.k, at: RAISE_UI.at, ok: RAISE_UI.ok, said: RAISE_UI.last || null, site: !!RAISE_UI.site, seats: RAISE_UI.seats.size }), voice: () => RAISE_UI.voice, put: p => { RAISE_UI.put = { logs: 0, grain: 0, ...p }; raiseTry(); raiseDraw(); }, go: raiseGoTo, tabs: () => raiseTabs(raiseSeen()).map(t => t[1]), open: raiseOpen, enter: raiseEnter, tab: k => { RAISE_UI.tab = k; raiseDraw(); }, move: (x, y, angle) => { RAISE_UI.at = { x, y, angle: angle ?? RAISE_UI.at.angle }; raiseTry(); raiseDraw(); } };
