/* ---------- КМ9.2 Место выбирает игрок: места стройки на карте (движок — src/engine/58-place.js) ---------- */
// While the question «where to build?» is open, its places stand on the map as numbered pins (2D and 3D alike); a pin
// is an answer, like the button in the card. A place chosen and not yet built on keeps a small pin with the building's
// name until the work begins.
const PLACE = { box: null, pins: new Map() };
function placePinsWanted() {
  const out = [];
  if (!S || !heroOn()) return out;
  const x = choiceAsks().find(y => y.k === 'place' && !(typeof CHOICE !== 'undefined' && CHOICE.sent.has(y.id)));
  if (x) for (const s of x.spots || []) {
    const o = x.opts.find(p => p[0] === s.opt) || [];
    out.push({ key: `${x.id}:${s.opt}`, x: s.x, y: s.y, n: s.n, title: `${o[1] || ''} — ${o[2] || ''}`, ask: `${x.id}:${s.opt}` });
  }
  const v = typeof SIM.heroOrders === 'function' ? SIM.heroOrders(S) : null;
  for (const O of v ? v.open : []) if (O.k === 'build' && O.at && O.st === 'wait') out.push({ key: `o${O.n}`, x: O.at.x, y: O.at.y, n: '⌂', title: `Здесь поставят: ${O.what} — ${O.why}`, label: O.what });
  return out;
}
function placePinsFrame() {
  requestAnimationFrame(placePinsFrame);
  const want = placePinsWanted();
  if (!want.length && !PLACE.pins.size) return;
  if (!PLACE.box) { PLACE.box = document.createElement('div'); PLACE.box.className = 'place-pins'; plate.appendChild(PLACE.box); }
  const keep = new Set(want.map(w => w.key));
  for (const [k, el] of PLACE.pins) if (!keep.has(k)) { el.remove(); PLACE.pins.delete(k); }
  for (const w of want) {
    let el = PLACE.pins.get(w.key);
    if (!el) {
      el = document.createElement(w.ask ? 'button' : 'div');
      el.className = w.ask ? 'place-pin ask' : 'place-pin chosen';
      if (w.ask) { el.type = 'button'; el.dataset.askOpt = w.ask; }
      el.innerHTML = `<b>${esc(String(w.n))}</b>${w.label ? `<span>${esc(w.label)}</span>` : ''}`;
      el.title = w.title;
      PLACE.box.appendChild(el); PLACE.pins.set(w.key, el);
    }
    let sx, sy;
    if (V3.on && V3.cam) {
      const v = new THREE.Vector3(w.x, Math.max(0, gh(w.x, w.y)) + 6, w.y).project(V3.cam);
      if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { el.style.visibility = 'hidden'; continue; }
      sx = (v.x + 1) / 2 * plate.clientWidth; sy = (1 - v.y) / 2 * plate.clientHeight;
    } else {
      const r = cv.getBoundingClientRect(), k = cv.width / Math.max(1, r.width);
      sx = (w.x * T.k + T.ox) / k; sy = (w.y * T.k + T.oy) / k;
    }
    el.style.visibility = '';
    el.style.left = `${Math.round(sx)}px`; el.style.top = `${Math.round(sy)}px`;
  }
}
requestAnimationFrame(placePinsFrame);
// the camera goes to the places (a little left of them: the card stands on the right)
function placeLook(x) {
  const sp = x.spots || []; if (!sp.length) return;
  const mx = sp.reduce((s, p) => s + p.x, 0) / sp.length, my = sp.reduce((s, p) => s + p.y, 0) / sp.length;
  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  const z = 2.6; vt = { x: mx + 60 / z, y: my + 40 / z, z }; if (!V3.on) $('camZoom').value = Math.round(100 * Math.log(z) / Math.log(5));
  fly3D(mx + 40, my, 0, 300);
}
