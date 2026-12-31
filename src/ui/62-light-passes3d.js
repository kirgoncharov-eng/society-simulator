/* ---------- Light passes: soft contact shadows, a real glow, a lighter picture on a slow machine ---------- */
// They work on the finished frame of 62-painterly3d, on halves and quarters of it:
// 1. the shade things cast on what stands next to them (eaves, fences, crowns, feet) is read from the depth;
// 2. a window or a fire spreads its light in three widening rings;
// 3. if frames come late for a while, the picture steps down by itself and never flickers back.

// Leaves, grass and ears are drawn with a lighter pen: the last pass reads it from the alpha of the frame.
function softPen3D(mat, k) {
  const own = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    if (own) own(s, r);
    s.fragmentShader = s.fragmentShader.replace(/(#include <dithering_fragment>)\s*gl_FragColor\.a\s*=\s*[^;]+;/g, '$1');
    s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\ngl_FragColor.a = ${k.toFixed(2)};`);
  };
}

const LIGHT_QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

function initLightPasses3D(T) {
  const half = V3.postRT.texture.type === T.HalfFloatType;
  if (V3.isMob || !half) return null;
  const target = (type) => new T.WebGLRenderTarget(2, 2, { type, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false });
  const pass = (uniforms, fragmentShader) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms, vertexShader: LIGHT_QUAD_VS, fragmentShader });
  const P = {
    shade: target(T.UnsignedByteType), shadeSoft: target(T.UnsignedByteType),
    glow: [target(T.HalfFloatType), target(T.HalfFloatType), target(T.HalfFloatType), target(T.HalfFloatType)],
    rise: [target(T.HalfFloatType), target(T.HalfFloatType), target(T.HalfFloatType)]
  };
  P.shadeMat = pass({
    tDepth: { value: V3.postRT.depthTexture }, uTexel: { value: new T.Vector2(1, 1) }, uNear: { value: 2 }, uFar: { value: 6200 },
    uTan: { value: new T.Vector2(1, 1) }, uPx: { value: 1 }, uUp: { value: new T.Vector3(0, 1, 0) }, uCamY: { value: 0 }, uWaterY: { value: WATER_Y }
  }, `
    uniform sampler2D tDepth; uniform vec2 uTexel, uTan; uniform float uNear, uFar, uPx, uCamY, uWaterY; uniform vec3 uUp;
    varying vec2 vUv;
    float lin(vec2 uv){ float z = texture2D(tDepth, uv).r * 2.0 - 1.0; return (2.0 * uNear * uFar) / max(1e-4, uFar + uNear - z * (uFar - uNear)); }
    vec3 at(vec2 uv, float d){ return vec3((uv * 2.0 - 1.0) * uTan * d, -d); }
    vec3 at(vec2 uv){ return at(uv, lin(uv)); }
    void main(){
      float d = lin(vUv);
      vec3 p = at(vUv, d);
      // The sea and the sky take no shade; the far island has only the big one.
      if (d > 2600.0 || uCamY + dot(p, uUp) < uWaterY - 0.1) { gl_FragColor = vec4(1.0, 1.0, 1.0, clamp(d / 3000.0, 0.0, 1.0)); return; }
      vec3 l = at(vUv - vec2(uTexel.x, 0.0)), r = at(vUv + vec2(uTexel.x, 0.0)), u = at(vUv + vec2(0.0, uTexel.y)), b = at(vUv - vec2(0.0, uTexel.y));
      vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(b.z - p.z) < abs(u.z - p.z) ? p - b : u - p;
      vec3 n = normalize(cross(dx, dy));
      float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
      float small = 0.0, wide = 0.0;
      for (int i = 0; i < 7; i++) {
        float k = (float(i) + 0.5) / 7.0, a = turn + float(i) * 2.399963;
        vec2 dir = vec2(cos(a), sin(a));
        vec3 v = at(vUv + dir * uTexel * clamp(2.8 * sqrt(k) * uPx / d, 1.0, 42.0)) - p;
        float dd = dot(v, v), f = max(0.0, 1.0 - dd / 10.5);
        small += f * f * max(0.0, dot(v, n) - 0.04 - d * 0.0005) / (dd + 0.10) * 2.15;
        a += 1.1; dir = vec2(cos(a), sin(a));
        v = at(vUv + dir * uTexel * clamp(13.0 * sqrt(k) * uPx / d, 2.0, 92.0)) - p;
        dd = dot(v, v); f = max(0.0, 1.0 - dd / 220.0);
        wide += f * f * max(0.0, dot(v, n) - 0.22 - d * 0.0011) / (dd + 1.8) * 7.6;
      }
      gl_FragColor = vec4(clamp(1.0 - small / 7.0 * 1.75, 0.18, 1.0), clamp(1.0 - wide / 7.0 * 1.35, 0.26, 1.0), 1.0, clamp(d / 3000.0, 0.0, 1.0));
    }`);
  // Eight-bit distance is too coarse to keep edges, so the smoothing reads the depth itself.
  P.softMat = pass({ tShade: { value: P.shade.texture }, tDepth: { value: V3.postRT.depthTexture }, uTexel: { value: new T.Vector2(1, 1) }, uNear: { value: 2 }, uFar: { value: 6200 } }, `
    uniform sampler2D tShade, tDepth; uniform vec2 uTexel; uniform float uNear, uFar; varying vec2 vUv;
    float lin(vec2 uv){ float z = texture2D(tDepth, uv).r * 2.0 - 1.0; return (2.0 * uNear * uFar) / max(1e-4, uFar + uNear - z * (uFar - uNear)); }
    void main(){
      float d = lin(vUv), w = 1.0; vec2 s = texture2D(tShade, vUv).rg;
      for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++) {
        vec2 q = vUv + (vec2(float(x), float(y)) - 0.5) * uTexel;
        float k = exp(-abs(lin(q) - d) / (0.35 + d * 0.004));
        s += texture2D(tShade, q).rg * k; w += k;
      }
      gl_FragColor = vec4(s / w, 1.0, 1.0);
    }`);
  P.brightMat = pass({ tDiffuse: { value: null }, uTexel: { value: new T.Vector2(1, 1) }, uFrom: { value: 1.0 } }, `
    uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uFrom; varying vec2 vUv;
    vec3 pick(vec2 o){ vec3 c = min(texture2D(tDiffuse, vUv + o * uTexel).rgb, vec3(9.0)); float m = max(c.r, max(c.g, c.b));
      if (uFrom > 0.0) c *= max(0.0, m - uFrom) / max(m, 1e-4); return c; }
    void main(){ gl_FragColor = vec4((pick(vec2(-1.0)) + pick(vec2(1.0, -1.0)) + pick(vec2(-1.0, 1.0)) + pick(vec2(1.0)) + pick(vec2(0.0)) * 2.0) / 6.0, 1.0); }`);
  P.riseMat = pass({ tWide: { value: null }, tNear: { value: null }, uTexel: { value: new T.Vector2(1, 1) }, uK: { value: 1 } }, `
    uniform sampler2D tWide, tNear; uniform vec2 uTexel; uniform float uK; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tWide, vUv).rgb * 4.0;
      for (int i = 0; i < 4; i++) { vec2 o = i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(-1.0, 0.0) : i == 2 ? vec2(0.0, 1.0) : vec2(0.0, -1.0);
        c += texture2D(tWide, vUv + o * uTexel).rgb * 2.0; vec2 q = vec2(o.x + o.y, o.y - o.x); c += texture2D(tWide, vUv + q * uTexel).rgb; }
      gl_FragColor = vec4(texture2D(tNear, vUv).rgb + c / 16.0 * uK, 1.0); }`);
  return P;
}

function sizeLightPasses3D(pw, ph) {
  const P = V3.lightPasses; if (!P) return;
  const w2 = Math.max(1, pw >> 1), h2 = Math.max(1, ph >> 1);
  P.shade.setSize(w2, h2); P.shadeSoft.setSize(w2, h2);
  P.glow.forEach((t, i) => t.setSize(Math.max(1, pw >> (i + 2)), Math.max(1, ph >> (i + 2))));
  P.rise.forEach((t, i) => t.setSize(Math.max(1, pw >> (i + 2)), Math.max(1, ph >> (i + 2))));
}

function drawLightPasses3D() {
  const P = V3.lightPasses, r = V3.ren, quad = V3.postQuad, own = quad.material;
  const draw = (mat, to) => { quad.material = mat; r.setRenderTarget(to); r.render(V3.postScene, V3.postCam); };
  const cam = V3.cam, tan = Math.tan(cam.fov * Math.PI / 360);
  if (V3.picture > 0) {
    const u = P.shadeMat.uniforms;
    u.uTexel.value.set(1 / P.shade.width, 1 / P.shade.height);
    u.uNear.value = cam.near; u.uFar.value = cam.far; u.uTan.value.set(tan * cam.aspect, tan);
    u.uPx.value = P.shade.height / (2 * tan); u.uCamY.value = cam.position.y;
    u.uUp.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse);
    draw(P.shadeMat, P.shade);
    const s = P.softMat.uniforms;
    s.uTexel.value.copy(u.uTexel.value); s.uNear.value = cam.near; s.uFar.value = cam.far;
    draw(P.softMat, P.shadeSoft);
  }
  const b = P.brightMat.uniforms;
  for (let i = 0; i < P.glow.length; i++) {
    const from = i ? P.glow[i - 1] : V3.postRT;
    b.tDiffuse.value = from.texture; b.uFrom.value = i ? 0 : 1.12; b.uTexel.value.set(1 / from.width, 1 / from.height);
    draw(P.brightMat, P.glow[i]);
  }
  const up = P.riseMat.uniforms;
  for (let i = P.rise.length - 1; i >= 0; i--) {
    const wide = i === P.rise.length - 1 ? P.glow[i + 1] : P.rise[i + 1];
    up.tWide.value = wide.texture; up.tNear.value = P.glow[i].texture; up.uTexel.value.set(1 / wide.width, 1 / wide.height); up.uK.value = 0.86;
    draw(P.riseMat, P.rise[i]);
  }
  quad.material = own;
}

/* ---------- The shadows are drawn anew every other frame ---------- */
// Half of all the triangles of a frame went into the shadow map. At sixty frames a second a shade that is one frame old is
// not seen; when the view jumps or widens, it is drawn at once.
const SHADE_TURN = { n: 0, x: 0, z: 0, half: 0 };
function shadowTurn3D() {
  const M = V3.ren.shadowMap; if (!M.enabled) return; const q = SHADE_TURN, t = V3.ctl.target, jump = Math.hypot(t.x - q.x, t.z - q.z) > 12 || q.half !== V3.shHalf;
  M.autoUpdate = false; q.n = (q.n + 1) % 2; if (q.n && !jump) return; q.x = t.x; q.z = t.z; q.half = V3.shHalf; M.needsUpdate = true;
}

/* ---------- The picture steps down by itself when frames come late ---------- */
// 2: everything. 1: no mirrored banks, a coarser grain of the screen. 0: no contact shadows and no near grass either.
// If all the steps together brought nothing (a tablet saving its battery shows thirty frames whatever is drawn), the full
// picture comes back for good.
const PICTURE = { at: 0, from: 0, n: 0, slow: 0, wait: 2, was: null, done: false };
function setPicture3D(level, ratio) { V3.picture = level; if (Math.abs(V3.ren.getPixelRatio() - ratio) > 0.01) { V3.ren.setPixelRatio(ratio); size3D(); } }
function watchPicture3D(now) {
  if (V3.picture == null) V3.picture = window.__winterFast === 'rough' ? 0 : 2; // the quick checks look at places, not at light
  const P = PICTURE, gap = now - P.at; P.at = now;
  if (V3.isMob || P.done || window.__fullPicture || window.__winterFast) return;
  if (document.hidden || gap > 4000 || gap <= 0) { P.from = now; P.n = P.slow = 0; return; }
  P.n++; if (gap > 24) P.slow++;
  const span = now - P.from; if (span < 4000 || P.n < 6) return;
  const mean = span / P.n, late = P.slow > P.n * 0.7; P.from = now; P.n = P.slow = 0;
  if (P.wait > 0) { P.wait--; return; } // the world is still being built
  if (!late) return;
  if (!V3.picture) { if (P.was && mean > P.was.mean * 0.86) setPicture3D(P.was.level, P.was.ratio); P.done = true; return; }
  const ratio = V3.ren.getPixelRatio(); P.was ||= { mean, level: V3.picture, ratio }; P.wait = 1;
  setPicture3D(V3.picture - 1, Math.min(ratio, V3.picture === 2 ? 1.5 : 1.2));
}
