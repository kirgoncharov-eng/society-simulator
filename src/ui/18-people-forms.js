/* ---------- People: bodies, clothes and faces ---------- */
// Every person near the camera is sewn here out of lofted shapes: a tunic with folds, leg wraps, a dress and an apron,
// a cloak, hair, a beard, a headscarf. The ink inside the shapes (folds, seams, brows, straps) is drawn once on one sheet;
// the colours of cloth, hair and skin come with the person (61-people3d). The joints move the shapes in the shader.

const PB = { pelvis: 0, chest: 1, head: 2, armR: 3, foreR: 4, armL: 5, foreL: 6, thighR: 7, shinR: 8, thighL: 9, shinL: 10, cloak: 11, footR: 12, footL: 13, toolA: 14, toolB: 15 };
const PEOPLE_BONES = 16, PEOPLE_SLOTS = 13; // what is held in the hands are two more joints
const PS = { skin: 0, hair: 1, cloth: 2, linen: 3, legs: 4, leather: 5, cloak: 6, trim: 7, wood: 8, iron: 9, wrap: 10, face: 11, scarf: 12 };
// where the joints are when a figure stands with its arms down; he looks along +z, his right hand is at −x
const PEOPLE_RIG = {
  m: { hip: [0.42, 3.75, 0], knee: [0.45, 2.0, 0.03], ankle: [0.47, 0.36, -0.04], shoulder: [0.98, 5.66, -0.02], elbow: [1.10, 4.50, -0.04], wrist: [1.12, 3.42, 0.05], waist: [0, 4.15, 0], neck: [0, 6.02, -0.02], cloak: [0, 5.75, -0.38] },
  f: { hip: [0.36, 3.70, 0], knee: [0.36, 2.0, 0.03], ankle: [0.36, 0.34, -0.04], shoulder: [0.80, 5.50, -0.02], elbow: [0.92, 4.40, -0.04], wrist: [0.95, 3.36, 0.05], waist: [0, 4.30, 0], neck: [0, 5.84, -0.02], cloak: [0, 5.60, -0.34] }
};

/* --- the sheet of ink --- */
const PEOPLE_SHEET = { size: 1024, tall: 1280, rects: {}, face: 226 / 1024 }; // four faces lie side by side: a man, a woman, an old one, a child
function peopleRects() {
  const R = PEOPLE_SHEET.rects, put = (k, x, y, w, h) => { R[k] = [x, y, w, h]; };
  put('tunic', 0, 0, 512, 320); put('dress', 512, 0, 512, 400); put('cloak', 0, 320, 400, 304); put('apron', 400, 400, 200, 260);
  put('sleeve', 600, 400, 200, 260); put('head', 0, 1000, 224, 224); for (let i = 1; i < 4; i++) put('head' + i, i * 226, 1000, 224, 224); put('hair', 0, 624, 256, 200); put('beard', 256, 660, 160, 140);
  put('legs', 416, 660, 184, 164); put('wrap', 600, 660, 160, 200); put('leather', 760, 660, 132, 132); put('scarf', 760, 792, 264, 180);
  put('skin', 892, 660, 132, 132); put('plain', 416, 824, 184, 100); put('fur', 0, 824, 256, 140); put('straw', 256, 824, 160, 140);
  return R;
}
function peopleSheet3D(T) {
  const N = PEOPLE_SHEET.size, R = peopleRects(), cv = document.createElement('canvas'); cv.width = N; cv.height = PEOPLE_SHEET.tall;
  const g = cv.getContext('2d'); let q = 1234567; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#f2eee6'; g.fillRect(0, 0, N, PEOPLE_SHEET.tall); g.lineCap = g.lineJoin = 'round';
  const INK = 'rgba(46,28,18,', on = (k, f) => { const [x, y, w, h] = R[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  // a stroke of the pen: thin at both ends; soft: a brush of shade under it
  const pen = (pts, w = 2.4, a = 0.82) => {
    const n = 14, P = []; for (let i = 0; i <= n; i++) { const t = i / n * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k, p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(pts.length - 1, k + 2)], c = j => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * f + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * f * f + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * f * f * f); P.push([c(0), c(1)]); }
    g.strokeStyle = INK + a + ')'; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; g.lineWidth = w * (0.34 + 0.66 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08))); g.beginPath(); g.moveTo(...P[i]); g.lineTo(...P[i + 1]); g.stroke(); }
  };
  const brush = (pts, w, a, dark = true) => { g.strokeStyle = dark ? `rgba(84,58,48,${a})` : `rgba(255,252,240,${a})`; for (const k of [1, 0.66, 0.34]) { g.lineWidth = w * k; g.beginPath(); g.moveTo(...pts[0]); if (pts.length === 3) g.quadraticCurveTo(...pts[1], ...pts[2]); else for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); } };
  const wash = (w, h, n, a) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = 12 + rnd() * 46, G = g.createRadialGradient(x, y, 0, x, y, r), d = rnd() < 0.62; G.addColorStop(0, d ? `rgba(92,66,52,${a})` : `rgba(255,253,244,${a * 1.3})`); G.addColorStop(1, 'rgba(120,90,70,0)'); g.fillStyle = G; g.fillRect(x - r, y - r, 2 * r, 2 * r); } };
  const weave = (w, h, a) => { g.lineWidth = 0.7; for (let y = 1; y < h; y += 3.2) { g.strokeStyle = `rgba(70,46,34,${a * (0.5 + rnd())})`; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + rnd() * 1.4); g.stroke(); } };
  // a fold hangs from a point and opens towards the hem
  const fold = (x, y0, y1, lean, w, a) => { brush([[x + 3, y0], [x + lean * 0.4 + 4, (y0 + y1) / 2], [x + lean + 5, y1]], w * 4.6, 0.10 + a * 0.10); brush([[x - 6, y0 + 8], [x + lean * 0.4 - 7, (y0 + y1) / 2], [x + lean - 8, y1]], w * 3, 0.16, false); pen([[x, y0], [x + lean * 0.35, (y0 + y1) / 2], [x + lean, y1]], w, a); };
  // u goes round the body from the back over his right side (−x is u<0.5) to the front (u=0.5) and back
  on('tunic', (w, h) => {
    wash(w, h, 60, 0.10); weave(w, h, 0.05); const belt = h * 0.545;
    { const G = g.createLinearGradient(0, belt - 26, 0, belt + 34); G.addColorStop(0, 'rgba(70,46,36,0)'); G.addColorStop(0.5, 'rgba(70,46,36,.38)'); G.addColorStop(1, 'rgba(70,46,36,0)'); g.fillStyle = G; g.fillRect(0, belt - 26, w, 60); }
    for (let i = 0; i < 17; i++) { const x = (i + 0.2 + rnd() * 0.6) / 17 * w; fold(x, belt + 10 + rnd() * 10, h - 6 - rnd() * 34, (rnd() - 0.5) * 22, 1.7 + rnd() * 1.3, 0.5 + rnd() * 0.32); if (i % 2) fold(x + 6, belt - 8, belt - 30 - rnd() * 40, (rnd() - 0.5) * 26, 1.5 + rnd(), 0.42 + rnd() * 0.3); }
    const f = w / 2; // the slit of the neck, the seam and the drag of the cloth from the shoulders
    pen([[f, h * 0.02], [f + 1, h * 0.12], [f - 1, h * 0.215]], 3.4, 0.9); pen([[f - 22, 3], [f - 12, h * 0.05], [f, h * 0.10]], 2.4, 0.75); pen([[f + 22, 3], [f + 13, h * 0.05], [f + 1, h * 0.10]], 2.4, 0.75);
    for (const s of [-1, 1]) { pen([[f + s * 74, h * 0.20], [f + s * 58, h * 0.30], [f + s * 62, h * 0.42]], 2.0, 0.6); pen([[f + s * 34, h * 0.34], [f + s * 22, h * 0.42], [f + s * 24, h * 0.5]], 1.7, 0.5); pen([[f + s * 128, h * 0.10], [f + s * 121, h * 0.26], [f + s * 126, h * 0.46]], 1.8, 0.45); }
    pen([[0, h - 9], [w * 0.25, h - 7], [w * 0.5, h - 10], [w * 0.75, h - 7], [w, h - 9]], 2.2, 0.55); g.fillStyle = 'rgba(70,44,30,.30)'; g.fillRect(0, h - 6, w, 6);
  });
  on('dress', (w, h) => {
    wash(w, h, 70, 0.10); weave(w, h, 0.05); const waist = h * 0.29, f = w / 2;
    { const G = g.createLinearGradient(0, waist - 18, 0, waist + 40); G.addColorStop(0, 'rgba(70,46,36,0)'); G.addColorStop(0.4, 'rgba(70,46,36,.42)'); G.addColorStop(1, 'rgba(70,46,36,0)'); g.fillStyle = G; g.fillRect(0, waist - 18, w, 58); }
    for (let i = 0; i < 24; i++) { const x = (i + 0.2 + rnd() * 0.6) / 24 * w, far = i % 3 ? h - 8 - rnd() * 60 : h * (0.5 + rnd() * 0.2); fold(x, waist + 6 + rnd() * 14, far, (rnd() - 0.5) * 20, 1.8 + rnd() * 1.5, 0.5 + rnd() * 0.34); if (i % 3 === 0) fold(x + 4, h - 6, h * (0.66 + rnd() * 0.14), (rnd() - 0.5) * 10, 1.6 + rnd(), 0.5); }
    for (const s of [-1, 1]) { pen([[f + s * 40, 2], [f + s * 36, h * 0.06], [f + s * 22, h * 0.115], [f, h * 0.128]], 2.8, 0.85); pen([[f + s * 70, h * 0.10], [f + s * 58, h * 0.17], [f + s * 44, h * 0.27]], 1.9, 0.55); pen([[f + s * 16, h * 0.17], [f + s * 13, h * 0.22], [f + s * 15, h * 0.28]], 1.5, 0.4); }
    for (let k = 0; k < 5; k++) pen([[f - 5, h * (0.15 + k * 0.028)], [f + 5, h * (0.158 + k * 0.028)]], 1.5, 0.7); // the lacing
    pen([[0, h - 12], [w * 0.3, h - 10], [w * 0.6, h - 13], [w, h - 12]], 2, 0.5); g.fillStyle = 'rgba(60,40,28,.34)'; g.fillRect(0, h - 7, w, 7);
  });
  on('cloak', (w, h) => {
    wash(w, h, 50, 0.12); weave(w, h, 0.045);
    for (let i = 0; i < 13; i++) { const t = (i + 0.5) / 13, x = t * w + (rnd() - 0.5) * 8; fold(x, h * (0.10 + rnd() * 0.12), h - 8 - rnd() * 40, (t - 0.5) * 24 + (rnd() - 0.5) * 12, 2 + rnd() * 1.7, 0.55 + rnd() * 0.3); }
    pen([[0, h * 0.16], [w * 0.2, h * 0.20], [w * 0.5, h * 0.17], [w * 0.8, h * 0.20], [w, h * 0.16]], 2.6, 0.6); for (const x of [5, w - 5]) pen([[x, 4], [x + 1, h * 0.5], [x, h - 4]], 2.4, 0.6); pen([[0, h - 10], [w / 2, h - 8], [w, h - 10]], 2.2, 0.6); g.fillStyle = 'rgba(40,34,22,.30)'; g.fillRect(0, h - 6, w, 6);
  });
  on('apron', (w, h) => { wash(w, h, 26, 0.08); weave(w, h, 0.05); for (let i = 0; i < 8; i++) fold((i + 0.5 + (rnd() - 0.5) * 0.5) / 8 * w, 8 + rnd() * 10, h - 10 - rnd() * 70, (rnd() - 0.5) * 14, 1.4 + rnd() * 0.9, 0.40 + rnd() * 0.22); for (const x of [3, w - 3]) pen([[x, 2], [x, h / 2], [x, h - 2]], 3, 0.72); pen([[0, h - 12], [w / 2, h - 10], [w, h - 12]], 1.6, 0.5); pen([[0, h - 3], [w / 2, h - 3], [w, h - 3]], 3, 0.8); pen([[0, 4], [w / 2, 5], [w, 4]], 3, 0.6); });
  on('sleeve', (w, h) => {
    wash(w, h, 26, 0.10); weave(w, h, 0.05); const e = h * 0.47; // creases gather at the elbow and the wrist
    for (let i = 0; i < 9; i++) { const x = rnd() * w; pen([[x - 24, e - 26 + rnd() * 52], [x, e - 20 + rnd() * 44], [x + 26, e - 26 + rnd() * 52]], 1.5 + rnd(), 0.5 + rnd() * 0.2); }
    for (let i = 0; i < 7; i++) { const x = (i + rnd()) / 7 * w; fold(x, h * 0.05 + rnd() * 14, h * (0.24 + rnd() * 0.12), (rnd() - 0.5) * 20, 1.5 + rnd() * 0.7, 0.42); fold(x + 8, h * 0.92, h * (0.70 + rnd() * 0.1), (rnd() - 0.5) * 16, 1.4 + rnd() * 0.7, 0.45); }
    pen([[0, h * 0.945], [w / 2, h * 0.95], [w, h * 0.945]], 2.6, 0.75); g.fillStyle = 'rgba(70,44,30,.22)'; g.fillRect(0, h * 0.95, w, h * 0.05);
  });
  for (const [who, name] of ['head', 'head1', 'head2', 'head3'].entries()) on(name, (w, h) => { // the front is at u=.5; v from the crown (0) to under the chin (1)
    const she = who === 1, old = who === 2, kid = who === 3, f = w / 2, eye = h * (kid ? 0.57 : 0.55), big = kid ? 1.22 : she ? 1.12 : 1, blush = (x, y, r, a) => { const G = g.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, `rgba(196,92,66,${a})`); G.addColorStop(1, 'rgba(196,92,66,0)'); g.fillStyle = G; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    wash(w, h, 12, 0.04); const rosy = kid ? 0.46 : she ? 0.40 : 0.28; blush(f - 27, h * 0.69, 18, rosy); blush(f + 27, h * 0.69, 18, rosy); blush(f, h * 0.69, 10, 0.26);
    for (const s of [-1, 1]) {
      g.fillStyle = `rgba(104,62,42,${old ? 0.30 : she || kid ? 0.14 : 0.22})`; g.beginPath(); g.ellipse(f + s * 18, eye - 1, 11, 7, 0, 0, 7); g.fill();
      g.fillStyle = '#fffdf6'; g.beginPath(); g.ellipse(f + s * 18, eye + 0.5, 6.8 * big, 3.9 * big, 0, 0, 7); g.fill();
      g.fillStyle = 'rgb(44,30,22)'; g.beginPath(); g.ellipse(f + s * 17.6, eye + 0.6, 3.8 * big, 4.1 * big, 0, 0, 7); g.fill();
      pen([[f + s * 9, eye - 1], [f + s * 17, eye - 5.5 * big], [f + s * 28, eye - (she ? 2.5 : 0)]], she ? 3.3 : 2.8, 0.92);
      pen([[f + s * 8, eye - 13], [f + s * 18, eye - 17.5], [f + s * 29, eye - 12]], she || kid ? 2.5 : 4.0, she || kid ? 0.66 : 0.82);
      if (old) { pen([[f + s * 11, h * 0.70], [f + s * 16, h * 0.75], [f + s * 16, h * 0.80]], 1.5, 0.5); pen([[f + s * 31, eye - 3], [f + s * 37, eye - 6]], 1.3, 0.5); pen([[f + s * 31, eye + 2], [f + s * 37, eye + 5]], 1.3, 0.5); pen([[f + s * 10, eye + 8], [f + s * 18, eye + 10], [f + s * 26, eye + 7]], 1.3, 0.42); pen([[f, eye - 26 - (s > 0 ? 6 : 0)], [f + 13, eye - 27 - (s > 0 ? 6 : 0)], [f + 24, eye - 24 - (s > 0 ? 6 : 0)]], 1.3, 0.4); }
    }
    if (she || kid) { g.fillStyle = `rgba(176,78,62,${she ? 0.55 : 0.4})`; g.beginPath(); g.ellipse(f, h * 0.812, 9, 4.2, 0, 0, 7); g.fill(); }
    pen([[f - 12, h * 0.798], [f - 5, h * 0.810], [f + 5, h * 0.810], [f + 12, h * 0.797]], 2.2, 0.78); if (!she && !kid) pen([[f - 5, h * 0.848], [f, h * 0.853], [f + 5, h * 0.848]], 1.3, 0.35);
    g.fillStyle = 'rgba(110,66,46,.32)'; g.fillRect(0, h * 0.93, w, h * 0.07);
  });
  on('hair', (w, h) => { wash(w, h, 26, 0.14); for (let i = 0; i < 46; i++) { const x = rnd() * w, y0 = rnd() * h * 0.4, y1 = h * (0.62 + rnd() * 0.4), l = (rnd() - 0.5) * 22; if (i % 3) pen([[x, y0], [x + l * 0.7, (y0 + y1) / 2], [x + l, y1]], 1.3 + rnd() * 1.7, 0.4 + rnd() * 0.35); else brush([[x, y0], [x + l, (y0 + y1) / 2], [x + l, y1]], 6, 0.30, false); } pen([[0, h - 4], [w / 2, h - 3], [w, h - 4]], 3, 0.7); });
  on('beard', (w, h) => { wash(w, h, 16, 0.14); for (let i = 0; i < 30; i++) { const x = rnd() * w, y0 = rnd() * h * 0.4, l = (w / 2 - x) * 0.22 + (rnd() - 0.5) * 12; pen([[x, y0], [x + l * 0.4, y0 + h * 0.3], [x + l, y0 + h * (0.45 + rnd() * 0.3)]], 1.3 + rnd() * 1.5, 0.45 + rnd() * 0.3); } });
  on('legs', (w, h) => { wash(w, h, 22, 0.12); weave(w, h, 0.05); for (let i = 0; i < 9; i++) fold((i + rnd()) / 9 * w, 8 + rnd() * 30, h - 22 - rnd() * 40, (rnd() - 0.5) * 18, 1.5 + rnd(), 0.45); for (let i = 0; i < 9; i++) { const x = rnd() * w; pen([[x - 18, h - 14 - rnd() * 16], [x, h - 6 - rnd() * 18], [x + 18, h - 14 - rnd() * 16]], 1.8, 0.55); } g.fillStyle = 'rgba(60,40,30,.34)'; g.fillRect(0, h - 9, w, 9); });
  on('wrap', (w, h) => { wash(w, h, 20, 0.12); for (let k = -2; k < 11; k++) { const y = k * h / 9; brush([[0, y + 7], [w / 2, y + 15], [w, y + 24]], 8, 0.16); pen([[0, y], [w * 0.33, y + 6], [w * 0.66, y + 11], [w, y + 17]], 2.5, 0.78); } });
  on('leather', (w, h) => { wash(w, h, 22, 0.16); for (let i = 0; i < 9; i++) { const x = rnd() * w, y = rnd() * h; pen([[x, y], [x + 12, y + 5], [x + 26, y + 2]], 1.4, 0.45); } });
  on('scarf', (w, h) => { wash(w, h, 24, 0.08); weave(w, h, 0.05); for (let i = 0; i < 11; i++) { const t = (i + 0.5) / 11; fold(t * w, h * (0.2 + rnd() * 0.2), h * (0.8 + rnd() * 0.18), (0.5 - t) * 50, 1.5 + rnd(), 0.42); } pen([[0, h * 0.1], [w / 2, h * 0.07], [w, h * 0.1]], 2, 0.4); });
  on('skin', (w, h) => { wash(w, h, 12, 0.07); for (let i = 1; i < 4; i++) pen([[w * i / 4, h * 0.56], [w * i / 4 + 1, h * 0.75], [w * i / 4, h * 0.97]], 2, 0.55); });
  on('plain', (w, h) => { wash(w, h, 20, 0.12); });
  on('fur', (w, h) => { wash(w, h, 26, 0.18); for (let i = 0; i < 120; i++) { const x = rnd() * w, y = rnd() * h; pen([[x, y], [x + 3 - rnd() * 6, y + 7], [x + 4 - rnd() * 8, y + 14]], 1.5 + rnd(), 0.5); } });
  on('straw', (w, h) => { wash(w, h, 16, 0.12); for (let k = 0; k < 9; k++) pen([[0, k * h / 9 + 4], [w / 2, k * h / 9 + 6], [w, k * h / 9 + 4]], 1.8, 0.6); for (let i = 0; i < 60; i++) { const x = rnd() * w, y = rnd() * h; pen([[x, y], [x + 4, y + 5], [x + 9, y + 9]], 1.1, 0.4); } });
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter; return tex;
}

/* --- the shapes --- */
// a ring: c centre, ru/rv half sizes across, U/V its two directions, w(a) → [bone, bone, how much of the second], push(a) extra size
function peopleShape() {
  const P = [], UV = [], SK = [], IX = [], KEY = []; let group = 0;
  const loft = (rings, o) => {
    const seg = o.seg, a0 = o.a0 ?? -Math.PI, a1 = o.a1 ?? Math.PI, R = PEOPLE_SHEET.rects[o.sheet || 'plain'], N = PEOPLE_SHEET.size, base = P.length / 3, m = o.mirror ? -1 : 1, g = o.group ?? ++group;
    let L = 0; const len = rings.map((r, i) => { if (i) L += Math.hypot(...r.c.map((v, k) => v - rings[i - 1].c[k])); return L; });
    rings.forEach((r, i) => {
      const U = r.U || [1, 0, 0], V = r.V || [0, 0, 1], from = r.a0 ?? a0, to = r.a1 ?? a1;
      for (let j = 0; j <= seg; j++) {
        const t = j / seg, a = from + (to - from) * t, k = 1 + (r.push ? r.push(a) : 0), n = r.sq || 1; let s = Math.sin(a), c = Math.cos(a); if (n !== 1) { s = Math.sign(s) * Math.abs(s) ** n; c = Math.sign(c) * Math.abs(c) ** n; }
        const ru = r.ru * k, rv = (c < 0 && r.rb != null ? r.rb : r.rv) * k, p = [0, 1, 2].map(q => r.c[q] + U[q] * s * ru + V[q] * c * rv); if (r.drop) p[1] += r.drop(a); if (o.floor != null) p[1] = Math.max(o.floor, p[1]);
        P.push(p[0] * m, p[1], p[2]); const v = o.v ? o.v(i / (rings.length - 1), len[i] / L) : r.v ?? len[i] / L;
        UV.push((R[0] + (0.01 + 0.98 * (o.mirror ? 1 - t : t)) * R[2]) / N, 1 - (R[1] + (0.012 + 0.976 * v) * R[3]) / PEOPLE_SHEET.tall);
        let [b0, b1, w1] = r.w ? r.w(a * m, a) : [r.b ?? o.b ?? 0, 0, 0]; if (o.mirror) { b0 = PB_MIRROR[b0]; b1 = PB_MIRROR[b1]; } SK.push(b0, b1, w1 || 0, r.slot ?? o.slot);
        KEY.push(`${g}|${Math.round(p[0] * m * 500)}|${Math.round(p[1] * 500)}|${Math.round(p[2] * 500)}`);
      }
    });
    const w = seg + 1, tri = (a, b, c) => { if ((m < 0) !== !!o.inside) IX.push(a, c, b); else IX.push(a, b, c); };
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) { const A = base + i * w + j, B = A + 1, C = A + w, D = C + 1; tri(A, C, B); tri(B, C, D); }
    return g;
  };
  const both = f => { f(false); f(true); };
  const done = T => {
    const n = P.length / 3, acc = new Map(), NR = new Float32Array(P.length), I = [];
    for (let i = 0; i < IX.length; i += 3) {
      const [a, b, c] = [IX[i] * 3, IX[i + 1] * 3, IX[i + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * nx + ny * ny + nz * nz < 1e-12) continue; I.push(IX[i], IX[i + 1], IX[i + 2]);
      for (const q of [IX[i], IX[i + 1], IX[i + 2]]) { let s = acc.get(KEY[q]); if (!s) acc.set(KEY[q], s = [0, 0, 0]); s[0] += nx; s[1] += ny; s[2] += nz; }
    }
    for (let i = 0; i < n; i++) { const s = acc.get(KEY[i]) || [0, 1, 0], l = Math.hypot(...s) || 1; NR.set([s[0] / l, s[1] / l, s[2] / l], i * 3); }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); G.setAttribute('normal', new T.BufferAttribute(NR, 3)); G.setAttribute('uv', new T.BufferAttribute(new Float32Array(UV), 2)); G.setAttribute('aSkin', new T.BufferAttribute(new Float32Array(SK), 4)); G.setIndex(I); return G;
  };
  return { loft, both, done, P };
}
const PB_MIRROR = [PB.pelvis, PB.chest, PB.head, PB.armL, PB.foreL, PB.armR, PB.foreR, PB.thighL, PB.shinL, PB.thighR, PB.shinR, PB.cloak, PB.footL, PB.footR, PB.toolB, PB.toolA];
const psmooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// arms and legs are made for one side (+x, the left) and mirrored
function peopleArms(M, rig, k, o) {
  const [sx, sy] = rig.shoulder, [ex, ey] = rig.elbow, [hx, hy, hz] = rig.wrist, n = Math.round(12 * k), B = PB, f = o.thin || 1;
  const row = (t, ru, rv, x, slot) => { const y = sy + 0.20 + (hy - sy - 0.20) * t, cx = x ?? (y > ey ? sx + (ex - sx) * (sy - y) / (sy - ey) : ex + (hx - ex) * (ey - y) / (ey - hy)), z = y > ey ? -0.03 : -0.04 + (hz + 0.04) * (ey - y) / (ey - hy);
    return { c: [cx, y, z], ru: ru * f, rv: rv * f, slot, v: t, w: () => { const sh = 1 - psmooth(sy - 0.42, sy + 0.16, y), el = 1 - psmooth(ey - 0.24, ey + 0.24, y); return y > ey + 0.3 ? [B.chest, B.armL, sh] : [B.armL, B.foreL, el]; } }; };
  M.both(mirror => {
    M.loft([row(0, 0.02, 0.02, sx - 0.24), row(0.02, 0.20, 0.23, sx - 0.17), row(0.07, 0.31, 0.345, sx - 0.06), row(0.17, 0.345, 0.37), row(0.30, 0.325, 0.335), row(0.42, 0.295, 0.30), row(0.50, 0.285, 0.29), row(0.58, 0.285, 0.285), row(0.70, 0.27, 0.27), row(0.83, 0.235, 0.24), row(0.90, 0.215, 0.225), row(0.955, 0.24, 0.25), row(1, 0.235, 0.245), row(0.985, 0.13, 0.14)], { seg: n, sheet: 'sleeve', slot: o.sleeve, mirror });
    const hand = (y, ru, rv, x = 0, z = 0) => ({ c: [hx + x, hy + y, hz + z], ru, rv, b: B.foreL }); // a loose fist
    M.loft([hand(0.06, 0.13, 0.135), hand(-0.06, 0.125, 0.14), hand(-0.16, 0.145, 0.19, 0, 0.01), hand(-0.30, 0.155, 0.215, -0.015, 0.02), hand(-0.42, 0.15, 0.20, -0.05, 0.02), hand(-0.50, 0.12, 0.17, -0.10, 0.02), hand(-0.54, 0.02, 0.03, -0.12, 0.02)], { seg: Math.max(6, Math.round(9 * k)), sheet: 'skin', slot: PS.skin, mirror });
    if (k > 0.7) M.loft([hand(-0.10, 0.03, 0.03, -0.02, 0.13), hand(-0.17, 0.065, 0.07, -0.05, 0.19), hand(-0.28, 0.065, 0.07, -0.10, 0.23), hand(-0.37, 0.05, 0.055, -0.14, 0.21), hand(-0.40, 0.01, 0.01, -0.15, 0.20)], { seg: 6, sheet: 'plain', slot: PS.skin, mirror });
  });
}
function peopleLegs(M, rig, k, skirt) {
  const [hx, hy] = rig.hip, [kx, ky] = rig.knee, [ax, ay, az] = rig.ankle, n = Math.round(12 * k), B = PB;
  const at = y => y > ky ? [hx + (kx - hx) * (hy - y) / (hy - ky), 0.03 * (hy - y) / (hy - ky)] : [kx + (ax - kx) * (ky - y) / (ky - ay), 0.03 + (az - 0.03) * (ky - y) / (ky - ay)];
  const row = (y, ru, rv, dz = 0) => { const [x, z] = at(y); return { c: [x, y, z + dz], ru, rv, w: () => y > hy - 0.5 ? [B.pelvis, B.thighL, 1 - psmooth(hy - 0.5, hy + 0.25, y)] : [B.thighL, B.shinL, 1 - psmooth(ky - 0.26, ky + 0.26, y)] }; };
  M.both(mirror => {
    if (!skirt) M.loft([row(hy + 0.12, 0.34, 0.36), row(hy - 0.55, 0.36, 0.38), row(hy - 1.05, 0.365, 0.385), row(ky + 0.36, 0.38, 0.40), row(ky + 0.10, 0.39, 0.42, 0.02), row(ky - 0.12, 0.375, 0.41, 0.02), row(ky - 0.27, 0.30, 0.33), row(ky - 0.30, 0.22, 0.24)], { seg: n, sheet: 'legs', slot: PS.legs, mirror });
    M.loft([row(ky - 0.18, 0.26, 0.28), row(ky - 0.45, 0.275, 0.315, -0.03), row(ky - 0.80, 0.265, 0.30, -0.04), row(ky - 1.20, 0.22, 0.245, -0.01), row(ay + 0.12, 0.195, 0.215), { ...row(ay - 0.04, 0.20, 0.23), w: () => [B.shinL, B.footL, 0.6] }], { seg: Math.max(7, n - 2), sheet: 'wrap', slot: PS.wrap, mirror });
    const foot = (z, y, ru, rv, x = 0) => ({ c: [ax + x, y, az + z], ru, rv, U: [1, 0, 0], V: [0, 1, 0], b: B.footL, sq: 0.86 });
    M.loft([foot(-0.30, 0.20, 0.03, 0.03), foot(-0.27, 0.20, 0.13, 0.17), foot(-0.12, 0.25, 0.195, 0.25), foot(0.06, 0.26, 0.205, 0.25), foot(0.24, 0.19, 0.205, 0.19, 0.01), foot(0.46, 0.14, 0.225, 0.145, 0.03), foot(0.64, 0.12, 0.185, 0.115, 0.04), foot(0.74, 0.11, 0.10, 0.08, 0.04), foot(0.77, 0.10, 0.01, 0.01, 0.04)], { seg: Math.max(7, n - 2), sheet: 'leather', slot: PS.leather, mirror, floor: 0 });
  });
}
// the head: half width, front and back at every height
const PEOPLE_SKULL = [[0.66, 0.02, 0.02, 0.02], [0.61, 0.20, 0.18, 0.24], [0.48, 0.355, 0.33, 0.42], [0.30, 0.435, 0.415, 0.52], [0.12, 0.455, 0.455, 0.55], [0.04, 0.45, 0.445, 0.54], [-0.05, 0.445, 0.425, 0.52], [-0.17, 0.44, 0.45, 0.47], [-0.29, 0.405, 0.455, 0.38], [-0.40, 0.355, 0.45, 0.29], [-0.49, 0.275, 0.435, 0.22], [-0.555, 0.17, 0.37, 0.16], [-0.58, 0.03, 0.2, 0.05]];
function skullAt(y) { const K = PEOPLE_SKULL; let i = 0; while (i < K.length - 2 && K[i + 1][0] > y) i++; const [a, b] = [K[i], K[i + 1]], t = Math.max(0, Math.min(1, (a[0] - y) / (a[0] - b[0]))); return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * t); }
function peopleHead(M, rig, k, o = {}) {
  const [, ny, nz] = rig.neck, cy = ny + 0.70, cz = nz + 0.08, B = PB, wide = o.wide || 1, n = Math.round(20 * k), H = (y, r = 1) => { const [rx, zf, zb] = skullAt(y); return { c: [0, cy + y, cz], ru: rx * r * wide, rv: zf * r, rb: zb * r, b: B.head }; };
  M.loft([[ny - 0.32, 0.27, 0.25], [ny, 0.225, 0.225], [ny + 0.20, 0.215, 0.225], [ny + 0.42, 0.24, 0.25]].map(([y, a, b], i) => ({ c: [0, y, nz + i * 0.02], ru: a, rv: b, w: () => [B.chest, B.head, i / 3] })), { seg: Math.round(10 * k), sheet: 'plain', slot: PS.skin });
  M.loft(PEOPLE_SKULL.map(([y]) => H(y)), { seg: n, sheet: 'head', slot: PS.face });
  const nose = (y, z, a, b) => ({ c: [0, cy + y, cz + z], ru: a, rv: b, b: B.head });
  M.loft([nose(0.02, 0.43, 0.035, 0.03), nose(-0.06, 0.455, 0.045, 0.06), nose(-0.13, 0.48, 0.065, 0.085), nose(-0.185, 0.475, 0.085, 0.10), nose(-0.215, 0.44, 0.05, 0.05)], { seg: Math.max(6, Math.round(8 * k)), sheet: 'plain', slot: PS.skin });
  if (k > 0.7) M.both(mirror => M.loft([[0.06, 0.02, 0.02], [0.03, 0.05, 0.085], [-0.06, 0.05, 0.09], [-0.15, 0.04, 0.05], [-0.18, 0.01, 0.01]].map(([y, a, b]) => ({ c: [0.45 * wide, cy + y, cz - 0.03], ru: a, rv: b, b: B.head })), { seg: 6, sheet: 'plain', slot: PS.skin, mirror }));
}
function peopleTrunk(M, rig, k, female) {
  const B = PB, n = Math.round(24 * k), [, wy] = rig.waist, [, hy] = rig.hip;
  const soft = (y, ru, rv, z = 0, v, o = {}) => ({ c: [0, y, z], ru, rv, v, ...o, w: a => {
    if (y > wy) return [B.pelvis, B.chest, psmooth(wy - 0.1, wy + 0.42, y)]; // below the belt the cloth follows the hips and, lower down, the leg under it
    const side = Math.sin(a), leg = side > 0 ? B.thighL : B.thighR, down = psmooth(hy + 0.1, hy - 1.0, y); return [B.pelvis, leg, down * (0.34 + 0.56 * Math.min(1, Math.abs(side) * 2.2))]; } });
  const pl = (n1, k1, n2, k2) => a => Math.cos(a * n1 + 0.7) * k1 + Math.cos(a * n2 + 1.9) * k2;
  if (female) {
    const R = [soft(5.92, 0.27, 0.25, -0.02, 0), soft(5.84, 0.42, 0.30, -0.02, 0.03), soft(5.72, 0.66, 0.35, -0.02, 0.06), soft(5.54, 0.80, 0.42, 0, 0.10), soft(5.28, 0.78, 0.50, 0.03, 0.145), soft(5.02, 0.73, 0.54, 0.05, 0.185), soft(4.72, 0.63, 0.46, 0.02, 0.235), soft(4.42, 0.58, 0.42, 0, 0.28), soft(4.24, 0.62, 0.46, 0, 0.31), soft(3.95, 0.78, 0.60, -0.01, 0.36), soft(3.5, 0.90, 0.72, -0.01, 0.44, { push: pl(9, 0.012, 5, 0.012) }), soft(2.8, 1.0, 0.84, 0, 0.56, { push: pl(9, 0.028, 5, 0.022) }), soft(2.0, 1.11, 0.95, 0, 0.70, { push: pl(9, 0.045, 5, 0.03) }), soft(1.2, 1.21, 1.05, 0, 0.85, { push: pl(9, 0.06, 5, 0.035) }), soft(0.46, 1.29, 1.13, 0, 0.985, { push: pl(9, 0.072, 5, 0.04), drop: a => 0.05 * Math.cos(a * 4 + 1) }), soft(0.50, 1.14, 0.99, 0, 1, { push: pl(9, 0.072, 5, 0.04) }), soft(1.4, 0.6, 0.5, 0, 1)];
    M.loft(R, { seg: n + 6, sheet: 'dress', slot: PS.cloth });
    M.loft([soft(4.50, 0.605, 0.445, 0, 0), soft(4.48, 0.64, 0.48, 0, 0.2), soft(4.36, 0.645, 0.485, 0, 0.8), soft(4.33, 0.60, 0.45, 0, 1)], { seg: n, sheet: 'leather', slot: PS.trim });
  } else {
    const R = [soft(6.08, 0.29, 0.27, -0.02, 0), soft(6.0, 0.46, 0.33, -0.03, 0.03), soft(5.87, 0.78, 0.40, -0.03, 0.07), soft(5.66, 0.99, 0.48, -0.02, 0.125), soft(5.35, 0.98, 0.55, 0.02, 0.205), soft(5.0, 0.90, 0.56, 0.04, 0.30), soft(4.6, 0.80, 0.54, 0.05, 0.41), soft(4.28, 0.74, 0.50, 0.03, 0.50), soft(4.10, 0.72, 0.49, 0.02, 0.545), soft(3.90, 0.80, 0.56, 0.01, 0.60), soft(3.5, 0.95, 0.72, 0, 0.71, { push: pl(8, 0.02, 5, 0.018) }), soft(3.05, 1.06, 0.84, 0, 0.84, { push: pl(8, 0.045, 5, 0.03) }), soft(2.58, 1.14, 0.94, 0, 0.985, { push: pl(8, 0.065, 5, 0.04), drop: a => 0.04 * Math.cos(a * 3 + 0.6) }), soft(2.62, 1.02, 0.82, 0, 1, { push: pl(8, 0.065, 5, 0.04) }), soft(3.3, 0.55, 0.42, 0, 1)];
    M.loft(R, { seg: n, sheet: 'tunic', slot: PS.cloth });
    M.loft([soft(4.24, 0.73, 0.50, 0.025, 0), soft(4.22, 0.775, 0.545, 0.025, 0.2), soft(4.04, 0.78, 0.55, 0.02, 0.8), soft(4.02, 0.73, 0.50, 0.02, 1)], { seg: n, sheet: 'leather', slot: PS.leather });
    if (k > 0.7) M.loft([[4.20, 0.05], [4.21, 0.10], [4.13, 0.12], [4.05, 0.10], [4.06, 0.05]].map(([y, r]) => ({ c: [0.08, y, 0.57], ru: r, rv: 0.05, b: B.pelvis })), { seg: 6, sheet: 'plain', slot: PS.trim });
  }
}

/* --- what is worn and what grows --- */
// a shell over the skull: rows of [height, how far out, half the opening for the face, extra width, extra back]
function peopleShell(M, rig, k, rows, o) {
  const [, ny, nz] = rig.neck, cy = ny + 0.70, cz = nz + 0.08, wide = o.wide || 1;
  return M.loft(rows.map(([y, out, open, dx = 0, db = 0, v, chest = 0], i) => { const [rx, zf, zb] = skullAt(Math.max(-0.40, y)); return { c: [0, cy + y, cz], ru: (rx + out) * wide + dx, rv: zf + out, rb: zb + out + db, a0: open, a1: Math.PI * 2 - open, v: v ?? i / (rows.length - 1), push: o.push && (a => o.push(a, i / (rows.length - 1))), w: () => [PB.head, PB.chest, chest] }; }), { seg: Math.round((o.seg || 18) * k), sheet: o.sheet, slot: o.slot, group: o.group });
}
const PEOPLE_PARTS = {
  man: k => { const M = peopleShape(), rig = PEOPLE_RIG.m; peopleLegs(M, rig, k); peopleTrunk(M, rig, k, false); peopleArms(M, rig, k, { sleeve: PS.cloth }); peopleHead(M, rig, k); return M; },
  woman: k => { const M = peopleShape(), rig = PEOPLE_RIG.f; peopleLegs(M, rig, k, true); peopleTrunk(M, rig, k, true); peopleArms(M, rig, k, { sleeve: PS.linen, thin: 0.86 }); peopleHead(M, rig, k, { wide: 0.94 }); return M; },
  // to the shoulders, parted; and short
  hairLong: k => { const M = peopleShape(), w = (a, t) => 0.05 * t * Math.cos(a * 9); peopleShell(M, PEOPLE_RIG.m, k, [[0.665, 0.02, 0], [0.63, 0.07, 0], [0.50, 0.09, 0], [0.34, 0.085, 0.02], [0.24, 0.075, 0.62], [0.10, 0.075, 1.02], [-0.10, 0.09, 1.22, 0, 0.03], [-0.34, 0.12, 1.24, 0.03, 0.10], [-0.58, 0.15, 1.26, 0.07, 0.10], [-0.76, 0.13, 1.30, 0.08, 0.06], [-0.74, 0.03, 1.34, 0.05, 0.02]], { sheet: 'hair', slot: PS.hair, push: w }); return M; },
  hairShort: k => { const M = peopleShape(); peopleShell(M, PEOPLE_RIG.m, k, [[0.665, 0.02, 0], [0.63, 0.065, 0], [0.50, 0.085, 0], [0.34, 0.08, 0.02], [0.24, 0.07, 0.60], [0.10, 0.065, 1.05], [-0.06, 0.06, 1.34], [-0.24, 0.06, 1.62], [-0.38, 0.05, 1.82], [-0.40, -0.02, 1.86]], { sheet: 'hair', slot: PS.hair, push: (a, t) => 0.03 * t * Math.cos(a * 11) }); return M; },
  beard: k => peopleBeard(k, [[-0.10, 0.02, 1.32, 1.12], [-0.20, 0.055, 1.34, 0.30], [-0.31, 0.085, 1.34, 0], [-0.42, 0.10, 1.30, 0], [-0.55, 0.09, 1.22, 0], [-0.68, 0.03, 1.12, 0], [-0.76, -0.10, 1.0, 0], [-0.74, -0.2, 0.9, 0]]),
  beardLong: k => peopleBeard(k, [[-0.10, 0.02, 1.34, 1.12], [-0.20, 0.065, 1.36, 0.30], [-0.31, 0.10, 1.36, 0], [-0.44, 0.125, 1.30, 0], [-0.60, 0.13, 1.2, 0], [-0.80, 0.08, 1.1, 0], [-1.02, -0.02, 1.0, 0], [-1.16, -0.16, 0.9, 0], [-1.12, -0.26, 0.9, 0]]),
  scarf: k => { const M = peopleShape(), rig = PEOPLE_RIG.f, [, ny, nz] = rig.neck, cy = ny + 0.70;
    peopleShell(M, rig, k, [[0.67, 0.02, 0], [0.64, 0.085, 0], [0.50, 0.105, 0], [0.36, 0.10, 0.02], [0.27, 0.095, 0.55], [0.10, 0.09, 1.0], [-0.10, 0.085, 1.28], [-0.30, 0.09, 1.62, 0, 0.03], [-0.44, 0.07, 1.98, -0.03, 0.05], [-0.50, 0.0, 2.2, -0.06, 0]], { sheet: 'scarf', slot: PS.scarf, wide: 0.95, push: (a, t) => 0.02 * t * Math.cos(a * 7) });
    const tail = (y, z, a, b, x = 0) => ({ c: [x, cy + y, nz - 0.40 + z], ru: a, rv: b, w: () => [PB.head, PB.chest, y < -0.7 ? 0.7 : 0.1] }); // the knot at the nape and its two ends
    M.loft([tail(-0.33, -0.06, 0.03, 0.03), tail(-0.38, -0.12, 0.15, 0.12), tail(-0.47, -0.13, 0.16, 0.13), tail(-0.55, -0.08, 0.05, 0.05)], { seg: 8, sheet: 'plain', slot: PS.scarf });
    M.both(mirror => M.loft([tail(-0.48, -0.10, 0.04, 0.03, 0.02), tail(-0.62, -0.18, 0.11, 0.035, 0.09), tail(-0.86, -0.20, 0.15, 0.03, 0.15), tail(-1.04, -0.17, 0.10, 0.02, 0.19), tail(-1.08, -0.16, 0.01, 0.01, 0.20)], { seg: 6, sheet: 'plain', slot: PS.scarf, mirror })); return M; },
  braid: k => { const M = peopleShape(), rig = PEOPLE_RIG.f, [, ny, nz] = rig.neck, cy = ny + 0.70;
    peopleShell(M, rig, k, [[0.665, 0.02, 0], [0.63, 0.07, 0], [0.50, 0.085, 0], [0.34, 0.08, 0.02], [0.24, 0.07, 0.66], [0.10, 0.065, 1.10], [-0.08, 0.06, 1.42], [-0.28, 0.06, 1.80, -0.02], [-0.42, 0.04, 2.2, -0.05], [-0.46, -0.04, 2.4, -0.08]], { sheet: 'hair', slot: PS.hair, wide: 0.95 });
    const R = [], z = nz - 0.52; for (let i = 0; i <= 14; i++) { const t = i / 14, y = -0.30 - t * 1.75, b = 0.10 + 0.035 * Math.abs(Math.sin(i * Math.PI / 2 + 0.6)); R.push({ c: [Math.sin(i * Math.PI / 2) * 0.025, cy + y, z - 0.03 * Math.sin(t * 3)], ru: i === 0 || i === 14 ? 0.03 : b * (1 - t * 0.35), rv: i === 0 || i === 14 ? 0.03 : b * 0.8 * (1 - t * 0.35), slot: i === 12 ? PS.trim : PS.hair, w: () => [PB.head, PB.chest, psmooth(-0.35, -0.95, y)] }); }
    M.loft(R, { seg: 7, sheet: 'hair', slot: PS.hair }); return M; },
  // over the shoulders, open in front, to the calves; the hood lies on the back
  cloak: k => { const M = peopleShape(), B = PB, n = Math.round(26 * k), fr = a => Math.cos(a); // a=0 is the front
    const R = (y, ru, rv, rb, open, v, o = {}) => ({ c: [0, y, -0.04], ru, rv, rb, a0: open, a1: Math.PI * 2 - open, v, ...o, w: () => { const d = psmooth(5.5, 2.6, y); return [B.chest, B.cloak, d]; } }), fl = (p, q) => a => p * Math.cos(a * 7 + 0.4) + q * Math.cos(a * 4);
    M.loft([R(6.16, 0.33, 0.33, 0.36, 0.30, 0), R(6.05, 0.50, 0.42, 0.46, 0.26, 0.04), R(6.00, 0.94, 0.55, 0.60, 0.28, 0.09), R(5.86, 1.26, 0.64, 0.68, 0.38, 0.14), R(5.60, 1.46, 0.72, 0.76, 0.58, 0.20), R(5.0, 1.52, 0.74, 0.84, 0.86, 0.32, { push: fl(0.012, 0.01) }), R(4.2, 1.46, 0.68, 0.92, 1.12, 0.46, { push: fl(0.03, 0.015) }), R(3.4, 1.45, 0.66, 1.02, 1.24, 0.63, { push: fl(0.05, 0.02) }), R(2.6, 1.47, 0.66, 1.12, 1.30, 0.80, { push: fl(0.07, 0.025) }), R(1.75, 1.52, 0.66, 1.22, 1.32, 0.985, { push: fl(0.085, 0.03), drop: a => 0.10 * fr(a * 3) }), R(1.80, 1.44, 0.6, 1.13, 1.34, 1, { push: fl(0.085, 0.03) }), R(2.6, 1.40, 0.6, 1.05, 1.32, 1, { push: fl(0.07, 0.025) }), R(3.4, 1.38, 0.6, 0.95, 1.26, 1, { push: fl(0.05, 0.02) }), R(4.2, 1.38, 0.62, 0.85, 1.14, 1, { push: fl(0.03, 0.015) }), R(5.0, 1.44, 0.66, 0.77, 0.88, 1), R(5.60, 1.38, 0.64, 0.69, 0.60, 1), R(5.86, 1.18, 0.56, 0.60, 0.40, 1)], { seg: n, sheet: 'cloak', slot: PS.cloak });
    const H = (t, r, s) => { const a = -1.9 + 3.8 * t; return { c: [Math.sin(a) * 0.52, 6.08 + 0.05 * Math.cos(a) - 0.10 * Math.abs(Math.sin(a)), -0.10 - Math.cos(a) * 0.40], U: [Math.sin(a) * 0.3, 0.95, -Math.cos(a) * 0.3], V: [Math.sin(a) * 0.95, -0.3, -Math.cos(a) * 0.95], ru: r, rv: r * s, b: B.chest }; };
    M.loft([0, 0.06, 0.2, 0.35, 0.5, 0.65, 0.8, 0.94, 1].map((t, i) => H(t, i === 0 || i === 8 ? 0.02 : 0.10 + 0.13 * Math.sin(t * Math.PI), 1.2)), { seg: 8, sheet: 'plain', slot: PS.cloak });
    M.loft([[0, 0.02], [0.02, 0.09], [0.07, 0.09], [0.09, 0.02]].map(([z, r]) => ({ c: [0, 5.86, 0.50 + z], ru: r, rv: r, U: [1, 0, 0], V: [0, 1, 0], b: B.chest })), { seg: 8, sheet: 'plain', slot: PS.trim }); return M; },
  apron: k => { const M = peopleShape(), B = PB, R = (y, ru, rv, half, v, o = {}) => ({ c: [0, y, 0], ru, rv, a0: -half, a1: half, v, ...o, w: a => { if (y > 4) return [B.pelvis, B.chest, y > 4.4 ? 0.3 : 0]; const s = Math.sin(a), d = psmooth(3.8, 2.7, y); return [B.pelvis, s > 0 ? B.thighL : B.thighR, d * (0.34 + 0.56 * Math.min(1, Math.abs(s) * 2.2))]; } }), pl = p => a => p * Math.cos(a * 9 + 0.7) + p * 0.5 * Math.cos(a * 5 + 1.9);
    M.loft([R(4.38, 0.64, 0.485, 0.86, 0), R(4.36, 0.69, 0.53, 0.86, 0.02), R(4.0, 0.84, 0.66, 0.84, 0.10), R(3.5, 0.96, 0.78, 0.80, 0.23, { push: pl(0.012) }), R(2.8, 1.06, 0.90, 0.76, 0.43, { push: pl(0.028) }), R(2.0, 1.17, 1.01, 0.70, 0.67, { push: pl(0.045) }), R(1.25, 1.265, 1.105, 0.67, 0.97, { push: pl(0.06) }), R(1.23, 1.22, 1.06, 0.67, 1, { push: pl(0.06) })], { seg: Math.round(14 * k), sheet: 'apron', slot: PS.linen }); return M; },
  cloakF: k => { const M = PEOPLE_PARTS.cloak(k), P = M.P; for (let i = 0; i < P.length; i += 3) { P[i] *= 0.88; P[i + 1] -= 0.17 * psmooth(1.5, 5, P[i + 1]); } return M; },
  collar: k => { const M = peopleShape(), R = (t, r) => { const a = -Math.PI + 2 * Math.PI * t, w = 1 + 0.10 * Math.cos(a * 11); return { c: [Math.sin(a) * 0.70, 6.02 - 0.16 * Math.abs(Math.sin(a)) - 0.20 * psmooth(0.2, 1, Math.cos(a)), -0.06 + Math.cos(a) * 0.50], U: [Math.sin(a) * 0.6, 0.8, Math.cos(a) * 0.6], V: [Math.sin(a) * 0.8, -0.6, Math.cos(a) * 0.8], ru: r * w, rv: r * w, b: PB.chest }; }; M.loft(Array.from({ length: Math.round(22 * k) + 1 }, (_, i, n = Math.round(22 * k)) => R(i / n, 0.20)), { seg: 7, sheet: 'fur', slot: PS.trim }); return M; },
  // a fur cap for the winter, a straw hat for the field, an iron cap with a nose guard for war
  cap: k => { const M = peopleShape(); peopleShell(M, PEOPLE_RIG.m, k, [[0.92, 0, 0], [0.90, 0.14, 0], [0.80, 0.28, 0], [0.62, 0.20, 0], [0.44, 0.13, 0], [0.36, 0.13, 0]], { sheet: 'plain', slot: PS.trim }); peopleShell(M, PEOPLE_RIG.m, k, [[0.44, 0.10, 0], [0.42, 0.19, 0], [0.32, 0.22, 0], [0.20, 0.20, 0], [0.16, 0.10, 0]], { sheet: 'fur', slot: PS.hair, push: a => 0.03 * Math.cos(a * 13) }); return M; },
  strawHat: k => { const M = peopleShape(); peopleShell(M, PEOPLE_RIG.m, k, [[0.86, 0, 0], [0.84, 0.18, 0], [0.72, 0.33, 0], [0.56, 0.17, 0], [0.38, 0.14, 0], [0.34, 0.34, 0], [0.27, 0.60, 0], [0.25, 0.58, 0], [0.33, 0.12, 0]], { sheet: 'straw', slot: PS.trim, push: a => 0.02 * Math.cos(a * 5) }); return M; },
  helmet: k => { const M = peopleShape(); peopleShell(M, PEOPLE_RIG.m, k, [[1.12, 0, 0], [1.02, 0.09, 0], [0.86, 0.24, 0], [0.70, 0.35, 0], [0.50, 0.14, 0], [0.30, 0.13, 0], [0.28, 0.17, 0], [0.18, 0.17, 0], [0.17, 0.10, 0]], { sheet: 'plain', slot: PS.iron }); const [, ny, nz] = PEOPLE_RIG.m.neck; M.loft([[0.26, 0.07], [0.10, 0.06], [-0.08, 0.05], [-0.13, 0.02]].map(([y, r]) => ({ c: [0, ny + 0.70 + y, nz + 0.66], ru: r, rv: 0.03, b: PB.head })), { seg: 5, sheet: 'plain', slot: PS.iron }); return M; },
  bag: k => { const M = peopleShape(), B = PB; // the strap goes from the right shoulder to the left hip
    const S = t => { const a = -0.72 + 1.75 * t; return { c: [Math.sin(a) * (0.86 + 0.06 * t), 5.86 - 1.86 * t, 0.10 + Math.cos(a) * 0.50 + 0.03], U: [0.55, 0.80, 0], V: [0.2, 0, 0.98], ru: 0.085, rv: 0.035, w: () => [B.pelvis, B.chest, 1 - t] }; };
    M.loft([0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1].map(S), { seg: 5, sheet: 'leather', slot: PS.trim });
    const b = (y, a, c) => ({ c: [0.80, y, 0.46], ru: a, rv: c, U: [0.80, 0, -0.60], V: [0.60, 0, 0.80], b: B.pelvis }); M.loft([b(4.02, 0.05, 0.03), b(4.0, 0.27, 0.10), b(3.80, 0.33, 0.15), b(3.55, 0.35, 0.17), b(3.36, 0.27, 0.13), b(3.33, 0.04, 0.03)], { seg: 9, sheet: 'leather', slot: PS.trim }); return M; }
};
// Things in the hands. The tool joint lies where the right hand grips; the handle goes along +y, the blade looks along +z.
const toolLoft = (M, pts, slot, o = {}) => M.loft(pts.map(([y, ru, rv, x = 0, z = 0]) => ({ c: [x, y, z], ru, rv, b: o.b ?? PB.toolA })), { seg: o.seg || 6, sheet: o.sheet || 'plain', slot });
const toolBar = (M, pts, slot, o = {}) => M.loft(pts.map(([x, y, z, r, r2]) => ({ c: [x, y, z], ru: r, rv: r2 ?? r, U: [0, -1, 0], V: [0, 0, 1], b: o.b ?? PB.toolA })), { seg: o.seg || 6, sheet: o.sheet || 'plain', slot }); // along x
Object.assign(PEOPLE_PARTS, {
  axe: k => { const M = peopleShape(); toolLoft(M, [[2.62, 0.02, 0.02], [2.60, 0.07, 0.09], [0.6, 0.055, 0.075], [-0.5, 0.06, 0.08], [-0.62, 0.075, 0.10], [-0.64, 0.02, 0.02]], PS.wood);
    M.loft([[-0.14, 0.02, 0.12], [-0.13, 0.10, 0.15], [0.16, 0.085, 0.16], [0.42, 0.05, 0.22], [0.66, 0.012, 0.36], [0.67, 0.002, 0.34]].map(([z, t, h]) => ({ c: [0, 2.32 - (h - 0.15) * 0.35, z], ru: t, rv: h, U: [1, 0, 0], V: [0, 1, 0], b: PB.toolA, sq: 0.7 })), { seg: 8, sheet: 'plain', slot: PS.iron }); return M; },
  hoe: k => { const M = peopleShape(); toolLoft(M, [[3.42, 0.02, 0.02], [3.40, 0.065, 0.065], [0.5, 0.055, 0.055], [-1.1, 0.06, 0.06], [-1.12, 0.02, 0.02]], PS.wood);
    M.loft([[-0.12, 0.10, 0.08], [0.10, 0.12, 0.07], [0.45, 0.24, 0.045], [0.80, 0.30, 0.02], [0.81, 0.28, 0.004]].map(([z, w, t]) => ({ c: [0, 3.30 - Math.max(0, z) * 0.42, z], ru: w, rv: t, U: [1, 0, 0], V: [0, 1, 0], b: PB.toolA })), { seg: 8, sheet: 'plain', slot: PS.iron }); return M; },
  spear: k => { const M = peopleShape(); toolLoft(M, [[4.6, 0.02, 0.02], [4.55, 0.055, 0.055], [0, 0.06, 0.06], [-3.0, 0.055, 0.055], [-3.05, 0.02, 0.02]], PS.wood); toolLoft(M, [[5.5, 0.005, 0.005], [5.1, 0.12, 0.03], [4.8, 0.15, 0.045], [4.6, 0.06, 0.05], [4.35, 0.075, 0.075]], PS.iron); return M; },
  shield: k => { const M = peopleShape(); M.loft([[0.30, 0.02], [0.28, 0.20], [0.16, 0.27], [0.15, 0.55], [0.08, 1.0], [0.02, 1.14], [-0.06, 1.12], [-0.02, 0.9], [0.04, 0.02]].map(([z, r], i) => ({ c: [0, 0, z], ru: r, rv: r, U: [-1, 0, 0], V: [0, 1, 0], b: PB.toolB, slot: i < 3 ? PS.iron : PS.trim })), { seg: Math.round(18 * k), sheet: 'plain', slot: PS.trim }); return M; },
  staff: k => { const M = peopleShape(); toolLoft(M, [[1.9, 0.02, 0.02], [1.86, 0.09, 0.09, 0.02], [1.5, 0.065, 0.065, -0.02], [0, 0.06, 0.06, 0.02], [-1.6, 0.055, 0.055, -0.02], [-3.3, 0.05, 0.05]], PS.wood); return M; },
  rod: k => { const M = peopleShape(); toolLoft(M, [[7.4, 0.012, 0.012, 0, -0.5], [4.5, 0.03, 0.03, 0, -0.1], [1.0, 0.05, 0.05], [-0.8, 0.06, 0.06], [-0.82, 0.01, 0.01]], PS.wood); return M; },
  knife: k => { const M = peopleShape(); toolLoft(M, [[0.72, 0.004, 0.01], [0.5, 0.015, 0.06], [0.12, 0.018, 0.065], [0.10, 0.05, 0.06], [-0.18, 0.045, 0.055], [-0.2, 0.01, 0.01]], PS.iron); return M; },
  logs: k => { const M = peopleShape(); for (const [y, z, r, t] of [[0, 0, 0.21, 0], [0.02, 0.40, 0.19, 0.05], [0.33, 0.20, 0.205, -0.04]]) { const L = 1.12 + t; M.loft([[-L, 0.01, 2], [-L, r, 2], [-L + 0.01, r, 0], [0, r * 1.05, 0], [L - 0.01, r, 0], [L, r, 2], [L, 0.01, 2]].map(([x, q, c]) => ({ c: [x, y + x * t * 0.5, z], ru: q, rv: q, U: [0, -1, 0], V: [0, 0, 1], b: PB.toolA, slot: c ? PS.linen : PS.wood })), { seg: 8, sheet: 'wrap', slot: PS.wood }); } return M; },
  sack: k => { const M = peopleShape(); toolLoft(M, [[-0.92, 0.05, 0.05], [-0.90, 0.42, 0.34], [-0.55, 0.62, 0.50, 0.02], [0.0, 0.64, 0.50, -0.01], [0.45, 0.50, 0.40], [0.72, 0.22, 0.19], [0.80, 0.13, 0.12], [0.94, 0.26, 0.22], [1.06, 0.20, 0.17], [1.04, 0.05, 0.05]], PS.linen, { seg: Math.round(12 * k), sheet: 'sleeve' }); toolLoft(M, [[0.86, 0.12, 0.11], [0.84, 0.17, 0.155], [0.77, 0.17, 0.155], [0.75, 0.12, 0.11]], PS.leather, { seg: 8 }); return M; },
  stone: k => { const M = peopleShape(); toolLoft(M, [[-0.42, 0.05, 0.05], [-0.38, 0.40, 0.30], [-0.05, 0.62, 0.44], [0.25, 0.50, 0.40, 0.05], [0.42, 0.24, 0.18, 0.05], [0.44, 0.02, 0.02]], PS.iron, { seg: 7 }); return M; },
  bucket: k => peopleBucket(peopleShape(), 0, 0, PB.toolA, k),
  // the yoke lies on the shoulders, two buckets hang from its ends (01-explore-clean)
  yoke: k => { const M = peopleShape(); toolBar(M, [[-2.42, -0.10, 0, 0.02], [-2.40, -0.10, 0, 0.09], [-1.5, 0.06, 0, 0.085], [-0.6, 0.13, 0, 0.11], [0, 0.13, -0.05, 0.12], [0.6, 0.13, 0, 0.11], [1.5, 0.06, 0, 0.085], [2.40, -0.10, 0, 0.09], [2.42, -0.10, 0, 0.02]], PS.wood); peopleBucket(M, -2.2, -2.15, PB.toolB, k, -2.2); peopleBucket(M, 2.2, -2.15, PB.toolB, k, 2.2); return M; },
  basket: k => { const M = peopleShape(); toolLoft(M, [[-0.42, 0.03, 0.03], [-0.40, 0.38, 0.32], [0.0, 0.52, 0.44], [0.20, 0.56, 0.47], [0.24, 0.52, 0.43], [0.08, 0.46, 0.38], [0.06, 0.02, 0.02]], PS.wood, { seg: Math.round(12 * k), sheet: 'straw' }); M.loft([0, 0.16, 0.33, 0.5, 0.67, 0.84, 1].map(t => { const a = Math.PI * t; return { c: [Math.cos(a) * 0.52, 0.18 + Math.sin(a) * 0.62, 0], ru: 0.05, rv: 0.05, U: [Math.cos(a), Math.sin(a), 0], V: [0, 0, 1], b: PB.toolA }; }), { seg: 5, sheet: 'plain', slot: PS.wood }); return M; }
});
function peopleBucket(M, x, y, b, k, hang) { // staves, two hoops, dark water, a rope to the yoke or a handle
  toolLoft(M, [[y - 0.50, 0.03, 0.03, x], [y - 0.48, 0.32, 0.32, x], [y + 0.36, 0.43, 0.43, x], [y + 0.37, 0.38, 0.38, x], [y + 0.24, 0.36, 0.36, x]], PS.wood, { b, seg: Math.round(12 * k), sheet: 'legs' });
  toolLoft(M, [[y + 0.25, 0.37, 0.37, x], [y + 0.25, 0.01, 0.01, x]], PS.iron, { b, seg: Math.round(12 * k) });
  for (const [h, r] of [[-0.26, 0.36], [0.16, 0.41]]) toolLoft(M, [[y + h - 0.05, r - 0.02, r - 0.02, x], [y + h - 0.04, r + 0.02, r + 0.02, x], [y + h + 0.04, r + 0.03, r + 0.03, x], [y + h + 0.05, r, r, x]], PS.leather, { b, seg: Math.round(12 * k) });
  if (hang != null) for (const s of [-1, 1]) M.loft([0, 1].map(t => ({ c: [x + s * 0.40 * (1 - t), y + 0.32 + t * 1.68, 0], ru: 0.03, rv: 0.03, b })), { seg: 4, sheet: 'plain', slot: PS.linen });
  else M.loft([0, 0.25, 0.5, 0.75, 1].map(t => { const a = Math.PI * t; return { c: [x + Math.cos(a) * 0.42, y + 0.32 + Math.sin(a) * 0.62, 0], ru: 0.035, rv: 0.035, U: [Math.cos(a), Math.sin(a), 0], V: [0, 0, 1], b }; }), { seg: 4, sheet: 'plain', slot: PS.linen });
  return M;
}
function peopleBeard(k, rows) { const M = peopleShape(), rig = PEOPLE_RIG.m, [, ny, nz] = rig.neck, cy = ny + 0.70, cz = nz + 0.08;
  // rows: height, how far out, how wide it goes to the ears, and the gap left for the lips
  M.loft(rows.map(([y, out, side, gap], i) => { const [rx, zf] = skullAt(Math.max(-0.42, y)), lip = gap ? 1 : 0; return { c: [0, cy + y, cz + (y < -0.42 ? 0.02 : 0)], ru: Math.max(0.05, rx + out * 0.8), rv: Math.max(0.06, zf + out - lip * 0.04), a0: -side, a1: side, v: i / (rows.length - 1), drop: a => gap ? -0.16 * psmooth(0.9, 0.3, Math.abs(a)) : 0.03 * Math.cos(a * 9), b: PB.head }; }), { seg: Math.round(16 * k), sheet: 'beard', slot: PS.hair });
  M.both(mirror => M.loft([[0, 0.02, 0], [0.06, 0.055, -0.01], [0.16, 0.05, -0.045], [0.24, 0.02, -0.10]].map(([x, r, d]) => ({ c: [x, cy - 0.255 + d, cz + 0.49 - x * 0.42], ru: r, rv: r * 0.9, U: [0, -1, 0], V: [0.35, 0, 0.94], b: PB.head })), { seg: 5, sheet: 'beard', slot: PS.hair, mirror })); return M; }
