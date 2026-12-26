/* ---------- What is heard in a scene: words over the heads, a fire, the sea, iron, and the song of the village (docs/HERO.md «Деревню слышно») ---------- */
// 65-village-sound is the village as it lives; this is what a scene on the screen adds. Nothing here is a jingle: a voice belongs
// to the one whose words are over his head, the fire crackles where a fire is drawn, the oars splash as they are seen to.
// The song. Every village has one tune, made of the island and the village and never changed. Played quick by a pipe and a drum
// at weddings and at the harvest feast, hummed slowly at a grave and at the fire of the hero who has died: the player knows
// it by then. Only the show: S and S.rng are not touched.
const SVS = { word: '', song: null, rest: 0, tune: new Map(), oar: 0 };
// the set that has the screen now: the sea, a talk, a courting evening
const svSet = () => (SEA.on ? SEA.set : STG.on ? STG.set : WOT.on ? WOT.set : null);
const svAfloat = () => !!(SEA.on && SEA.pose && SEA.set && SEA.set.aboard);
const svSky = () => { const s = svSet(); return s && s.sky || ''; };

/* --- the words over the heads are said aloud --- */
function svWords() {
  const q = [...document.querySelectorAll('.wn-tok .sg-say')].find(e => e.offsetParent), tok = q && q.closest('[data-tok]'), id = tok ? +tok.dataset.tok : 0, key = q ? `${id}|${q.textContent}` : '';
  if (key === SVS.word) return; SVS.word = key; const a = key && S._a.get(id); if (!a || q.textContent.length < 2) return;
  const r = tok.getBoundingClientRect(), pan = Math.max(-0.8, Math.min(0.8, (r.left + r.width / 2) / innerWidth * 2 - 1));
  vsTalk(a, pan * 0.7, 0.62, Math.max(2, Math.min(15, Math.round(q.textContent.length / 4.5))), tok.classList.contains('no') ? 'bad' : ''); vsHeard('word', id, 0);
}

/* --- on the water --- */
// every boat that is on the screen: ours, and those that come to our shore; the nearer, the louder
function svBoats(now) {
  const t = now / 1000, k = Math.floor((t * 1.9 + 1.2) / (Math.PI * 2)), dip = k !== SVS.oar && !reduce; SVS.oar = k; // the blades of 28-sea-boat go into the water a little after a quarter before their lowest
  for (const P of [SEA.pose, ...(SEA.sails || [])]) {
    if (!P || (P.p ?? 1) < 1) continue; const own = P === SEA.pose && svAfloat(), q = own ? { v: 1, pan: 0, d: 0 } : { ...vsAt(P.x, P.y), v: Math.max(0, 1 - Math.hypot(P.x - V3.ctl.target.x, P.y - V3.ctl.target.z) / 190) }, wild = P.wild ?? 0.25; if (q.v < 0.05) continue;
    if (P.row && dip) { vsHiss(q.pan + 0.3, 0.05 * q.v, 0.3, 900, 0.7); vsHiss(q.pan - 0.3, 0.05 * q.v, 0.3, 860, 0.7); vsKnock(q.pan, 0.035 * q.v, null, 190, 400 + 400 * q.v); vsHeard('oar', 0, q.d); }
    if ((P.go || P.row) && vsDue('creak', now, 2600, 7800)) { svCreak(q.pan, (0.018 + 0.02 * wild) * q.v); vsHeard('creak', 0, q.d); }
    if (P.sail && (P.slack || P.go) && vsDue('sail', now, P.slack ? 1500 : 3200, P.slack ? 4000 : 9000)) { for (let i = 0; i < (P.slack ? 3 : 2); i++) vsHiss(q.pan, 0.03 * q.v, 0.09 + i * 0.03, 300 + i * 120, 0.6, 'lowpass'); vsHeard('sail', 0, q.d); }
  }
}
function svSea(now) {
  const wild = SEA.pose.wild ?? 0.25, t = now / 1000;
  vsSet(VS.bed.surf.g.gain, (0.035 + 0.12 * wild) * (0.7 + 0.3 * Math.sin(t * 1.25)), 0.3);
  if (vsDue('hull', now, 1400, 3400)) vsHiss(Math.random() * 0.8 - 0.4, 0.03 + 0.07 * wild, 0.35, 420, 0.8, 'lowpass'); // water along the planks
  if (svSky() === 'storm' && vsDue('thunder', now, 7000, 16000)) vsThunder(Math.random() * 1.6 - 0.8);
}
function svCreak(pan, vol) { // wet wood under load
  const v = vsVoice(pan, vol), o = VS.ctx.createOscillator(), f = VS.ctx.createBiquadFilter(), hz = 64 + Math.random() * 40, len = 0.35 + Math.random() * 0.4;
  o.type = 'sawtooth'; o.frequency.setValueAtTime(hz, v.t); o.frequency.linearRampToValueAtTime(hz * (Math.random() < 0.5 ? 1.35 : 0.75), v.t + len); f.type = 'bandpass'; f.frequency.value = 640; f.Q.value = 5; o.connect(f); f.connect(v.g);
  v.g.gain.setValueAtTime(0, v.t); v.g.gain.linearRampToValueAtTime(vol, v.t + len * 0.4); v.g.gain.linearRampToValueAtTime(0, v.t + len); o.start(v.t); o.stop(v.t + len + 0.05);
}

/* --- a fight: iron, shields and those who shout; who shouts is on the stage --- */
function svClash() {
  if (!VS.on || !VS.ctx) return; const t = VS.ctx.currentTime + 0.03, men = STG.on && STG.set ? [...STG.set.goals.keys()].map(id => S._a.get(id)).filter(a => a && a.age >= 16) : [];
  for (let i = 0; i < 9; i++) { const at = t + i * 0.17 + Math.random() * 0.07, pan = Math.random() * 1.2 - 0.6; if (i % 3 === 1) svIron(pan, 0.05, at); else vsKnock(pan, 0.17 - i * 0.008, at, 180 + Math.random() * 120, 1500); }
  for (let i = 0; i < 3 && men.length; i++) vsTalk(men[Math.floor(Math.random() * men.length)], Math.random() * 1.2 - 0.6, 0.5, 2, 'bad');
}
function svIron(pan, vol, at) { // blade on blade: short, not a bell
  const v = vsVoice(pan, vol); for (const [hz, k] of [[1730, 1], [2890, 0.7], [4630, 0.4]]) { const o = VS.ctx.createOscillator(), g = VS.ctx.createGain(); o.type = 'triangle'; o.frequency.value = hz * (0.94 + Math.random() * 0.12); g.gain.value = k; o.connect(g); g.connect(v.g); o.start(at); o.stop(at + 0.2); }
  v.g.gain.setValueAtTime(0, at); v.g.gain.linearRampToValueAtTime(vol, at + 0.003); v.g.gain.exponentialRampToValueAtTime(0.0004, at + 0.17);
}

/* --- the song of the village --- */
// four lines of eight beats, the first comes back: A A' B A. [step of the scale | null, beats]
const SV_SCALES = [[0, 2, 3, 5, 7, 9, 10], [0, 2, 3, 5, 7, 8, 10], [0, 2, 4, 5, 7, 9, 10]]; // the old village modes: neither quite merry nor quite sad
const SV_BARS = [[2, 1, 1], [1, 1, 2], [1.5, 0.5, 2], [3, 1], [1, 1, 1, 1], [1, 0.5, 0.5, 2]], SV_ENDS = [[1, 1, 2], [2, 2], [1, 3], [1.5, 0.5, 2]];
function svTune(g) {
  const key = `${S.seed}|${g.id}`; if (SVS.tune.has(key)) return SVS.tune.get(key); let h = 2166136261; for (const c of `song|${key}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = () => { h = Math.imul(h ^ h >>> 15, 2246822507) + 0x6d2b79f5 | 0; const x = h ^ h >>> 13; return (x >>> 0) / 4294967296; }, pick = l => l[Math.floor(r() * l.length)];
  // a line walks by small steps and comes to its end without a leap; the end is a long note
  const line = (from, to) => { const beats = [...pick(SV_BARS), ...pick(SV_ENDS)], n = beats.length, L = [[from, beats[0]]]; let at = from; for (let i = 1; i < n - 1; i++) { const ok = [-3, -2, -1, -1, 1, 1, 2, 3].filter(d => Math.abs(at + d - to) <= 2 * (n - 1 - i) && at + d <= 8 && at + d >= -2); at += ok.length ? pick(ok) : 2 * Math.sign(to - at); L.push([at, beats[i]]); } L.push([to, beats[n - 1]]); return L; };
  const a = line(pick([0, 2, 4]), pick([1, 4])), a2 = a.slice(0, -2).concat([[Math.max(-1, Math.min(2, a[a.length - 2][0])) || 1, a[a.length - 2][1]], [0, a[a.length - 1][1]]]), b = line(pick([4, 5, 6]), pick([1, 2, 4])), T = { root: 196 * 2 ** (Math.floor(r() * 6) / 12), scale: pick(SV_SCALES), notes: [...a, ...a2, ...b, ...a2] }; SVS.tune.set(key, T); return T;
}
const svHz = (T, step, up = 0) => { const n = T.scale.length, o = Math.floor(step / n); return T.root * 2 ** ((T.scale[step - o * n] + 12 * (o + up)) / 12); };
function svPipe(hz, t, len, vol, pan) { // a reed pipe: a soft edge, breath, a little shake on a long note
  const { ctx } = VS, v = vsVoice(pan, vol), o = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain(), w = ctx.createOscillator(), wg = ctx.createGain(); o.type = 'triangle'; o2.type = 'square'; g2.gain.value = 0.07; w.frequency.value = 5.2; wg.gain.setValueAtTime(0, t); wg.gain.linearRampToValueAtTime(len > 0.5 ? hz * 0.006 : 0, t + len * 0.7); w.connect(wg);
  for (const q of [o, o2]) { q.frequency.setValueAtTime(hz * 0.985, t); q.frequency.linearRampToValueAtTime(hz, t + 0.04); wg.connect(q.frequency); } o.connect(v.g); o2.connect(g2); g2.connect(v.g); for (const q of [o, o2, w]) { q.start(t); q.stop(t + len + 0.05); }
  v.g.gain.setValueAtTime(0, t); v.g.gain.linearRampToValueAtTime(vol, t + 0.03); v.g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.04, len * 0.8)); v.g.gain.linearRampToValueAtTime(0, t + len);
}
function svHum(hz, t, len, vol, pan, open) { // many who hum with closed lips: three throats a hair apart
  const { ctx } = VS, v = vsVoice(pan, vol), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = open ? 900 : 520; f.Q.value = 0.8; f.connect(v.g);
  for (const d of [0.994, 1, 1.007]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz * d * 0.98, t); o.frequency.linearRampToValueAtTime(hz * d, t + 0.16); o.connect(f); o.start(t); o.stop(t + len + 0.1); }
  v.g.gain.setValueAtTime(0, t); v.g.gain.linearRampToValueAtTime(vol, t + Math.min(0.3, len * 0.4)); v.g.gain.setValueAtTime(vol, t + len * 0.75); v.g.gain.linearRampToValueAtTime(0, t + len + 0.08);
}
const svDrum = (t, vol, pan, hard) => { vsKnock(pan, vol, t, hard ? 74 : 110, hard ? 340 : 900); };
// what is to be sung now and where, or null: { g, slow, at } — at: a place in the village, none on the stage
function svWho() {
  const s = svSet(), g = s && S._g.get(s.g && s.g.id || s.g); if (svAfloat()) return null;
  if (s) { if (!g) return null; const slow = s.key === 'dusk.fire' || STG.on && STG.x && /^(life\.death|near\.grief)/.test(s.key || ''); return s.key === 'dusk.fire' || s.fire && s.fire.kind !== 'funeral' && s.crowd ? { g, slow } : /^(feast\.|life\.marriage|ties\.wedding)/.test(s.key || '') || STG.on && STG.x && STG.x.k === 'wed' ? { g, slow: false } : null; }
  if (effectiveMode === 'centuries') return null; let best = null;
  for (const r of S.rites || []) { if (r.until <= S.tick || !/^(wedding|feast|funeral)$/.test(r.kind)) continue; const G = S._g.get(r.g), d = vsAt(r.x, r.y); if (G && d.v > 0.02 && (!best || d.d < best.d)) best = { g: G, slow: r.kind === 'funeral', at: r, d: d.d }; } return best;
}
function svSong(now) {
  const C = VS.ctx, W = svWho(), Q = SVS.song; if (Q && (!W || W.g.id !== Q.g || W.slow !== Q.slow)) { SVS.song = null; SVS.rest = now + 6000; } // they have gone, or the page has turned: the last note dies away by itself
  if (!W) return; if (!SVS.song) { if (now < SVS.rest) return; SVS.song = { g: W.g.id, slow: W.slow, i: 0, t: C.currentTime + (W.slow ? 1.6 : 0.4), n: 0, b: 0 }; vsHeard(W.slow ? 'lament' : 'song', W.g.id, 0); }
  const q = SVS.song, T = svTune(W.g), beat = q.slow ? 0.92 : 0.36, place = W.at ? vsAt(W.at.x, W.at.y) : { v: 1, pan: 0 }, loud = Math.min(1, 0.18 + place.v) * (svSpeaking() ? 0.45 : 1); if (q.t < C.currentTime - 0.5) q.t = C.currentTime + 0.1; // the tab slept
  while (q.t < C.currentTime + 0.35) {
    svNote(T, q, beat, loud, place.pan); if (++q.i >= T.notes.length) { q.i = 0; q.b = 0; q.n++; if (q.n >= 2 && !(q.slow && svSet())) { SVS.song = null; SVS.rest = now + (q.slow ? 60000 : 24000) + Math.random() * 20000; return; } q.t += beat * (q.slow ? 4 : 2); } // sung through twice, then talk; round the hero's fire they do not stop
  }
}
function svNote(T, q, beat, loud, pan) {
  const [step, len] = T.notes[q.i], d = len * beat;
  if (q.slow) { svHum(svHz(T, step, -1), q.t, d * 0.98, 0.05 * loud, pan - 0.15, q.n > 0); if (q.b % 4 === 0) svHum(svHz(T, 0, -1) * 0.5, q.t, beat * 4, 0.045 * loud, pan + 0.2); }
  else { svPipe(svHz(T, step, 1), q.t, d * 0.94, 0.036 * loud, pan + 0.12); for (let b = Math.ceil(q.b * 2) / 2; b < q.b + len; b += 0.5) { const w = b % 4; if (w === 0 || w === 2.5) svDrum(q.t + (b - q.b) * beat, 0.13 * loud, pan - 0.1, true); else if (w === 1 || w === 2 || w === 3) svDrum(q.t + (b - q.b) * beat, 0.05 * loud, pan - 0.1, false); } }
  q.b += len; q.t += d;
}
// somebody's words are on the screen: the song steps back
const svSpeaking = () => !!SVS.word;

// ten times a second, from 65-village-sound; true: this is not the village's hour (the open sea)
function svTick(now) {
  svWords(); svSong(now); const s = svSet(); if (!s) return false;
  if (s.fire && vsDue('fire', now, 70, 300)) { vsTick1(0, 0.026); if (Math.random() < 0.12) vsKnock(0.05, 0.03, null, 120, 1800); if (vsDue('fireLog', now, 4000, 9000)) vsHeard('fire', 0, 0); }
  if (SEA.on) svBoats(now); if (svAfloat()) { svSea(now); return true; } return false;
}
window.__labSong = g => { if (!g) return { song: SVS.song, rest: SVS.rest, who: svWho() }; const T = svTune(S._g.get(g)); return { root: T.root, scale: T.scale, notes: T.notes }; };
// the song by itself, rendered without a loudspeaker: tools/sound-check.mjs, and to be listened to
window.__labSongTry = async (g, slow, sec = 26) => {
  const keep = { ctx: VS.ctx, master: VS.master, noise: VS.noise }; try { const c = new OfflineAudioContext(2, 44100 * sec, 44100); VS.ctx = c; VS.master = c.createGain(); VS.master.connect(c.destination); VS.noise = vsNoiseBuffer(c); const T = svTune(S._g.get(g)), q = { slow, i: 0, t: 0.2, n: 0, b: 0 }, beat = slow ? 0.92 : 0.36; while (q.t < sec - 3) { svNote(T, q, beat, 1, 0); if (++q.i >= T.notes.length) { q.i = 0; q.b = 0; q.n++; q.t += beat * (slow ? 4 : 2); } } const b = await c.startRendering(); return [b.getChannelData(0), b.getChannelData(1)]; } finally { Object.assign(VS, keep); }
};
