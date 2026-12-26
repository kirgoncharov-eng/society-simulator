/* ---------- Что случилось в деревне — на месте, где случилось ---------- */
// Камера кампании живёт у двора (29-hero-view.js), а жизнь соседей шла молча: дни летят, и игрок не замечает, что за
// плетнём родился ребёнок или умер старик. Над избой на несколько секунд встаёт короткая надпись. Всё берётся из
// самого мира: сравниваются вчерашняя и сегодняшняя деревня героя. Только показ: S и S.rng здесь не меняются.
const VM_LIFE = 5200, VM_MAX = 3;
const VM = { world: null, tick: -1, was: null, list: [], el: null, n: 0 };
const VM_ICON = {
  words: '<path d="M2.2 3.2h11.600v7.400H7.400L4.400 13.400v-2.800H2.200zM5 6h6M5 8.200h4"/>',
  sea: '<path d="M2 10.2h12l-2 3H4z"/><path d="M8 2v7.2M8 2.6l4.4 5.6H8"/>',
  birth: '<path d="M2.5 8.5h11M4 8.5c0 3 1.8 4.6 4 4.6s4-1.6 4-4.6M3 13.6h10"/><circle cx="8" cy="5.2" r="2"/>',
  death: '<path d="M8 2.2c1.6 2 1.9 3 0 4.4-1.9-1.4-1.6-2.4 0-4.4zM6.3 7.6h3.4v6H6.3zM4.4 13.6h7.2"/>',
  wedding: '<circle cx="6" cy="9" r="3.4"/><circle cx="10" cy="9" r="3.4"/>',
  home: '<path d="M2 8l6-5 6 5M3.8 7v6.4h8.4V7M6.8 13.4V9.6h2.4v3.8"/>',
  feast: '<path d="M8 14V5M8 5c-2-.2-2.8-1.4-2.6-3C7 2.2 8 3 8 5zM8 5c2-.2 2.8-1.4 2.6-3C9 2.2 8 3 8 5zM8 9c-2-.2-3-1.4-2.8-3M8 9c2-.2 3-1.4 2.8-3M8 12.4c-2-.2-3-1.4-2.8-3M8 12.4c2-.2 3-1.4 2.8-3"/>',
  court: '<path d="M8 2.5v11M4.5 13.5h7M3 4.6h10M3 4.6L1.6 9h2.8zM13 4.6L11.6 9h2.8z"/>',
  come: '<path d="M2 8h8M7 4.8L10.2 8 7 11.2M13 3v10"/>',
  leave: '<path d="M3 3v10M6 8h8M11 4.8L14 8l-3 3.2"/>'
};
const VM_RANK = { death: 0, wedding: 1, birth: 2, leave: 3, come: 4, home: 5, court: 6, feast: 7, words: 8 };
const VM_HOUSE = { hut: 'Новая землянка', house: 'Новая изба', long: 'Новый длинный дом', hall: 'Новые хоромы' };
const VM_BUILD = { swing: 'Готовы качели', larder: 'Готов амбар на сваях', granary: 'Готов амбар', well: 'Готов колодец', workshop: 'Готова мастерская', smithy: 'Готова кузня', shrine: 'Готово святилище', bridge: 'Готов мост',
  palisade: 'Готов частокол', pier: 'Готова пристань', kiln: 'Готова гончарная печь', saltern: 'Готова солеварня', bloomery: 'Готов горн', haybarn: 'Готов сенник', mill: 'Готова мельница', bath: 'Готова баня' };

// he, she: what the village says of those who did not die at home
const VM_LOST = { emigr: ['уплыл за море', 'уплыла за море'], lostAtSea: ['не вернулся с моря', 'не вернулась с моря'], drown: ['утонул', 'утонула'], war: ['погиб в бою', 'погибла в бою'], killed: ['убит', 'убита'] };
const vmCase = (p, padezh) => SIM.nameCase({ name: p.name, sex: p.sex }, padezh);
const vmYears = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'год' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 'года' : 'лет'}`;
// yesterday's village: who lived in it, where, what stood
function vmLook(W0, g) {
  const homes = new Map((g.houses || []).filter(h => !h.ruined).map(h => [h.id, h])), people = new Map();
  for (const id of g.members) {
    const a = W0._a.get(id); if (!a) continue;
    const h = homes.get(a.house) || g.home;
    people.set(id, { id, name: a.name, sex: a.sex, age: a.age, spouse: a.spouse, x: h.x, y: h.y });
  }
  const kids = new Map(); for (const k of W0.kids || []) if (k.g === g.id) kids.set(`${k.t}/${k.mo}`, k);
  const up = b => { const k = normalizeBuildState(b); return k === 'standing' || k === 'worn'; }, far = SIM.farOf(W0);
  return { g: g.id, people, kids, homes: new Map([...homes].filter(e => up(e[1]))), builds: new Map((g.builds || []).filter(up).map(b => [b.id ?? `${b.kind}/${Math.round(b.x)}/${Math.round(b.y)}`, b])),
    words: new Set(far ? Object.keys(far.lang.words) : []), far, ev: W0.evId || 0, tick: W0.tick };
}
// what has changed since then, in the words of a neighbour
function vmChanges(W0, was, now, me) {
  const out = [], add = (k, text, at, id, low = 0) => out.push({ k, text, x: at.x, y: at.y, id: id || null, low });
  const wed = new Set();
  for (const [id, p] of now.people) {
    const q = was.people.get(id), s = p.spouse && W0._a.get(p.spouse);
    if (!q || !s || q.spouse === p.spouse || wed.has(s.id)) continue;
    wed.add(id); wed.add(s.id);
    const o = id === me ? s : s.id === me ? p : null;
    add('wedding', o ? `Ваша свадьба: ${o.name}` : `Свадьба: ${p.name} и ${s.name}`, p, id);
  }
  for (const [id, p] of was.people) {
    if (now.people.has(id)) continue;
    const a = W0._a.get(id);
    if (a) {
      const g = a.group && W0._g.get(a.group);
      if (!wed.has(id)) add('leave', `${p.name} ${p.sex === 'f' ? 'ушла' : 'ушёл'}${g && g.home ? ` в «${g.name}»` : ' из деревни'}`, p, id);
    } else {
      const why = W0.shades && W0.shades[id] && W0.shades[id].why, how = VM_LOST[why], f = p.sex === 'f' ? 1 : 0;
      add(why === 'emigr' ? 'leave' : 'death', how ? `${p.name} ${how[f]}` : `${f ? 'Умерла' : 'Умер'} ${p.name}, ${vmYears(Math.floor(p.age))}`, p, null);
    }
  }
  for (const [key, k] of was.kids) { // a child that is gone and has not grown up; the hero's own has a scene of its own
    if (now.kids.has(key) || (now.tick - k.t) / 360 >= 14.9 || k.mo === me || k.fa === me || (W0.kids || []).some(o => o.t === k.t && o.mo === k.mo)) continue;
    const mo = now.people.get(k.mo) || now.people.get(k.fa);
    if (mo) { add('death', `У ${vmCase(mo, 'genitive')} ${k.sex === 'f' ? 'умерла дочь' : 'умер сын'}`, mo, mo.id); out[out.length - 1].kid = true; }
  }
  for (const [key, k] of now.kids) {
    if (was.kids.has(key) || k.t <= was.tick - 1) continue;
    const mo = now.people.get(k.mo) || now.people.get(k.fa); if (!mo) continue;
    add('birth', `${k.mo === me || k.fa === me ? 'У вас' : `У ${vmCase(mo, 'genitive')}`} ${k.sex === 'f' ? 'родилась дочь' : 'родился сын'}`, mo, mo.id);
  }
  const strangers = [...now.people.values()].filter(p => !was.people.has(p.id) && !wed.has(p.id) && p.age >= 16);
  if (strangers.length > 2) add('come', `Пришли переселенцы, ${strangers.length} ${strangers.length < 5 ? 'человека' : 'человек'}`, strangers[0]);
  for (const [id, p] of now.people) {
    if (was.people.has(id) || wed.has(id) || (strangers.length > 2 && p.age >= 16)) continue;
    if (p.age < 16) add('come', `${p.name} ${p.sex === 'f' ? 'выросла' : 'вырос'}: теперь за ${p.sex === 'f' ? 'взрослую' : 'взрослого'}`, p, id);
    else add('come', `В деревне ${p.sex === 'f' ? 'новая соседка' : 'новый сосед'}: ${p.name}`, p, id);
  }
  for (const [id, h] of now.homes) if (!was.homes.has(id) && VM_HOUSE[h.kind]) {
    const o = now.people.get(h.owner) || now.people.get(h.forH);
    add('home', o ? (o.id === me ? 'Ваша изба готова' : `${VM_HOUSE[h.kind]}: ${o.name}`) : VM_HOUSE[h.kind], h, o && o.id);
  }
  for (const [id, b] of now.builds) if (!was.builds.has(id) && VM_BUILD[b.kind]) add('home', VM_BUILD[b.kind], b);
  { // the one whom the sea has brought teaches a word (58-tongue)
    const L = [...now.words].filter(w => !was.words.has(w)), p = L.length === 1 && now.far && now.far.cast && now.people.get(now.far.cast.here); if (p) add('words', `${p.name} учит вас: «${SIM.farWord(now.far.lang, L[0])}» — ${L[0]}`, p, p.id);
  }
  for (const e of W0.events || []) {
    if (e.id <= was.ev || e.x == null || !(e.gs || []).includes(now.g)) continue;
    if (e.type === 'case' && (e.who || []).length > 1) {
      const [p, q] = e.who.map(i => now.people.get(i)); if (p && q) add('court', `Судятся ${p.name} и ${q.name}`, e, p.id);
    } else if (e.rite === 'feast') add('feast', 'Праздник урожая', e);
  }
  return out;
}
function vmStep(W0, now) {
  const a = W0.hero && !W0.hero.dead && W0._a.get(W0.hero.id), g = a && a.group && W0._g.get(a.group);
  if (!g || !g.home) { VM.was = null; VM.tick = W0.tick; VM.world = W0.seed; return; }
  const look = vmLook(W0, g), was = VM.was, same = was && VM.world === W0.seed && was.g === g.id && W0.tick >= was.tick && W0.tick - was.tick <= 12;
  VM.world = W0.seed; VM.tick = W0.tick; VM.was = look;
  if (!same) { VM.list = []; return; }
  const fresh = nearNotices(W0, vmChanges(W0, was, look, a.id)).sort((p, q) => VM_RANK[p.k] - VM_RANK[q.k]).slice(0, VM_MAX);
  for (const m of fresh) VM.list.push({ ...m, key: ++VM.n, born: now });
  while (VM.list.length > VM_MAX) VM.list.shift();
}
// each frame of the 3D village: the notices stand over their places
function villageMoments(W0, now) {
  let el = VM.el;
  const on = typeof heroOn === 'function' && heroOn() && !dayWatch && !(typeof STG !== 'undefined' && STG.on) && !WTN.on && effectiveMode === 'days';
  if (!on) { if (el && !el.hidden) { el.hidden = true; el.textContent = ''; } VM.was = null; VM.list = []; nearClear(); return; }
  if (VM.tick !== W0.tick || VM.world !== W0.seed) vmStep(W0, now);
  const near = nearTags(W0);
  if (!VM.list.length && !near.length) { if (el && el.firstChild) el.textContent = ''; return; }
  if (!el) { el = VM.el = document.createElement('div'); el.className = 'vm-box'; el.setAttribute('aria-hidden', 'true'); $('dayScenePins').before(el); }
  el.hidden = false;
  const w = plate.clientWidth, h = plate.clientHeight, v = VM.v || (VM.v = new THREE.Vector3()), taken = [];
  VM.list = VM.list.filter(m => now - m.born < VM_LIFE || (!playing && now - m.born < VM_LIFE * 3));
  for (const m of near.concat(VM.list)) {
    let n = m.node;
    if (!n) {
      n = m.node = document.createElement(m.id && W0._a.has(m.id) ? 'button' : 'span'); n.className = `vm-tag is-${m.k}`;
      if (n.type !== undefined) { n.type = 'button'; n.dataset.dsVillager = m.id; n.tabIndex = -1; }
      n.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${VM_ICON[m.k]}</svg><span>${esc(m.text)}</span>`; el.appendChild(n);
      m.w = n.offsetWidth;
      m.dodge = [...document.querySelectorAll('#dayScenePins:not([hidden])>*')].map(p => p.getBoundingClientRect());
    }
    v.set(m.x, Math.max(0, gh(m.x, m.y)) + 15, m.y).project(V3.cam);
    const off = v.z > 1 || Math.abs(v.x) > 1.12 || v.y < -1.1 || v.y > 1.25;
    if (off && m.near) nearEdge(v); // a place to go to is never lost: beyond the frame its notice stands at the edge
    n.hidden = off && !m.near; if (n.hidden) continue;
    const half = m.w / 2 + 10, x = Math.max(half, Math.min(w - half, (v.x + 1) / 2 * w)); let y = Math.max(104, Math.min(h - 150, (1 - v.y) / 2 * h));
    for (let t = 0; t < 5; t++) { const r = [...(m.dodge || []), ...taken].find(r => x - half < r.right && x + half > r.left && y - 32 < r.bottom && y > r.top); if (!r) break; y = r.top - 6 > 104 ? r.top - 6 : r.bottom + 36; }
    taken.push({ left: x - half, right: x + half, top: y - 32, bottom: y });
    n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    if (!m.near) n.classList.toggle('is-out', now - m.born > VM_LIFE - 500);
  }
  for (const n of [...el.children]) if (!VM.list.some(m => m.node === n)) n.remove();
}
