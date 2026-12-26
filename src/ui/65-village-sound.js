/* ---------- Срез «Одна осень в деревне»: звук деревни (С6) ---------- */
// Только показ, без файлов и библиотек: весь звук собран Web Audio из шума и простых тонов.
// Включён с первого нажатия (раньше браузер звука не даёт), выключается кнопкой со значком звука или галочкой «звук деревни».
// Слышно то, что рядом с камерой: ветер и дождь по погоде, прибой у берега, птицы и вороны днём, сова ночью,
// удары тех, кто правда рубит и строит, кузня с кузнецом, скот, голоса и шаги героя. Случайность здесь — Math.random:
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
    const lid = VS.ctx.createDynamicsCompressor(); lid.threshold.value = -16; lid.ratio.value = 5; VS.master.connect(lid); lid.connect(VS.ctx.destination); // a fight, a song and thunder at once stay bearable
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
  vsSteps(); vsBlows(now); if (now - VS.at < 100) return;
  VS.at = now;
  const live = !!(S && V3.on && V3.ready && V3.cam && !document.hidden);
  if (!live) { vsSet(VS.master.gain, 0, 0.3); return; }
  const tg = V3.ctl.target, dist = V3.cam.position.distanceTo(tg);
  const close = Math.max(0, Math.min(1, (700 - dist) / 520)); // 1 near the roofs, 0 over the whole island
  vsSet(VS.master.gain, 0.55 + 0.45 * close, 0.4);
  const kind = svSky() || S.weather?.kind || 'clear', season = SIM.seasonOf(S.tick, S.climate);
  const rain = kind === 'rain' ? 1 : kind === 'storm' ? 1.6 : 0, night = 0;
  const windy = 0.35 + (kind === 'storm' ? 0.9 : rain ? 0.35 : 0) + (season === 3 ? 0.15 : 0) + (1 - close) * 0.25;
  const B = VS.bed, t = now / 1000;
  vsSet(B.wind.g.gain, 0.05 * windy * (0.8 + 0.2 * Math.sin(t * 0.13)));
  vsSet(B.wind.f.frequency, 340 + 140 * Math.sin(t * 0.07) + 60 * Math.sin(t * 0.31));
  vsSet(B.gust.g.gain, 0.022 * windy * Math.max(0, Math.sin(t * 0.23) * Math.sin(t * 0.11)), 1.2);
  vsSet(B.rain.g.gain, 0.06 * rain * (0.6 + 0.4 * close));
  vsSet(B.drum.g.gain, 0.05 * rain * close);
  if (now - (VS.next.water || 0) > 1500) { VS.next.water = now; VS.water = vsWaterNear(tg); }
  vsSet(B.surf.g.gain, 0.09 * VS.water * (0.55 + 0.45 * Math.sin(t * 0.85)) * (0.6 + 0.4 * close), 0.5);
  if (!svTick(now)) vsVillage(now, close, kind, season, rain); // what a scene adds: 65-stage-sound
}

/* --- what the village itself is heard by --- */
// Every blow, voice and bleat has its owner: the axe is heard when the axe of that very man comes down, the smithy when
// there is a smith in it, the sheep where the sheep stand. The further from the eye, the quieter and duller.
const VS_NEAR = 95;
const vsAt = (x, z) => { const t = STR.on ? { x: STR.x, z: STR.y } : V3.ctl.target, d = Math.hypot(x - t.x, z - t.z), wide = STR.on ? VS_NEAR : Math.max(VS_NEAR, V3.cam.position.distanceTo(V3.ctl.target) * 0.8), k = Math.max(0, 1 - d / wide); return { v: k * k, pan: vsPan(x, z) * 0.75, d }; };
const VS_LOG = []; // tools/sound-check.mjs: what was heard and whose it was
const vsHeard = (k, id, d) => { VS_LOG.push({ k, id, d: Math.round(d), t: performance.now() }); if (VS_LOG.length > 400) VS_LOG.splice(0, 200); };
function vsDue(key, now, min, max) {
  const n = VS.next[key]; if (!n) VS.next[key] = now + (0.3 + Math.random() * 0.7) * min; if (!n || now < n) return false;
  VS.next[key] = now + min + Math.random() * (max - min); return true;
}
function vsVillage(now, close, kind, season, rain) {
  if (close < 0.25 || effectiveMode === 'centuries') return;
  const sun = (WTN.on || svSet()) && SIM.daylightHours(S.tick), hour = sun ? WTN.clock % 24 : STR.on ? STR.min / 60 : dayWatch ? S.minute / 60 : 11.5, night = sun ? +(hour > sun.sunset - 0.3 || hour < sun.sunrise) : STR.on ? STR.night : dayWatch ? dailyNight : 0, // a scene has an hour of its own
     quiet = kind === 'storm' || rain > 0, side = () => Math.random() * 1.6 - 0.8;
  if (night < 0.35 && !quiet) {
    const dawn = hour < 9 ? 0.55 : 1; if (season !== 0 && vsDue('bird', now, (season === 3 ? 5000 : 2200) * dawn, (season === 3 ? 14000 : 7000) * dawn)) vsChirp(side());
    if ((season === 3 || season === 0) && vsDue('crow', now, 11000, 30000)) vsCaw(side());
  }
  if (night > 0.6 && kind !== 'storm') { if (vsDue('owl', now, 18000, 45000)) vsOwl(side()); if (season === 2 && vsDue('cricket', now, 900, 2600)) vsCricket(side()); }
  if (kind === 'storm' && vsDue('thunder', now, 14000, 40000)) vsThunder(side());
  // fires that burn near by
  if (vsDue('fire', now, 90, 420)) { let best = null; for (const [x, , z] of (V3.bonfires || []).concat((S.rites || []).map(r => [r.x, 0, r.y]))) { const q = vsAt(x, z); if (q.d < 32 && (!best || q.d < best.d)) best = q; } if (best) { vsTick1(best.pan, 0.028 * best.v); if (vsDue('fireLog', now, 4000, 9000)) vsHeard('fire', 0, best.d); } }
  // beasts: whichever stands nearest of its kind
  if (typeof BEASTS3 !== 'undefined' && night < 0.7) for (const [k, min, max] of [['sheep', 6000, 19000], ['goat', 8000, 24000], ['cow', 11000, 30000]]) { const b = BEASTS3.set.get(k); if (!b || !(b.ear < VS_NEAR) || !vsDue(k, now, min, max)) continue; const q = vsAt(b.at.x, b.at.z); if (q.v > 0.02) { vsBleat(k, q.pan, q.v); vsHeard(k, 0, q.d); } }
  // the smithy, while there is a smith at work in it
  if (hour > 7.5 && hour < 18 && vsDue('smith', now, 700, 1500)) { const f = vsSmithy(now); if (f) { if (!VS.anvil) { VS.anvil = 5 + Math.floor(Math.random() * 7); VS.next.smith = now + 2500 + Math.random() * 5000; } else { VS.anvil--; const q = vsAt(f.x, f.y); if (q.v > 0.02) { vsAnvil(q.pan, 0.05 * q.v); vsHeard('smith', f.who, q.d); } } } }
  // two who stand and talk, and children at play
  if (vsDue('murmur', now, 2600, 7000)) { let best = null; for (const [id, act] of V3.actors) { if (act.hidden || now - act.lastSeen > 700 || act.walkMix > 0.2 || !NB.pair.has(id) && !(STR.on && STR.says.get(id)?.far)) continue; const q = vsAt(act.x, act.z); if (q.d < 45 && (!best || q.v > best.v)) best = { ...q, id }; } const a = best && S._a.get(best.id); if (a) { vsTalk(a, best.pan, 0.5 * best.v, 3 + Math.floor(Math.random() * 5)); vsHeard('talk', a.id, best.d); } }
}
// every frame: the blows fall when they are seen to fall
function vsBlows(now) {
  if (!V3.actors || effectiveMode === 'centuries') return; let n = 0;
  for (const [id, act] of V3.actors) {
    if (act.hidden || now - act.lastSeen > 500) continue; const chop = act.chopping, work = act.digging, u = chop ? act.chopPhase : work ? act.workPhase : 0, was = act.heard; act.heard = chop || work ? u : null; if (!(chop || work) || was == null || n > 3) continue;
    const hit = chop ? 0.7 : 0.67; if (!(was < hit && u >= hit)) continue; const q = vsAt(act.x, act.z); if (q.v < 0.015) continue; n++;
    if (chop) vsKnock(q.pan, 0.15 * q.v, null, 165 + id % 5 * 9, 500 + 1500 * q.v); else if (act.carpentry) vsKnock(q.pan, 0.10 * q.v, null, 240 + id % 7 * 12, 700 + 2000 * q.v); else vsEarth(q.pan, 0.06 * q.v);
    vsHeard(chop ? 'axe' : act.carpentry ? 'timber' : 'hoe', id, q.d);
  }
}
function vsSmithy(now) {
  if (now - (VS.smithyT || -1e9) < 3000) return VS.smithy; VS.smithyT = now; VS.smithy = null; const t = V3.ctl.target; let bd = VS_NEAR;
  for (const g of S.groups) for (const b of g.builds || []) { if (b.kind !== 'smithy' && b.kind !== 'bloomery' || b.state === 'ruin' || b.state === 'burned') continue; const d = Math.hypot(b.x - t.x, b.y - t.z); if (d >= bd) continue; const who = g.members.find(id => { const a = S._a.get(id); return a && (a.job === 'forgeIron' || a.job === 'craft' && b.kind === 'smithy') && !awayFromWork(a); }); if (who == null) continue; bd = d; VS.smithy = { x: b.x, y: b.y, who }; }
  return VS.smithy;
}
const awayFromWork = a => !!(a.war || a.car || a.scout || a.visit || a.relocation || a.escape);
// the hero's own steps: earth, snow or mud
function vsSteps() {
  const me = STR.on ? S && S.hero && S.hero.id : HW.led && HW.walking ? HW.id : null, act = me != null && V3.actors && V3.actors.get(me); if (!act || act.hidden || act.walkMix < 0.2) return;
  const k = Math.floor(act.phase / Math.PI); if (k === VS.step) return; VS.step = k; const wet = S.weather?.kind === 'rain' || S.weather?.kind === 'storm', snow = SIM.seasonOf(S.tick, S.climate) === 0;
  if (snow) vsHiss(0, 0.022, 0.11, 1500, 0.9); else vsKnock(0, 0.03, null, wet ? 95 : 120, wet ? 420 : 700);
}
/* --- the voices themselves --- */
// a breath of noise through a filter: snow under the foot, a hoe in the earth, a spark
function vsHiss(pan, vol, len, hz, q = 1, type = 'bandpass') { const v = vsVoice(pan, vol), s = VS.ctx.createBufferSource(), f = VS.ctx.createBiquadFilter(); s.buffer = VS.noise; f.type = type; f.frequency.value = hz; f.Q.value = q; s.connect(f); f.connect(v.g); s.start(v.t, Math.random() * 1.7, len + 0.05); v.g.gain.setValueAtTime(0, v.t); v.g.gain.linearRampToValueAtTime(v.vol, v.t + len * 0.2); v.g.gain.linearRampToValueAtTime(0, v.t + len); }
const vsTick1 = (pan, vol) => vsHiss(pan, vol, 0.02 + Math.random() * 0.03, 1800 + Math.random() * 2600, 2);
const vsEarth = (pan, vol) => { vsHiss(pan, vol, 0.12, 700, 0.7); vsKnock(pan, vol * 0.7, null, 85, 300); };
function vsCricket(pan) { const v = vsVoice(pan, 0.012), o = VS.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 4300 + Math.random() * 300; o.connect(v.g); o.start(v.t); o.stop(v.t + 0.5); v.g.gain.setValueAtTime(0, v.t); for (let i = 0; i < 8; i++) { v.g.gain.linearRampToValueAtTime(v.vol, v.t + i * 0.055 + 0.012); v.g.gain.linearRampToValueAtTime(0, v.t + i * 0.055 + 0.04); } }
function vsThunder(pan) { vsHiss(pan, 0.42, 2.6, 110, 0.6, 'lowpass'); vsHiss(pan * 0.5, 0.26, 3.6, 70, 0.5, 'lowpass'); }
function vsAnvil(pan, vol) { // iron on iron: a short bright ring over a dull blow
  const v = vsVoice(pan, vol), t = v.t; for (const [hz, k] of [[1180, 1], [2730, 0.5], [4210, 0.25]]) { const o = VS.ctx.createOscillator(), g = VS.ctx.createGain(); o.type = 'sine'; o.frequency.value = hz * (0.99 + Math.random() * 0.02); g.gain.value = k; o.connect(g); g.connect(v.g); o.start(t); o.stop(t + 0.5); }
  v.g.gain.setValueAtTime(0, t); v.g.gain.linearRampToValueAtTime(v.vol, t + 0.004); v.g.gain.exponentialRampToValueAtTime(0.0004, t + 0.45); vsKnock(pan, vol * 0.8, null, 130, 900);
}
function vsBleat(kind, pan, k) {
  const v = vsVoice(pan, (kind === 'cow' ? 0.06 : 0.035) * k), o = VS.ctx.createOscillator(), f = VS.ctx.createBiquadFilter(), w = VS.ctx.createOscillator(), wg = VS.ctx.createGain(), hz = (kind === 'cow' ? 128 : kind === 'goat' ? 420 : 330) * (0.92 + Math.random() * 0.16), len = kind === 'cow' ? 1.3 : 0.55 + Math.random() * 0.25;
  o.type = 'sawtooth'; o.frequency.setValueAtTime(hz * 0.92, v.t); o.frequency.linearRampToValueAtTime(hz, v.t + len * 0.3); o.frequency.linearRampToValueAtTime(hz * 0.8, v.t + len); w.frequency.value = kind === 'cow' ? 5 : 11; wg.gain.value = hz * (kind === 'cow' ? 0.01 : 0.05); w.connect(wg); wg.connect(o.frequency);
  f.type = 'bandpass'; f.frequency.value = kind === 'cow' ? 480 : 1050; f.Q.value = 1.6; o.connect(f); f.connect(v.g); for (const q of [o, w]) { q.start(v.t); q.stop(v.t + len + 0.05); } v.g.gain.setValueAtTime(0, v.t); v.g.gain.linearRampToValueAtTime(v.vol, v.t + 0.08); v.g.gain.setValueAtTime(v.vol, v.t + len * 0.6); v.g.gain.linearRampToValueAtTime(0, v.t + len);
}
// a human voice without words: a hum through two formants, a syllable at a time; everyone has a pitch of his own
const VS_VOWEL = [[730, 1090], [530, 1840], [570, 840], [300, 870], [390, 1990]];
function vsTalk(a, pan, k, n, mood = '') {
  if (k < 0.02) return; const v = vsVoice(pan, 0.15 * k), C = VS.ctx, o = C.createOscillator(), f1 = C.createBiquadFilter(), f2 = C.createBiquadFilter(), base = (a.sex === 'f' ? 205 : 118) * (0.9 + (a.id * 37 % 21) / 100) * (a.age > 55 ? 0.92 : a.age < 18 ? 1.2 : 1) * (mood === 'bad' ? 1.08 : 1);
  o.type = 'sawtooth'; for (const [f, q] of [[f1, 5], [f2, 7]]) { f.type = 'bandpass'; f.Q.value = q; o.connect(f); f.connect(v.g); } let t = v.t; v.g.gain.setValueAtTime(0, t); o.start(t);
  for (let i = 0; i < n; i++) { const len = (mood === 'bad' ? 0.10 : 0.13) + Math.random() * 0.09, w = VS_VOWEL[Math.floor(Math.random() * 5)], hz = base * (1 + (Math.random() - 0.5) * 0.22) * (1 - 0.14 * i / n); o.frequency.setTargetAtTime(hz, t, 0.03); f1.frequency.setTargetAtTime(w[0], t, 0.02); f2.frequency.setTargetAtTime(w[1], t, 0.02); v.g.gain.linearRampToValueAtTime(v.vol, t + len * 0.35); v.g.gain.linearRampToValueAtTime(v.vol * 0.12, t + len); t += len + (Math.random() < 0.18 ? 0.14 : 0.015); }
  v.g.gain.linearRampToValueAtTime(0, t + 0.04); o.stop(t + 0.08);
}
// somebody speaks aloud on the walk (49-stroll): as long as what he says
function vsSpeak(id, text, tone) { if (!VS.on || !VS.ctx || !text) return; const a = S._a.get(id), act = V3.actors && V3.actors.get(id); if (!a || !act) return; const q = vsAt(act.x, act.z); vsTalk(a, q.pan, Math.min(1, q.v * 1.3), Math.max(2, Math.min(15, Math.round(text.length / 4.5))), tone); vsHeard('say', id, q.d); }
function vsLoop(now) {
  requestAnimationFrame(vsLoop);
  vsTick(now);
}
requestAnimationFrame(vsLoop);
// every voice by itself, rendered without a loudspeaker: how loud it is (tools/sound-check.mjs)
window.__labSoundTry = async () => {
  const keep = { ctx: VS.ctx, master: VS.master, noise: VS.noise }, out = {}, man = { id: 7, sex: 'm', age: 30 }, woman = { id: 12, sex: 'f', age: 30 };
  const all = { bird: () => vsChirp(0), crow: () => vsCaw(0), owl: () => vsOwl(0), axe: () => vsKnock(0, 0.15, null, 170, 2000), timber: () => vsKnock(0, 0.1, null, 250, 2700), hoe: () => vsEarth(0, 0.06), snow: () => vsHiss(0, 0.022, 0.11, 1500, 0.9), anvil: () => vsAnvil(0, 0.05), sheep: () => vsBleat('sheep', 0, 1), cow: () => vsBleat('cow', 0, 1), man: () => vsTalk(man, 0, 1, 6), woman: () => vsTalk(woman, 0, 1, 6, 'bad'), fire: () => vsTick1(0, 0.028), thunder: () => vsThunder(0), cricket: () => vsCricket(0),
    iron: () => svIron(0, 0.05, 0.05), creak: () => svCreak(0, 0.038), oar: () => vsHiss(0.35, 0.05, 0.3, 900, 0.7), pipe: () => svPipe(440, 0.05, 0.7, 0.036, 0), hum: () => svHum(147, 0.05, 1.8, 0.05, 0, true), drum: () => svDrum(0.05, 0.13, 0, true) };
  try { for (const [k, f] of Object.entries(all)) { const c = new OfflineAudioContext(2, 44100 * 4, 44100); VS.ctx = c; VS.master = c.createGain(); VS.master.connect(c.destination); VS.noise = vsNoiseBuffer(c); f(); const d = (await c.startRendering()).getChannelData(0); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); out[k] = { peak: m }; } } finally { Object.assign(VS, keep); }
  return out;
};
window.__labSound = () => ({ on: VS.on, state: VS.ctx && VS.ctx.state, log: VS_LOG.slice() });

function vsToggle(on) {
  VS.on = on && vsStart();
  if (!VS.on && VS.ctx) { vsSet(VS.master.gain, 0, 0.15); setTimeout(() => { if (!VS.on && VS.ctx) VS.ctx.suspend(); }, 600); }
  try { localStorage.setItem(VS_KEY, VS.on ? '1' : '0'); } catch (e) {}
}
(() => {
  const chk = $('villageSound');
  if (!chk) return;
  let want = false;
  try { want = localStorage.getItem(VS_KEY) !== '0'; } catch (e) { want = true; } // quiet and on from the first; the player's own «off» is kept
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
