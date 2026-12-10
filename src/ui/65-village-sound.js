/* ---------- Срез «Одна осень в деревне»: звук деревни (С6) ---------- */
// Только показ, без файлов и библиотек: весь звук собран Web Audio из шума и простых тонов.
// Включается галочкой «звук деревни» в меню «Показ» (браузер даёт звук только после действия игрока).
// Слышно то, что рядом с камерой: ветер и дождь по погоде, прибой у берега, птицы и вороны днём, сова ночью,
// стук топора у живущей деревни в рабочие часы и шаги героя, когда его ведут. Случайность здесь — Math.random:
// S и S.rng не трогаются, мир от звука не меняется.
const VS = { on: false, ctx: null, master: null, noise: null, bed: null, next: {}, at: 0, step: 0, water: 0, near: 0 };
const VS_KEY = 'isleborn.sound';

function vsNoiseBuffer(ctx) {
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
// a looping noise layer: noise → filter → gain → master
function vsLayer(type, freq, q) {
  const { ctx } = VS, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = VS.noise; src.loop = true; src.loopStart = Math.random();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.value = 0;
  src.connect(f); f.connect(g); g.connect(VS.master);
  src.start(0, Math.random() * 1.9);
  return { f, g };
}
function vsStart() {
  if (!VS.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    VS.ctx = new AC();
    VS.master = VS.ctx.createGain(); VS.master.gain.value = 0;
    VS.master.connect(VS.ctx.destination);
    VS.noise = vsNoiseBuffer(VS.ctx);
    VS.bed = {
      wind: vsLayer('bandpass', 420, 0.7),
      gust: vsLayer('bandpass', 900, 1.4),
      rain: vsLayer('highpass', 1600, 0.5),
      drum: vsLayer('lowpass', 260, 0.6),
      surf: vsLayer('lowpass', 520, 0.5)
    };
  }
  if (VS.ctx.state === 'suspended') VS.ctx.resume();
  return true;
}
const vsSet = (param, v, k = 0.6) => param.setTargetAtTime(v, VS.ctx.currentTime, k);

// one short sound through a panner, placed left or right of the listener
function vsVoice(pan, vol) {
  const { ctx } = VS, g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  g.gain.value = 0;
  if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(VS.master); } else g.connect(VS.master);
  return { g, vol, t: ctx.currentTime + 0.02 };
}
function vsChirp(pan) { // a small songbird: two to four quick rising whistles
  const v = vsVoice(pan, 0.05), n = 2 + Math.floor(Math.random() * 3), base = 2600 + Math.random() * 1400;
  for (let i = 0; i < n; i++) {
    const o = VS.ctx.createOscillator(), t = v.t + i * (0.11 + Math.random() * 0.05);
    o.type = 'sine';
    o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.07);
    o.connect(v.g); o.start(t); o.stop(t + 0.09);
    v.g.gain.setValueAtTime(0, t); v.g.gain.linearRampToValueAtTime(v.vol, t + 0.015); v.g.gain.linearRampToValueAtTime(0, t + 0.085);
  }
}
function vsCaw(pan) { // an autumn crow: two or three hoarse caws
  const v = vsVoice(pan, 0.045), n = 2 + Math.floor(Math.random() * 2), f = VS.ctx.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.8;
  for (let i = 0; i < n; i++) {
    const o = VS.ctx.createOscillator(), t = v.t + i * 0.42, hz = 560 + Math.random() * 60;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(hz, t); o.frequency.linearRampToValueAtTime(hz * 0.78, t + 0.26);
    o.connect(f); o.start(t); o.stop(t + 0.28);
    v.g.gain.setValueAtTime(0, t); v.g.gain.linearRampToValueAtTime(v.vol, t + 0.03); v.g.gain.linearRampToValueAtTime(0, t + 0.27);
  }
  f.connect(v.g);
}
function vsOwl(pan) { // a night owl: "hoo — hoo-hoo"
  const v = vsVoice(pan, 0.05);
  [[0, 0.42], [0.75, 0.22], [1.05, 0.38]].forEach(([dt, len]) => {
    const o = VS.ctx.createOscillator(), t = v.t + dt;
    o.type = 'sine';
    o.frequency.setValueAtTime(390, t); o.frequency.linearRampToValueAtTime(340, t + len);
    o.connect(v.g); o.start(t); o.stop(t + len + 0.05);
    v.g.gain.setValueAtTime(0, t); v.g.gain.linearRampToValueAtTime(v.vol, t + 0.08); v.g.gain.linearRampToValueAtTime(0, t + len);
  });
}
function vsKnock(pan, vol, t, low = 150, bright = 1100) { // a dull wooden knock: axe in a log, a step on earth
  const { ctx } = VS, v = vsVoice(pan, vol), src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), o = ctx.createOscillator();
  const at = t ?? v.t;
  src.buffer = VS.noise; f.type = 'lowpass'; f.frequency.value = bright;
  src.connect(f); f.connect(v.g); src.start(at, Math.random() * 1.8, 0.09);
  o.type = 'sine'; o.frequency.setValueAtTime(low, at); o.frequency.exponentialRampToValueAtTime(low * 0.55, at + 0.12);
  o.connect(v.g); o.start(at); o.stop(at + 0.14);
  v.g.gain.setValueAtTime(0, at); v.g.gain.linearRampToValueAtTime(v.vol, at + 0.006); v.g.gain.exponentialRampToValueAtTime(0.0008, at + 0.16);
}
function vsChops(pan) { // someone splitting wood: three to six blows a second apart
  const n = 3 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) vsKnock(pan, 0.11, VS.ctx.currentTime + 0.05 + i * (0.95 + Math.random() * 0.25), 170, 1500);
}

// left or right of the camera: screen-space x of a world point, from -1 to 1
function vsPan(x, z) {
  if (!V3.cam || typeof THREE === 'undefined') return 0;
  const v = new THREE.Vector3(x, 0, z).project(V3.cam);
  return Math.max(-1, Math.min(1, v.x));
}

// how much of the ground around the camera target is water (0..1), sampled on a ring
function vsWaterNear(tg) {
  let wet = 0;
  for (let i = 0; i < 12; i++) {
    const ang = i / 12 * Math.PI * 2, r = 40 + (i % 3) * 30;
    if (gh(tg.x + Math.cos(ang) * r, tg.z + Math.sin(ang) * r) < WATER_Y + 0.5) wet++;
  }
  return wet / 12;
}

function vsTick(now) {
  if (!VS.on || !VS.ctx) return;
  if (now - VS.at < 100) { vsSteps(); return; }
  VS.at = now;
  const live = !!(S && V3.on && V3.ready && V3.cam && !document.hidden);
  if (!live) { vsSet(VS.master.gain, 0, 0.3); return; }
  const tg = V3.ctl.target, dist = V3.cam.position.distanceTo(tg);
  const close = Math.max(0, Math.min(1, (700 - dist) / 520)); // 1 near the roofs, 0 over the whole island
  vsSet(VS.master.gain, 0.55 + 0.45 * close, 0.4);
  const kind = S.weather?.kind || 'clear', season = SIM.seasonOf(S.tick, S.climate);
  const rain = kind === 'rain' ? 1 : kind === 'storm' ? 1.6 : 0, night = dayWatch ? dailyNight : 0;
  const windy = 0.35 + (kind === 'storm' ? 0.9 : rain ? 0.35 : 0) + (season === 3 ? 0.15 : 0) + (1 - close) * 0.25;
  const B = VS.bed, t = now / 1000;
  vsSet(B.wind.g.gain, 0.05 * windy * (0.8 + 0.2 * Math.sin(t * 0.13)));
  vsSet(B.wind.f.frequency, 340 + 140 * Math.sin(t * 0.07) + 60 * Math.sin(t * 0.31));
  vsSet(B.gust.g.gain, 0.022 * windy * Math.max(0, Math.sin(t * 0.23) * Math.sin(t * 0.11)), 1.2);
  vsSet(B.rain.g.gain, 0.06 * rain * (0.6 + 0.4 * close));
  vsSet(B.drum.g.gain, 0.05 * rain * close);
  if (now - (VS.next.water || 0) > 1500) { VS.next.water = now; VS.water = vsWaterNear(tg); }
  vsSet(B.surf.g.gain, 0.09 * VS.water * (0.55 + 0.45 * Math.sin(t * 0.85)) * (0.6 + 0.4 * close), 0.5);
  // single voices only when the live day is shown and the camera is near the ground
  if (!dayWatch || close < 0.25) return;
  const hour = S.minute / 60, quiet = kind === 'storm' || rain > 0;
  const due = (key, min, max) => {
    if (!VS.next[key]) VS.next[key] = now + min + Math.random() * (max - min);
    if (now < VS.next[key]) return false;
    VS.next[key] = now + min + Math.random() * (max - min);
    return true;
  };
  const side = () => Math.random() * 1.6 - 0.8;
  if (night < 0.3 && !quiet && season !== 0) {
    if (due('bird', season === 3 ? 5000 : 2200, season === 3 ? 14000 : 7000)) vsChirp(side());
    if (season === 3 && due('crow', 9000, 26000)) vsCaw(side());
  }
  if (night > 0.6 && kind !== 'storm' && due('owl', 18000, 45000)) vsOwl(side());
  // wood is split in a living village in working hours: the nearest outdoor villager within reach
  if (hour >= 8 && hour < 17.5 && kind !== 'storm' && due('chop', 9000, 24000)) {
    let best = null, bd = 120;
    for (const act of V3.actors.values()) {
      if (act.hidden || now - act.lastSeen > 500) continue;
      const d = Math.hypot(act.x - tg.x, act.z - tg.z);
      if (d < bd && d > 8) { bd = d; best = act; }
    }
    if (best) vsChops(vsPan(best.x, best.z) * 0.8);
  }
}
// the hero's steps while the player leads him: one soft knock per footfall, wetter in rain
function vsSteps() {
  if (typeof HW === 'undefined' || !HW.led || !HW.walking || !V3.actors) return;
  const act = V3.actors.get(HW.id);
  if (!act || act.hidden) return;
  const k = Math.floor(act.phase / Math.PI);
  if (k === VS.step) return;
  VS.step = k;
  const wet = S.weather?.kind === 'rain' || S.weather?.kind === 'storm';
  vsKnock(vsPan(act.x, act.z) * 0.5, 0.035, null, wet ? 95 : 120, wet ? 420 : 700);
}
function vsLoop(now) {
  requestAnimationFrame(vsLoop);
  vsTick(now);
}
requestAnimationFrame(vsLoop);

function vsToggle(on) {
  VS.on = on && vsStart();
  if (!VS.on && VS.ctx) { vsSet(VS.master.gain, 0, 0.15); setTimeout(() => { if (!VS.on && VS.ctx) VS.ctx.suspend(); }, 600); }
  try { localStorage.setItem(VS_KEY, VS.on ? '1' : '0'); } catch (e) {}
}
(() => {
  const chk = $('villageSound');
  if (!chk) return;
  let want = false;
  try { want = localStorage.getItem(VS_KEY) === '1'; } catch (e) {}
  chk.checked = want;
  chk.addEventListener('change', () => vsToggle(chk.checked));
  // the browser lets sound start only after the player acts: the saved choice waits for the first click or key
  if (want) {
    const go = () => { removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true); if (chk.checked) vsToggle(true); };
    addEventListener('pointerdown', go, true); addEventListener('keydown', go, true);
  }
  document.addEventListener('visibilitychange', () => {
    if (!VS.ctx || !VS.on) return;
    if (document.hidden) VS.ctx.suspend(); else VS.ctx.resume();
  });
})();
