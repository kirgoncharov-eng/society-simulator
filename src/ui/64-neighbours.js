/* ---------- Срез «Одна осень в деревне»: соседи замечают героя ---------- */
// Только показ. Когда герой кампании проходит рядом, житель на улице поворачивает к нему голову. Дальше — по тому,
// кто ему герой: родня и друзья здороваются первыми, незнакомый кивает, недруг отворачивается. Слова выбираются
// по хэшу от людей и дня, без S.rng, мир от этого не меняется.
const NB = { at: 0, look: new Map(), pair: new Map(), met: new Map(), day: -1, el: null, who: null, until: 0 };
const NB_SEE = 9;        // с такого расстояния житель замечает героя
const NB_TALK = 6;       // а с такого заговаривает
const NB_LOOK_MS = 3200; // сколько держит взгляд
const NB_SAY_MS = 3600;  // сколько висит приветствие
const NB_PAIR = 4.2;     // двое стоящих рядом знакомых поворачиваются друг к другу
const NB_AROUND = 90;    // пары ищем только вокруг того, на что смотрит камера

const nbHash = (a, b, c) => { let n = (a * 374761393 + b * 668265263 + c * 1442695041) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const nbPick = (list, a, b) => list[Math.floor(nbHash(a, b, S.tick) * list.length) % list.length];

// who the hero is to this villager: 'kin', 'friend', 'foe' or 'stranger'
function nbBond(a, h) {
  if (a.spouse === h.id || h.spouse === a.id || a.mother === h.id || a.father === h.id || h.mother === a.id || h.father === a.id) return 'kin';
  const v = a.trust ? a.trust[h.id] : undefined;
  if (v === undefined) return 'stranger';
  return v > 0.3 ? 'friend' : v < -0.1 ? 'foe' : 'stranger';
}
function nbGreeting(a, h, bond) {
  const n = h.name, she = h.sex === 'f';
  if (bond === 'kin') {
    if (a.spouse === h.id) return nbPick(['Вот и ты. Я уж ждала.', 'Ты где пропадал?', 'Пришёл? Садись, поешь.'].map(t => a.sex === 'f' ? t : t.replace('ждала', 'ждал')).map(t => she ? t.replace('пропадал', 'пропадала').replace('Пришёл', 'Пришла') : t), a.id, h.id);
    if (h.mother === a.id || h.father === a.id) return nbPick(['Иди-ка сюда, дитя.', `Вот и ты, ${n}.`], a.id, h.id);
    const p = she ? 'Мама' : 'Тятя';
    return a.age < 14 ? nbPick([`${p}!`, `${p}, смотри!`], a.id, h.id) : nbPick([`${p}, здравствуй.`, `Здравствуй, ${p.toLowerCase()}.`], a.id, h.id);
  }
  if (bond === 'friend') return nbPick([`Здравствуй, ${n}!`, `А, ${n}! Как ты?`, `Доброго дня, ${n}.`, `${n}, заходи вечером.`], a.id, h.id);
  if (bond === 'stranger') return nbHash(a.id, h.id, S.tick + 7) < 0.5 ? nbPick(['День добрый.', 'Здравствуй.', 'Бог в помощь.'], a.id, h.id) : null;
  return null; // a foe says nothing
}

function nbBubble(a, text) {
  if (!NB.el) {
    NB.el = document.createElement('div');
    NB.el.className = 'say-bubble nb-hello';
    plate.appendChild(NB.el);
  }
  NB.el.innerHTML = `<b>${esc(a.name)}</b><span>${esc(text)}</span>`;
  NB.el.hidden = false;
  NB.el.style.visibility = 'hidden'; // placed on the next frame
  NB.who = a.id; NB.until = performance.now() + NB_SAY_MS;
}

// a few times a second: who near the hero notices him
function neighboursNotice(now) {
  if (typeof STR !== 'undefined' && STR.on) return; // the walk looks after it itself (49-stroll)
  if (now - NB.at < 250) return;
  NB.at = now;
  const on = typeof heroOn === 'function' && heroOn() && dayWatch && V3.on && V3.actors;
  if (!on) { NB.look.clear(); NB.pair.clear(); return; }
  if (NB.day !== S.tick) { NB.met.clear(); NB.day = S.tick; }
  neighboursPair(now);
  const h = heroA(), ha = V3.actors.get(h.id);
  if (!ha || ha.hidden) return;
  for (const [id, act] of V3.actors) {
    if (id === h.id || act.hidden || now - act.lastSeen > 500) continue;
    const d = Math.hypot(act.x - ha.x, act.z - ha.z);
    if (d > NB_SEE) continue;
    const a = S._a.get(id);
    if (!a || a.age < 4) continue;
    const bond = nbBond(a, h);
    NB.look.set(id, { x: ha.x, z: ha.z, away: bond === 'foe', until: now + NB_LOOK_MS });
    if (d <= NB_TALK && !NB.met.has(id) && (NB.who == null || now > NB.until)) {
      NB.met.set(id, now);
      const line = nbGreeting(a, h, bond);
      if (line && !(SAY.id != null && now < SAY.until)) nbBubble(a, line);
    }
  }
}

// two acquaintances standing close turn to each other, as if talking; nearest such neighbour wins
const nbKnows = (a, b) => a.spouse === b.id || a.mother === b.id || a.father === b.id || b.mother === a.id || b.father === a.id || (a.trust && a.trust[b.id] > 0.1);
function neighboursPair(now) {
  NB.pair.clear();
  const c = V3.ctl && V3.ctl.target;
  if (!c) return;
  const still = [];
  for (const [id, act] of V3.actors) {
    if (act.hidden || act.walkMix > 0.12 || now - act.lastSeen > 500) continue;
    if (Math.abs(act.x - c.x) > NB_AROUND || Math.abs(act.z - c.z) > NB_AROUND) continue;
    const a = S._a.get(id);
    if (a && a.age >= 12) still.push([a, act]);
  }
  for (let i = 0; i < still.length; i++) {
    const [a, act] = still[i];
    let best = null, bd = NB_PAIR;
    for (let j = 0; j < still.length; j++) {
      if (i === j) continue;
      const [b, bct] = still[j], d = Math.hypot(bct.x - act.x, bct.z - act.z);
      if (d < bd && d > 0.6 && (nbKnows(a, b) || nbKnows(b, a))) { bd = d; best = bct; }
    }
    if (best) NB.pair.set(a.id, { x: best.x, z: best.z });
  }
}

// called from the villager step (61-actors3d): a standing villager turns to the hero, a foe turns away
function neighbourLook3D(a, act, dt, moving) {
  let l = NB.look.get(a.id);
  if (l && performance.now() > l.until) { NB.look.delete(a.id); l = null; }
  if (!l) l = NB.pair.get(a.id);
  if (!l || moving) return;
  let yaw = Math.atan2(l.x - act.x, l.z - act.z);
  if (l.away) yaw += Math.PI;
  act.yaw = lerpAngle3D(act.yaw, yaw, 1 - Math.exp(-dt * 8));
}

function placeNeighbourBubble(now) {
  requestAnimationFrame(placeNeighbourBubble);
  neighboursNotice(now);
  const el = NB.el;
  if (!el || el.hidden) return;
  const act = NB.who != null && V3.on && V3.actors && V3.actors.get(NB.who);
  if (!act || act.hidden || performance.now() > NB.until || (SAY.id != null && performance.now() < SAY.until)) { el.hidden = true; return; }
  const v = new THREE.Vector3(act.x, Math.max(0, gh(act.x, act.z)) + headLift3D(7.5), act.z).project(V3.cam);
  if (v.z > 1) { el.style.visibility = 'hidden'; return; }
  const sx = (v.x + 1) / 2 * plate.clientWidth, sy = (1 - v.y) / 2 * plate.clientHeight, w = el.offsetWidth, h = el.offsetHeight;
  el.style.visibility = '';
  el.style.left = `${Math.round(Math.max(8, Math.min(plate.clientWidth - w - 8, sx - w / 2)))}px`;
  el.style.top = `${Math.round(Math.max(8, sy - h - 12))}px`;
}
requestAnimationFrame(placeNeighbourBubble);
