/* ---------- Срез «Одна осень в деревне»: герой ходит сам ---------- */
// Только показ. В кампании, пока смотрят живой день в 3D, игрок ведёт героя щелчком по земле, а камера держится у него.
// Движок об этом не знает: план дня героя считается как прежде, его дела по-прежнему идут через очередь дня
// (карточка соседа → heroOrder). Ни S, ни S.rng здесь не меняются.
// Щелчок по земле — идти туда. По избе — дойти до её порога; если герой уже у порога, открыть карточку избы.
// По человеку — подойти к нему и открыть его карточку. Shift-щелчок — смотреть, не двигаясь (как раньше).
// Повёл героя — он твой до конца суток; с новым днём он снова живёт по своему плану, пока ты его не позовёшь.
const HW = { id: null, seed: null, led: false, day: -1, x: 0, y: 0, tx: null, ty: null, near: null,
  walking: false, follow: false, zoomOnce: false, last: 0, mark: null, framed: null, iso: 0 };
const HW_PACE = 6;      // единиц карты в секунду: человек ростом ~4 единицы идёт обычным шагом
const HW_STOP = 0.7;    // ближе этого — пришёл
const HW_NEAR = 5.5;    // на таком расстоянии останавливается перед человеком
const HW_DOOR = 12;     // ближе этого к избе — уже у порога
const HW_VIEW = 130;    // расстояние камеры, когда игрок впервые повёл героя (двор и соседи в кадре)
// С2: войдя в кампанию, камера встаёт у двора героя под изометрическим углом (с юго-востока, 55° от отвеса)
const HW_ISO = { x: 0.579, y: 0.574, z: 0.579 };
const HW_ISO_MS = 1400;

function heroWalkReady() {
  return typeof heroOn === 'function' && heroOn() && dayWatch && V3.on && V3.ready;
}
function heroWalkPlanOwned() {
  return (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.ownsMapWalk && DAY_SCENE.ownsMapWalk())
    || (typeof SIM !== 'undefined' && typeof SIM.orderDayWork === 'function');
}
function heroWalkLed(id) { return !heroWalkPlanOwned() && HW.led && HW.id === id && heroWalkReady(); }
function heroWalkReset() {
  HW.led = false; HW.tx = HW.ty = null; HW.near = null; HW.walking = false; HW.follow = false;
  if (HW.mark) HW.mark.visible = false;
}

function heroWalkMark() {
  if (HW.mark || !V3.scene || typeof THREE === 'undefined') return HW.mark;
  const geo = new THREE.RingGeometry(1.1, 1.6, 28);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0xf5eedc, transparent: true, opacity: 0.85, depthWrite: false });
  HW.mark = new THREE.Mesh(geo, mat);
  HW.mark.renderOrder = 5;
  HW.mark.visible = false;
  V3.scene.add(HW.mark);
  return HW.mark;
}

// Where the hero stands now: the smooth 3D actor if it exists, otherwise the computed position
function heroWalkFrom(id) {
  const act = V3.actors && V3.actors.get(id);
  if (act && !act.hidden) return { x: act.x, y: act.z };
  const d = D.get(id);
  return d ? { x: d.x, y: d.y } : null;
}

// a click on the 3D map; true = the click is taken (no card opens)
function heroWalkClick(hitG, person, ev) {
  if (!heroWalkReady() || (ev && ev.shiftKey)) return false;
  // С1.2: when engine-planned dayWork owns movement, never move the figure off-plan;
  // inspecting a person or terrain stays an inspection until the player orders a day deed.
  if (heroWalkPlanOwned()) return false;
  if (typeof playing !== 'undefined' && !playing) return false;
  const id = S.hero.id;
  if (person) return false; // inspection never drags the hero off his daily plan
  if (!hitG) return false;
  if (!HW.led || HW.id !== id) {
    const from = heroWalkFrom(id);
    if (!from) return false;
    HW.id = id; HW.seed = S.seed; HW.x = from.x; HW.y = from.y; HW.zoomOnce = true;
  }
  HW.led = true; HW.day = S.tick; HW.follow = true; HW.near = null;
  if (person) {
    // walk up to him; his card opens at once, the talk itself stays a deed through the day queue
    const p = heroWalkFrom(person.id) || person;
    HW.tx = p.x; HW.ty = p.y; HW.near = person.id;
    return false;
  }
  const x = hitG.point.x, y = hitG.point.z;
  const hitH = typeof pickHouseAt === 'function' ? pickHouseAt(x, y) : null;
  const obs = hitH && V3.houseById && V3.houseById.get(`${hitH.gid}:${hitH.hid}`);
  if (obs) {
    const door = { x: 0, z: 0, yaw: 0 };
    houseDoorPoint3D(obs, id, door);
    if (Math.hypot(door.x - HW.x, door.z - HW.y) < HW_DOOR) { HW.tx = HW.ty = null; return false; }
    HW.tx = door.x; HW.ty = door.z;
    return true;
  }
  if (gh(x, y) < WATER_Y + 0.35) return true; // the sea: he stays on the shore
  HW.tx = x; HW.ty = y;
  return true;
}

// called every 3D frame before people are drawn: moves the led hero and writes his place into D
function heroWalkApply(now) {
  const dt = HW.last ? Math.min(0.1, Math.max(0, (now - HW.last) / 1000)) : 0;
  HW.last = now;
  heroWalkFrame(now); // С2: settle the camera at the hero's yard once
  if (heroWalkPlanOwned() || !heroWalkReady() || !HW.led || HW.id !== S.hero.id || HW.seed !== S.seed) {
    if (HW.led) heroWalkReset();
    return;
  }
  if (typeof playing !== 'undefined' && !playing) {
    HW.walking = false;
    return;
  }
  if (S.tick !== HW.day) { heroWalkReset(); return; } // a new day: he lives by his own plan again
  if (V3.dragging) HW.follow = false;                // the player looks around by himself
  if (HW.near != null) {
    const p = heroWalkFrom(HW.near);
    if (p) {
      const d = Math.hypot(p.x - HW.x, p.y - HW.y);
      if (d <= HW_NEAR) { HW.tx = HW.ty = null; HW.near = null; }
      else { HW.tx = p.x; HW.ty = p.y; }
    } else HW.near = null;
  }
  HW.walking = false;
  if (HW.tx != null && dt > 0) {
    const dx = HW.tx - HW.x, dy = HW.ty - HW.y, dist = Math.hypot(dx, dy);
    const stopAt = HW.near != null ? HW_NEAR : HW_STOP;
    if (dist <= stopAt) { HW.tx = HW.ty = null; }
    else {
      const step = Math.min(dist - stopAt * 0.5, HW_PACE * dt);
      let nx = HW.x + dx / dist * step, ny = HW.y + dy / dist * step;
      const out = { x: 0, z: 0 };
      if (typeof pushOutOfObstacles3D === 'function' && pushOutOfObstacles3D(nx, ny, 1.45, null, out)) { nx = out.x; ny = out.z; }
      if (gh(nx, ny) < WATER_Y + 0.35 || Math.hypot(nx - HW.x, ny - HW.y) < step * 0.05) {
        HW.tx = HW.ty = null; // water or a wall he cannot get round: he stops
      } else {
        HW.x = nx; HW.y = ny; HW.walking = true;
      }
    }
  }
  let p = D.get(HW.id);
  if (!p) { p = { x: HW.x, y: HW.y }; D.set(HW.id, p); }
  p.x = HW.x; p.y = HW.y;
  const mark = heroWalkMark();
  if (mark) {
    mark.visible = HW.tx != null && HW.near == null;
    if (mark.visible) mark.position.set(HW.tx, gh(HW.tx, HW.ty) + 0.25, HW.ty);
  }
}

// С2: once per hero, when the live day first shows in 3D, the camera settles at the hero's yard
function heroWalkYard() {
  const a = heroA(), g = a && a.group && S._g.get(a.group);
  const h = g && a.house && V3.houseById && V3.houseById.get(`${g.id}:${a.house}`);
  if (h && typeof houseDoorPoint3D === 'function') { const d = {}; houseDoorPoint3D(h, a.id, d); if (Number.isFinite(d.x)) return { x: d.x, y: d.z }; }
  const yt = typeof heroYardTarget === 'function' ? heroYardTarget(S) : null;
  if (yt) return { x: yt.x, y: yt.y };
  const act = a && V3.actors && V3.actors.get(a.id);
  return act ? { x: act.x, y: act.z } : (a && D.get(a.id)) || null;
}
function heroWalkFrame(now) {
  if (!heroWalkReady()) return;
  const key = `${S.seed}:${S.hero.id}`;
  if (HW.framed !== key && !(typeof directedCamera === 'function' && directedCamera())) {
    const at = heroWalkYard();
    if (!at) return;
    HW.framed = key; HW.iso = now + HW_ISO_MS;
    if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
    follow = false;
    V3.fly = { x: at.x, z: at.y, distance: HW_VIEW };
  }
  if (HW.iso && now < HW.iso && V3.fly && !V3.dragging) {
    // turn the view toward the isometric angle while flying in; the fly keeps the direction we leave it
    const tg = V3.ctl.target, pos = V3.cam.position, r = pos.distanceTo(tg), k = reduce ? 1 : 0.12;
    const o = pos.clone().sub(tg).divideScalar(r || 1);
    o.x += (HW_ISO.x - o.x) * k; o.y += (HW_ISO.y - o.y) * k; o.z += (HW_ISO.z - o.z) * k;
    pos.copy(o.normalize().multiplyScalar(r).add(tg));
  } else if (HW.iso) HW.iso = 0;
}

// the camera stays with the hero while the player leads him (dragging the map lets go until the next step)
function heroWalkPlace3D() {
  if (!HW.led || !HW.follow || !heroWalkReady()) return null;
  const act = V3.actors && V3.actors.get(HW.id);
  const at = act ? { x: act.x, y: act.z } : { x: HW.x, y: HW.y };
  if (HW.zoomOnce) {
    HW.zoomOnce = false;
    V3.fly = { x: at.x, z: at.y, distance: HW_VIEW };
    return null;
  }
  return at;
}
