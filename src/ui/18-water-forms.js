/* ---------- Water and sky, painted: washes, brush strokes, a foam edge, clouds in rows ---------- */
// The sea is not a mirror here but gouache: a few washes that grow deeper from the shore, strokes laid over them, a cream edge
// that laps, and two or three broken lines that follow the shore. The strokes keep their size on the screen at any distance.

// One map of the whole island: R depth, G distance to the shore (minus on land), B and A the river: along the stream and across it
function buildWaterMap3D(T, W0) {
  const N = 320, cell = 1000 / N, wet = new Uint8Array(N * N), depth = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const h = gh((i + 0.5) * cell, (j + 0.5) * cell); depth[j * N + i] = Math.max(0, Math.min(1, (WATER_Y - h) / 3.6)); wet[j * N + i] = h < WATER_Y ? 1 : 0; }
  // exact distances by rows, then by columns
  const far = want => {
    const D = new Float32Array(N * N), v = new Int32Array(N), z = new Float32Array(N + 1), f = new Float32Array(N);
    for (let k = 0; k < N * N; k++) D[k] = wet[k] === want ? 1e9 : 0;
    const line = (from, step) => {
      for (let q = 0; q < N; q++) f[q] = D[from + q * step];
      let k = 0; v[0] = 0; z[0] = -1e18; z[1] = 1e18;
      for (let q = 1; q < N; q++) { let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = 1e18; }
      for (let q = 0, m = 0; q < N; q++) { while (z[m + 1] < q) m++; D[from + q * step] = (q - v[m]) * (q - v[m]) + f[v[m]]; }
    };
    for (let j = 0; j < N; j++) line(j * N, 1); for (let i = 0; i < N; i++) line(i, N);
    return D;
  };
  const A = far(1), B = far(0); let S = new Float32Array(N * N); for (let k = 0; k < N * N; k++) S[k] = (Math.min(400, Math.sqrt(A[k])) - Math.min(400, Math.sqrt(B[k]))) * cell;
  for (let t = 0; t < 2; t++) { const R = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) s += S[Math.max(0, Math.min(N - 1, j + b)) * N + Math.max(0, Math.min(N - 1, i + a))]; R[j * N + i] = s / 9; } S = R; }
  const river = (W0.river || []).filter(p => p[0] > -900), out = new Uint16Array(N * N * 4), half = T.DataUtils.toHalfFloat, len = [0];
  for (let k = 1; k < river.length; k++) len[k] = len[k - 1] + Math.hypot(river[k][0] - river[k - 1][0], river[k][1] - river[k - 1][1]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) * cell, z = (j + 0.5) * cell, k = j * N + i; let along = 0, across = 90;
    if (river.length > 1) { // rows of the river lie twenty apart
      const q = (z - river[0][1]) / 20, a = Math.max(0, Math.min(river.length - 2, Math.floor(q))), f = q - a; along = len[a] + (len[a + 1] - len[a]) * f; across = x - (river[a][0] + (river[a + 1][0] - river[a][0]) * Math.max(0, Math.min(1, f)));
      const past = Math.max(0, -q, q - river.length + 1) * 20; if (past) across = Math.hypot(across, past * 1.4); across = Math.max(-90, Math.min(90, across));
    }
    out[k * 4] = half(depth[k]); out[k * 4 + 1] = half(S[k]); out[k * 4 + 2] = half(along); out[k * 4 + 3] = half(across);
  }
  const tex = new T.DataTexture(out, N, N, T.RGBAFormat, T.HalfFloatType);
  tex.magFilter = tex.minFilter = T.LinearFilter; tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping; tex.needsUpdate = true;
  return tex;
}

// A sheet of strokes that joins at its edges. R light strokes, G dark strokes, B a soft uneven wash
let waterInkTex3D = null;
function waterInk3D(T) {
  if (waterInkTex3D) return waterInkTex3D;
  const N = 512, rnd = formRoll3D('water ink'), layer = draw => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); draw(g); return g.getImageData(0, 0, N, N).data; };
  // a stroke is a flat crescent: pointed at both ends, thicker where the brush leaned
  const stroke = (g, x, y, l, w, bend, a) => { g.fillStyle = `rgba(255,255,255,${a})`; for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { if (x + dx + l < 0 || x + dx - l > N || y + dy + 40 < 0 || y + dy - 40 > N) continue; g.beginPath(); g.moveTo(x + dx - l, y + dy + bend * 0.6); g.bezierCurveTo(x + dx - l * 0.4, y + dy - bend - w, x + dx + l * 0.35, y + dy - bend - w * 0.7, x + dx + l, y + dy + bend * 0.5); g.bezierCurveTo(x + dx + l * 0.35, y + dy - bend + w * 0.5, x + dx - l * 0.4, y + dy - bend + w * 0.7, x + dx - l, y + dy + bend * 0.6); g.fill(); } };
  const many = (n, l0, l1, w0, w1) => g => { for (let i = 0; i < n; i++) { const x = rnd() * N, y = (i + rnd()) / n * N, l = l0 + rnd() * (l1 - l0), w = w0 + rnd() * (w1 - w0), b = 1.5 + rnd() * 4.5, a = 0.55 + rnd() * 0.45; stroke(g, x, y, l, w, b, a); if (rnd() < 0.45) stroke(g, x + l * (0.9 + rnd() * 0.5), y + 5 + rnd() * 6, l * 0.42, w * 0.7, b * 0.6, a * 0.9); } };
  const R = layer(many(56, 14, 46, 0.9, 2.7)), G = layer(many(54, 20, 64, 1.0, 3.0));
  const B = layer(g => { g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); for (let i = 0; i < 150; i++) { const x = rnd() * N, y = rnd() * N, r = 24 + rnd() * 74, v = rnd() < 0.5 ? '255,255,255' : '0,0,0'; for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { if (x + dx + r < 0 || x + dx - r > N || y + dy + r < 0 || y + dy - r > N) continue; const q = g.createRadialGradient(x + dx, y + dy, r * 0.15, x + dx, y + dy, r); q.addColorStop(0, `rgba(${v},0.16)`); q.addColorStop(0.7, `rgba(${v},0.10)`); q.addColorStop(1, `rgba(${v},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); } } });
  const D = new Uint8Array(N * N * 4); for (let k = 0; k < N * N; k++) { D[k * 4] = R[k * 4]; D[k * 4 + 1] = G[k * 4]; D[k * 4 + 2] = B[k * 4]; D[k * 4 + 3] = 255; }
  const t = waterInkTex3D = new T.DataTexture(D, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

let waterBlotTex3D = null;
function waterBlot3D(T) { if (!waterBlotTex3D) { waterBlotTex3D = waterInk3D(T).clone(); waterBlotTex3D.anisotropy = 1; waterBlotTex3D.needsUpdate = true; } return waterBlotTex3D; } // the same sheet, read softly

function waterMat3D(T) {
  const empty = new T.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1, T.RGBAFormat); empty.needsUpdate = true;
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uDrift: { value: new T.Vector2() }, uDepth: { value: empty }, uInk: { value: waterInk3D(T) }, uBlot: { value: waterBlot3D(T) },
      uDeepCol: { value: new T.Color(0x163d58) }, uMidCol: { value: new T.Color(0x286783) }, uShallowCol: { value: new T.Color(0x5ea9ad) },
      uSkyCol: { value: new T.Color(0xb8d4e8) }, uSunCol: { value: new T.Color(0xffe4b2) }, uSunDir: { value: new T.Vector3(-0.6, 0.42, 0.45).normalize() },
      uFogCol: { value: new T.Color(0x1e3547) }, uFogNear: { value: 1250 }, uFogFar: { value: 3400 },
      uFrozen: { value: 0 }, uNight: { value: 0 }, uDusk: { value: 0 }, uRain: { value: 0 }, uSimple: { value: 0 }
    },
    vertexShader: `
      varying vec3 vWorld; varying float vDist;
      void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; vec4 mv = viewMatrix * wp; vDist = -mv.z; gl_Position = projectionMatrix * mv; }
    `,
    fragmentShader: `
      uniform float uTime, uFogNear, uFogFar, uFrozen, uNight, uDusk, uRain, uSimple;
      uniform vec2 uDrift;
      uniform sampler2D uDepth, uInk, uBlot;
      uniform vec3 uDeepCol, uMidCol, uShallowCol, uSkyCol, uSunCol, uSunDir, uFogCol;
      varying vec3 vWorld; varying float vDist;
      float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      // the sheet at the scale that suits the distance: two neighbouring scales, one passing into the other
      vec3 ink(vec2 q, vec2 dx, vec2 dy, float lv) {
        float l0 = floor(uSimple < 0.5 ? lv : lv + 0.5), f = uSimple < 0.5 ? smoothstep(0.36, 0.64, lv - l0) : 0.0, a = 1.0 / (52.0 * exp2(l0)), b = a * 0.5;
        vec3 s = vec3(0.0); // both are read only in the narrow belt where one passes into the other
        if (f < 0.999) s = texture2DGradEXT(uInk, q * a + l0 * 0.37, dx * a, dy * a).rgb;
        if (f > 0.001) s = mix(s, texture2DGradEXT(uInk, q * b + l0 * 0.37 + 0.37, dx * b, dy * b).rgb, f);
        return s;
      }
      float line(float d, float at, float w, float aa) { return smoothstep(w + aa, w - aa * 0.2, abs(d - at)); }
      void main() {
        vec2 P = vWorld.xz, uv = P / 1000.0;
        float inMap = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        vec4 M = texture2D(uDepth, clamp(uv, 0.002, 0.998));
        vec2 rim = min(uv, 1.0 - uv); float depth = mix(1.0, M.r, inMap * mix(1.0, smoothstep(0.0, 0.07, min(rim.x, rim.y)), smoothstep(0.20, 0.55, M.r))), shore = mix(400.0, M.g, inMap);
        if (depth <= 0.002) discard;
        float still = 1.0 - uFrozen, near = 1.0 - smoothstep(320.0, 1500.0, vDist), day = 1.0 - uNight;

        // the strokes lie along the crests and are carried by the wind; on the river they run with the stream
        const vec2 ax = vec2(0.94, 0.342);
        float lv = clamp(log2(max(vDist, 1.0) / 92.0), 0.0, 5.0), river = inMap * (1.0 - smoothstep(17.0, 27.0, abs(M.a)));
        vec2 q = vec2(dot(P, ax), dot(P, vec2(-ax.y, ax.x))), dx = dFdx(q), dy = dFdy(q);
        vec2 flow = vec2(dot(uDrift, ax), dot(uDrift, vec2(-ax.y, ax.x))) * 1.6;
        float bob = sin(uTime * 0.45 + q.x * 0.021 + q.y * 0.034);
        vec3 a = ink(q * vec2(1.0, 1.25) + vec2(bob * 1.4, -uTime * 1.1) - flow, dx, dy * vec2(1.0, 1.25), lv);
        float wash = texture2D(uBlot, P / 410.0 + uTime * 0.0012).b, gate = texture2D(uBlot, P / 236.0 - uTime * vec2(0.0031, 0.0022)).b;
        vec3 b = a;
        if (uSimple < 0.5 && uFrozen < 0.985) b = ink(q * vec2(0.83, 1.0) + vec2(-bob * 1.8 + 19.0, uTime * 0.7 + 7.0) - flow * 0.7, dx, dy, lv + 0.35);
        if (river > 0.01 && uFrozen < 0.985) {
          vec2 r = vec2(M.b, M.a), rx = vec2(dFdx(M.b), dFdx(M.a)), ry = vec2(dFdy(M.b), dFdy(M.a)); // along, across
          vec3 c = ink(r * vec2(0.9, 1.5) - vec2(uTime * 5.2, 0.0), rx, ry, lv), e = uSimple < 0.5 ? ink(r * vec2(0.7, 1.2) - vec2(uTime * 3.4, -11.0), rx, ry, lv + 0.35) : c;
          a = mix(a, c, river); b = mix(b, e, river); gate = mix(gate, 0.62, river);
        }
        vec2 px = dFdx(P), py = dFdy(P);
        // ice: rich glacial blue-slate ice (linear HDR calibrated!) with soft frost-drift patches and pressure cracks
        vec3 ice = vec3(0.0);
        if (uFrozen > 0.01) {
          float drift = smoothstep(0.36, 0.72, wash * 0.56 + gate * 0.44), w1 = abs(texture2DGradEXT(uBlot, P / 170.0 + 0.31, px / 170.0, py / 170.0).b - 0.5), w2 = abs(texture2DGradEXT(uBlot, P.yx / 96.0 + 0.67, px.yx / 96.0, py.yx / 96.0).b - 0.5);
          float crack = max(smoothstep(0.012, 0.002, w1), smoothstep(0.008, 0.001, w2) * 0.58) * (1.0 - drift * 0.55) * near;
          ice = mix(vec3(0.09, 0.16, 0.27), vec3(0.28, 0.36, 0.48), drift * 0.86);
          ice = mix(ice, vec3(0.42, 0.50, 0.62), a.r * 0.26 * near);
          ice = mix(ice, vec3(0.05, 0.09, 0.17), crack * 0.68);
          ice = mix(ice, vec3(0.04, 0.07, 0.14), uNight * 0.72);
        }
        vec3 col = ice; float foam = 0.0;
        if (uFrozen < 0.985) {
        float open = smoothstep(0.40, 0.66, gate);
        float light = max(a.r, b.r * 0.8) * (0.10 + 0.90 * open) * still, dark = max(a.g * 0.9, b.g) * (0.35 + 0.65 * (1.0 - open * 0.6)) * still;

        // smooth continuous depth gradient: dark wet bed -> shallow -> mid -> deep (Bad North / Townscaper)
        float dw = clamp(depth + (wash - 0.5) * 0.12 * smoothstep(0.02, 0.22, depth), 0.0, 1.0);
        vec3 wetBed = mix(vec3(0.24, 0.25, 0.21), vec3(0.10, 0.14, 0.20), uNight * 0.78);
        col = mix(wetBed, uShallowCol, smoothstep(0.01, 0.16, dw));
        col = mix(col, uMidCol, smoothstep(0.14, 0.44, dw));
        col = mix(col, uDeepCol, smoothstep(0.42, 0.90, dw));
        col *= 0.94 + wash * 0.12;

        vec3 V = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(V.y, 0.0), 3.2);
        col = mix(col, uSkyCol, fres * 0.32 * (0.8 + 0.4 * wash));
        // strokes: a dark one is the trough of a wave, a light one its back turned to the sky
        float strong = mix(0.28, 0.88, near) * smoothstep(0.04, 0.18, depth + river * 0.1);
        col = mix(col, uDeepCol * mix(0.82, 0.72, day), dark * 0.38 * strong);
        col = mix(col, mix(uSkyCol * 1.04, vec3(0.30, 0.38, 0.50), uNight * 0.75), light * 0.36 * strong);
        // the sun lies on the water in flecks, not as a mirror
        vec3 L = normalize(uSunDir); float path = pow(max(dot(normalize(vec3(-V.x, V.y * 0.9, -V.z)), L), 0.0), 9.0);
        col += uSunCol * light * path * (0.88 - uNight * 0.45) * (0.4 + 0.6 * near) * (1.0 - uRain * 0.7);

        // soft, noise-broken organic foam edge (zero hard white cutout, zero ink line on water!)
        if (shore < 34.0 || depth < 0.08) {
          float aa = max(length(vec2(dFdx(M.g), dFdy(M.g))), 0.12), lap = sin(uTime * 0.85 + gate * 13.0 + P.x * 0.05) * 0.5 + 0.5;
          float brk = texture2DGradEXT(uBlot, P / 74.0 + 0.2, px / 74.0, py / 74.0).b;
          float brk2 = uSimple < 0.5 ? texture2DGradEXT(uBlot, P / 43.0 + 0.55, px / 43.0, py / 43.0).b : brk;
          float edge = 0.85 + lap * 0.95 + (brk - 0.5) * 2.4 + (brk2 - 0.5) * 1.1 - river * 0.5;
          float seen = inMap * still * (1.0 - smoothstep(480.0, 1280.0, vDist));
          float shoreFade = smoothstep(0.004, 0.032, depth);
          float foamMask = smoothstep(edge + aa * 1.8 + 0.65, max(0.0, edge - aa * 0.6 - 0.25), shore) * smoothstep(0.32, 0.68, brk * 0.58 + brk2 * 0.42);
          foam = foamMask * shoreFade * mix(1.0, 0.38, river) * inMap * still;
          float out1 = shore - lap * 1.3 + (gate - 0.5) * 8.5;
          float rings = line(out1, 4.8, 0.06 + 0.30 * smoothstep(0.42, 0.66, brk), aa * 1.6) * smoothstep(0.42, 0.52, brk) * 0.42;
          if (uSimple < 0.5) {
            float brk3 = texture2DGradEXT(uBlot, P / 118.0 + 0.83, px / 118.0, py / 118.0).b;
            rings += line(out1, 9.6, 0.05 + 0.24 * smoothstep(0.48, 0.68, brk2), aa * 1.6) * smoothstep(0.48, 0.56, brk2) * 0.28 + line(out1, 16.0, 0.04 + 0.20 * smoothstep(0.52, 0.70, brk3), aa * 1.6) * smoothstep(0.52, 0.60, brk3) * 0.18;
          }
          vec3 cream = mix(vec3(0.90, 0.89, 0.82), vec3(0.24, 0.30, 0.40), uNight * 0.75);
          col = mix(col, cream, rings * (1.0 - river) * seen * shoreFade);
          col = mix(col, cream, foam * 0.62);
        }

        // drops open rings on the water
        if (uRain > 0.02 && vDist < 230.0 && uSimple < 0.5) {
          float r = 0.0, wide = max(length(abs(px) + abs(py)), 0.01); for (int k = 0; k < 2; k++) { float cell = k == 0 ? 6.0 : 9.5; vec2 g = P / cell + float(k) * 4.7, c = floor(g); float t = uTime * 0.75 + h1(c) * 9.0, n = floor(t), f = t - n, w = wide / cell + 0.006; vec2 o = vec2(h1(c + n * 1.7), h1(c + n * 2.3 + 5.0)) * 0.44 + 0.28; r += smoothstep(w * 1.6, 0.0, abs(length(g - c - o) - f * 0.20)) * (1.0 - f) * step(h1(c + n), uRain * 0.6); }
          col = mix(col, uSkyCol, clamp(r, 0.0, 1.0) * 0.38 * still * (1.0 - smoothstep(110.0, 230.0, vDist)));
        }

        col = mix(col, ice, uFrozen * 0.90);
        }
        col *= mix(vec3(1.0), vec3(0.30, 0.37, 0.56), uDusk); // the lamp of the scene does not reach this card by itself
        float shoreAlpha = smoothstep(0.002, 0.095, depth) * 0.88 + smoothstep(0.22, 0.68, depth) * 0.10;
        float alpha = clamp(mix(max(shoreAlpha, foam * 0.48), smoothstep(0.004, 0.06, depth) * 0.94, uFrozen), 0.0, 1.0);
        col = mix(col, uFogCol, smoothstep(uFogNear, uFogFar, vDist));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

// A ribbon of clouds all round the horizon. R how much light a place gets, G the cloud itself, B the pen, A its turn: clouds with a high number come only with bad weather
let cloudTex3D = null;
function cloudBelt3D(T) {
  if (cloudTex3D) return cloudTex3D;
  const W = 2048, H = 384, rnd = formRoll3D('clouds'), cv = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d', { willReadFrequently: true }); };
  const L = cv(), M = cv(), P = cv(), R = cv(); for (const g of [M, P]) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); } L.fillStyle = '#777'; L.fillRect(0, 0, W, H); R.fillStyle = '#000'; R.fillRect(0, 0, W, H);
  const wrap = f => { for (const dx of [-W, 0, W]) f(dx); };
  const cloud = (x, base, w, h, rank, small) => {
    const puffs = [], n = Math.round(5 + w / 26); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 - 1, up = Math.pow(1 - t * t, 0.75); puffs.push([x + t * w * 0.5, base - h * up * (0.35 + rnd() * 0.32), h * (0.17 + 0.23 * up) * (0.85 + rnd() * 0.4)]); if (up > 0.5) puffs.push([x + t * w * 0.42 + (rnd() - 0.5) * 20, base - h * up * (0.62 + rnd() * 0.26), h * (0.13 + 0.16 * up)]); }
    puffs.sort((a, b) => a[1] - b[1]);
    wrap(dx => { if (x + dx + w < 0 || x + dx - w > W) return; for (const [px, py, r] of puffs) { const X = px + dx;
      M.fillStyle = '#fff'; M.beginPath(); M.arc(X, py, r, 0, 7); M.fill(); R.fillStyle = `rgb(${rank},${rank},${rank})`; R.beginPath(); R.arc(X, py, r, 0, 7); R.fill();
      const g = L.createLinearGradient(X - r * 0.5, py - r, X + r * 0.35, py + r); g.addColorStop(0, '#fff'); g.addColorStop(0.42, '#d8d8d8'); g.addColorStop(0.60, '#8e8e8e'); g.addColorStop(1, '#585858'); L.fillStyle = g; L.beginPath(); L.arc(X, py, r + 1, 0, 7); L.fill();
      P.fillStyle = '#000'; P.beginPath(); P.arc(X, py, r, 0, 7); P.fill(); P.strokeStyle = 'rgba(255,255,255,0.8)'; P.lineWidth = small ? 1.3 : 1.8; const s = 3.4 + rnd() * 0.5; P.beginPath(); P.arc(X, py, r - 0.8, s, s + 1.5 + rnd() * 1.1); P.stroke(); }
    });
  };
  const all = []; // rank: how cloudy the day must be for this one; the rarest go down first, or a hidden cloud bites a piece out of a visible one
  for (let i = 0; i < 17; i++) { const s = 0.55 + rnd() * 0.9; all.push([(i + rnd() * 0.8) / 17 * W, H * (0.93 + rnd() * 0.04), 150 * s + 80, 84 * s + 20, 40 + (i * 7 % 17) * 11, true]); }
  for (let i = 0; i < 9; i++) { const s = 0.7 + rnd() * 0.75; all.push([(i + 0.2 + rnd() * 0.6) / 9 * W, H * (0.80 + rnd() * 0.09), 200 * s + 60, 120 * s + 24, 30 + (i * 4 % 9) * 22, false]); }
  for (const c of all.sort((a, b) => b[4] - a[4])) cloud(...c);
  const im = [L, M, P, R].map(g => g.getImageData(0, 0, W, H).data), D = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4, o = ((H - 1 - y) * W + x) * 4; for (let c = 0; c < 4; c++) D[o + c] = im[c][k]; }
  const t = cloudTex3D = new T.DataTexture(D, W, H, T.RGBAFormat); t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

function skyDome3D(T) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uHorizon: { value: new T.Color(0x9ab8cc) }, uMidSky: { value: new T.Color(0x5b82a6) }, uZenith: { value: new T.Color(0x27476c) },
      uSunCol: { value: new T.Color(0xffe1a8) }, uSunDir: { value: new T.Vector3(-0.6, 0.35, 0.45).normalize() }, uSunGlow: { value: 0.45 },
      uComet: { value: 0.0 }, uCometDir: { value: new T.Vector3(0.42, 0.38, -0.82).normalize() },
      uBelt: { value: cloudBelt3D(T) }, uInk: { value: waterInk3D(T) }, uDrift: { value: new T.Vector2() }, uClouds: { value: 0.5 }, uNight: { value: 0 }, uRain: { value: 0 }, uSimple: { value: 0 }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform vec3 uHorizon, uMidSky, uZenith, uSunCol, uSunDir, uCometDir;
      uniform float uSunGlow, uComet, uClouds, uNight, uRain, uSimple;
      uniform vec2 uDrift; uniform sampler2D uBelt, uInk;
      varying vec3 vDir;
      // one row of clouds; the seam of the angle must not blur the sheet, so its scale is given by hand
      vec4 row(vec3 d, float turn, float top, float at, float wide, vec2 gx, vec2 gy) {
        vec2 uv = vec2(at * wide + turn, d.y / top); if (uv.y > 1.0 || uv.y < 0.0) return vec4(0.0);
        vec2 s = vec2(wide, 1.0 / top); return texture2DGradEXT(uBelt, uv, gx * s, gy * s);
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0), blot = texture2D(uInk, d.xz * 0.9 / (0.35 + h)).b - 0.5;
        float hw = h + blot * 0.05;
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.24, hw));
        col = mix(col, uZenith, smoothstep(0.20, 0.78, hw));
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunCol * (pow(sunAmt, 14.0) * 0.38 + pow(sunAmt, 96.0) * 0.55) * uSunGlow;
        // thin strokes high up
        if (h > 0.10 && uSimple < 0.5) { vec2 p = d.xz / (h + 0.12); float s = texture2D(uInk, p * vec2(0.16, 0.42) + uDrift * 0.0004).r * smoothstep(0.52, 0.66, texture2D(uInk, p * 0.11 + 0.4).b); col = mix(col, mix(uHorizon * 1.12, uSunCol, 0.25 * (1.0 - uNight)), s * 0.40 * smoothstep(0.10, 0.24, h) * (1.0 - uNight * 0.6)); }
        // two rows of cumulus
        float at = atan(d.z, d.x) / 6.2831853; vec2 gx = vec2(length(dFdx(d.xz)) / 6.2831853, dFdx(d.y)), gy = vec2(length(dFdy(d.xz)) / 6.2831853, dFdy(d.y));
        vec3 lit = mix(vec3(0.97, 0.94, 0.88), uSunCol, 0.35), shade = mix(uMidSky, uHorizon, 0.55) * 0.92; lit = mix(lit, uHorizon * 1.15, uRain * 0.75); lit = mix(lit, uMidSky * 1.5 + 0.02, uNight * 0.88); shade = mix(shade, uMidSky * 0.9, uNight * 0.6);
        for (int k = 0; k < 2; k++) {
          vec4 c = k == 0 ? row(d, 0.37 + uDrift.x * 0.00003, 0.22, at, 2.0, gx, gy) : row(d, uDrift.x * 0.00006, 0.40, at, 1.0, gx, gy);
          float on = c.g * smoothstep(c.a - 0.03, c.a + 0.05, uClouds) * (k == 0 ? 0.72 : 0.90) * smoothstep(0.0, 0.035, h);
          vec3 body = mix(shade, lit, smoothstep(0.30, 0.86, c.r + (sunAmt - 0.5) * 0.18)); body = mix(body, shade * 0.62, c.b * 0.42 * (1.0 - uNight * 0.6)); body = mix(uHorizon, body, smoothstep(0.0, 0.16, h) * 0.45 + 0.55);
          col = mix(col, body, on);
        }
        if (uComet > 0.01) {
          vec3 cDir = normalize(uCometDir), tAxis = normalize(vec3(-0.36, 0.52, -0.77)), rel = d - cDir;
          float cCore = pow(max(dot(d, cDir), 0.0), 420.0), cHalo = pow(max(dot(d, cDir), 0.0), 64.0) * 0.38, along = dot(rel, tAxis), perp = length(rel - tAxis * along);
          float tail = smoothstep(0.0, 0.03, along) * (1.0 - smoothstep(0.04, 0.28, along)) * exp(-pow(perp / mix(0.008, 0.036, clamp(along / 0.26, 0.0, 1.0)), 2.0)) * 0.55;
          col += vec3(1.0, 0.92, 0.74) * (cCore * 1.4 + cHalo + tail) * uComet;
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new T.Mesh(new T.SphereGeometry(3500, 32, 20), mat); mesh.position.set(500, 0, 500); mesh.frustumCulled = false;
  return { mesh, mat };
}
