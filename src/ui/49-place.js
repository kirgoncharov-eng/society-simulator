/* ---------- Где встанет: the place of a building that waits (движок — src/engine/58-orders.js) ---------- */
// Where a building goes is chosen on the map itself (49-raise). A place chosen and not yet built on keeps a small pin
// with the building's name until the work begins, for the chief's orders and for what a villager proposed alike.
const PLACE = { box: null, pins: new Map() };
function placePinsWanted() {
  if (!S || !heroOn() || typeof SIM.heroOrders !== 'function') return [];
  const v = SIM.heroOrders(S), out = [];
  for (const O of v ? v.open : []) if (O.k === 'build' && O.at && O.st === 'wait') out.push({ key: `o${O.n}`, x: O.at.x, y: O.at.y, title: `Здесь поставят: ${O.what} — ${O.why}`, label: O.what });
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
      el = document.createElement('div'); el.className = 'place-pin chosen';
      el.innerHTML = `<b>⌂</b><span>${esc(w.label)}</span>`;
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
