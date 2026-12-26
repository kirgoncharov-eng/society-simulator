/* ---------- Grass underfoot ---------- */
// It grows by itself around what the camera looks at: the card reads the height of the ground and its painted
// colour, so a tuft is always the colour of the meadow under it. Where people trod a path, dug a bed or built,
// the painted ground differs from the bare island — and no grass stands there. In winter a few dry stalks
// stick out of the snow.

function bladeTuft3D(T, blades, steps) {
  const pos = [], tall = [], idx = [], r = leafRandom3D(blades * 17 + steps);
  for (let i = 0; i < blades; i++) {
    const a = i / blades * Math.PI * 2 + r() * 0.8, face = a + Math.PI / 2 + (r() - 0.5) * 1.2, ox = Math.cos(a) * 0.20 * r(), oz = Math.sin(a) * 0.20 * r(), h = 0.62 + r() * 0.55, lean = 0.20 + r() * 0.36, w = steps > 1 ? 0.046 : 0.075, base = pos.length / 3;
    for (let s = 0; s < steps; s++) { const t = s / steps, x = ox + Math.cos(a) * lean * t * t, z = oz + Math.sin(a) * lean * t * t, ww = w * (1 - t * 0.5);
      pos.push(x - Math.cos(face) * ww, h * t, z - Math.sin(face) * ww, x + Math.cos(face) * ww, h * t, z + Math.sin(face) * ww); tall.push(t, t); }
    pos.push(ox + Math.cos(a) * lean, h, oz + Math.sin(a) * lean); tall.push(1);
    for (let s = 0; s < steps - 1; s++) { const q = base + s * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    const q = base + (steps - 1) * 2; idx.push(q, q + 1, base + steps * 2);
  }
  return { pos, tall, idx };
}

function initMeadow3D(T) {
  if (V3.isMob || !V3.ren.capabilities.isWebGL2 || window.__winterFast === 'rough') return; // the quick checks of the scenes look at people and places
  const M0 = new T.DataTexture(new Uint8Array(4), 1, 1, T.RGBAFormat); M0.needsUpdate = true;
  const M = V3.meadow = { beds: [], baseTex: new T.CanvasTexture(V3.terrCv), heights: null, builds: -1,
    u: { uHigh: { value: null }, uBare: { value: null }, uPainted: { value: V3.tex }, uWind: V3.kit.windUniform, uSnow: V3.kit.snowUniform, uSpring: { value: 0 }, uGust: { value: 1 }, uYard: { value: M0 }, uYardAt: { value: new T.Vector4() }, uYardWide: { value: 0 }, uPage: V3.pageUniform ||= { value: 0 } } };
  if (T.SRGBColorSpace) M.baseTex.colorSpace = T.SRGBColorSpace;
  M.u.uBare.value = M.baseTex;
  for (const [side, step, blades, steps, near, far, tall] of [[120, 0.56, 6, 2, 70, 118, 0.80], [168, 1.46, 5, 1, 240, 350, 1.02]]) {
    const { pos, tall: up, idx } = bladeTuft3D(T, blades, steps), geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    geo.setAttribute('aTall', new T.Float32BufferAttribute(up, 1)); geo.setIndex(idx);
    const own = { uFocus: { value: new T.Vector2() }, uStep: { value: step }, uReach: { value: side * step * 0.5 }, uGrow: { value: 1 } };
    const mat = new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide });
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, M.u, own);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 aCell; attribute float aTall;
uniform vec2 uFocus; uniform float uStep, uReach, uGrow, uSnow, uSpring; uniform vec4 uWind, uYardAt; uniform float uYardWide, uPage; uniform highp sampler2D uHigh; uniform sampler2D uBare, uPainted, uYard;
varying vec3 vBlade;
float mh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(i), mh(i + vec2(1.0, 0.0)), f.x), mix(mh(i + vec2(0.0, 1.0)), mh(i + vec2(1.0)), f.x), f.y); }
float land(vec2 at){ vec2 g = clamp(at / 1000.0, 0.0, 0.9999) * ${(HEIGHT_N - 1).toFixed(1)}; ivec2 i = ivec2(g); vec2 f = fract(g);
  float a = texelFetch(uHigh, i, 0).r, b = texelFetch(uHigh, i + ivec2(1, 0), 0).r, c = texelFetch(uHigh, i + ivec2(0, 1), 0).r, d = texelFetch(uHigh, i + ivec2(1, 1), 0).r;
  return f.x + f.y < 1.0 ? a + (b - a) * f.x + (c - a) * f.y : d + (c - d) * (1.0 - f.x) + (b - d) * (1.0 - f.y); }`)
        .replace('#include <begin_vertex>', `
vec2 cell = floor(uFocus / uStep) + aCell;
vec2 at = (cell + 0.12 + 0.76 * vec2(mh(cell), mh(cell + 19.7))) * uStep;
float dice = mh(cell + 5.3), turn = mh(cell + 41.1) * 6.2832, y0 = land(at), clump = mn(at * 0.075) * 0.62 + mn(at * 0.31 + 7.0) * 0.38;
vec2 suv = vec2(at.x / 1000.0, 1.0 - at.y / 1000.0);
vec3 bare = textureLod(uBare, suv, 0.0).rgb, painted = textureLod(uPainted, suv, 0.0).rgb;
float trod = smoothstep(0.045, 0.125, distance(sqrt(bare), sqrt(painted)));
float grows = (1.0 - trod) * smoothstep(${(WATER_Y + 1.7).toFixed(2)}, ${(WATER_Y + 3.4).toFixed(2)}, y0) * (1.0 - smoothstep(15.0, 26.0, y0));
grows *= step(dice, mix(0.30 + clump * 0.95, 0.05 + clump * 0.16, smoothstep(0.2, 0.8, uSnow)));
grows *= 1.0 - smoothstep(0.78, 1.0, length(at - uFocus) / uReach);
float short_ = 1.0;
if (uYardWide > 0.0) { // on the painted floor of a yard grass is trodden down
  vec2 d = at - uYardAt.xy, q = vec2(d.x * uYardAt.z + d.y * uYardAt.w, d.y * uYardAt.z - d.x * uYardAt.w) / uYardWide;
  if (max(abs(q.x), abs(q.y)) < 1.0) { float a = textureLod(uYard, vec2(q.x * 0.5 + 0.5, 0.5 - q.y * 0.5), 2.0).a; short_ = 1.0 - smoothstep(0.10, 0.46, a); short_ *= mix(0.62, 1.0, smoothstep(0.55, 0.95, length(q))); }
}
float size = short_ * grows * uGrow * (0.50 + clump * 0.72 + mh(cell + 77.0) * 0.40) * (1.0 - 0.28 * uSnow) * ${tall.toFixed(2)};
vec3 transformed = vec3(at.x, y0 - 0.06, at.y);
if (size > 0.06) {
  float cs = cos(turn), sn = sin(turn);
  vec3 b0 = position * size; b0.xz = mat2(cs, -sn, sn, cs) * b0.xz * 1.28;
  float gust = sin(at.x * 0.10 + at.y * 0.08 - uWind.x * 2.1) * 0.6 + sin(at.x * 0.31 - uWind.x * 3.7 + turn) * 0.4;
  b0.xz += uWind.yz * (0.10 + 0.24 * gust) * uWind.w * aTall * aTall * size;
  transformed += b0;
}
float dry = mn(at * 0.045 + 31.0);
vec3 leaf = bare * mix(vec3(0.86, 0.96, 0.86), vec3(1.08, 1.01, 0.86), dry * 0.8 + (mh(cell + 3.0) - 0.5) * 0.5);
leaf = mix(leaf, vec3(0.33, 0.25, 0.14), smoothstep(0.2, 0.8, uSnow));
leaf *= mix(vec3(1.0), vec3(0.88, 0.90, 0.76), uPage * (1.0 - uSnow));
vBlade = leaf * mix(0.78, 1.20, aTall) * (0.90 + 0.20 * mh(cell + 61.0));`)
        ;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBlade;').replace('#include <color_fragment>', 'diffuseColor.rgb = vBlade;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.06;'); // the pen of the final pass does not outline grass
    };
    // The bed is a round of grass laid in tiles: the corners of the square, where nothing ever grows, are left out, and a
    // tile the eye does not see is not drawn.
    const K = 4, w = side / K, tiles = [];
    for (let ty = 0; ty < K; ty++) for (let tx = 0; tx < K; tx++) {
      const cells = []; for (let j = ty * w; j < (ty + 1) * w; j++) for (let i = tx * w; i < (tx + 1) * w; i++) { const x = Math.floor(i) - side / 2, z = Math.floor(j) - side / 2; if (Math.hypot(x, z) < side / 2 + 1.5) cells.push(x, z); }
      if (!cells.length) continue; const g = new T.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'aTall']) g.setAttribute(k, geo.attributes[k]); g.setAttribute('aCell', new T.InstancedBufferAttribute(new Float32Array(cells), 2)); g.instanceCount = cells.length / 2;
      const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; V3.scene.add(mesh); tiles.push({ mesh, x: ((tx + 0.5) * w - side / 2) * step, z: ((ty + 0.5) * w - side / 2) * step, r: w * step * 0.75 + 3 });
    }
    M.beds.push({ tiles, own, near, far, first: steps > 1 });
  }
}

function meadow3D() {
  const M = V3.meadow; if (!M || !V3.heights) return;
  if (M.heights !== V3.heights) {
    M.heights = V3.heights; M.u.uHigh.value?.dispose();
    const t = new THREE.DataTexture(Float32Array.from(V3.heights), HEIGHT_N, HEIGHT_N, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; M.u.uHigh.value = t;
  }
  if (M.builds !== V3.terrBaseBuilds) { M.builds = V3.terrBaseBuilds; M.baseTex.needsUpdate = true; }
  const yard = V3.yardDetail, ym = yard?.mesh; M.u.uYardWide.value = ym && V3.yardFloor ? 17 : 0;
  if (ym && V3.yardFloor) { M.u.uYard.value = V3.yardFloor; M.u.uYardAt.value.set(ym.position.x, ym.position.z, Math.cos(-ym.rotation.y), Math.sin(-ym.rotation.y)); }
  const cam = V3.cam.position, tg = V3.ctl.target, dist = cam.distanceTo(tg), dx = tg.x - cam.x, dz = tg.z - cam.z, flat = Math.hypot(dx, dz) || 1;
  M.ball ||= new THREE.Sphere(); M.eye ||= new THREE.Frustum(); M.look ||= new THREE.Matrix4(); V3.cam.updateMatrixWorld(); M.eye.setFromProjectionMatrix(M.look.multiplyMatrices(V3.cam.projectionMatrix, V3.cam.matrixWorldInverse));
  for (const b of M.beds) {
    const show = dist < b.far && !(V3.picture === 0 && b.first); if (!show) { for (const t of b.tiles) t.mesh.visible = false; continue; }
    const ahead = Math.min(b.own.uReach.value * 0.24, dist * 0.10); // more of the meadow lies beyond the centre of the picture
    b.own.uFocus.value.set(tg.x + dx / flat * ahead, tg.z + dz / flat * ahead);
    b.own.uGrow.value = 1 - Math.max(0, Math.min(1, (dist - b.near) / (b.far - b.near)));
    const f = b.own.uFocus.value; for (const t of b.tiles) { const x = f.x + t.x, z = f.y + t.z; M.ball.center.set(x, Math.max(0, gh(x, z)), z); M.ball.radius = t.r + 5; t.mesh.visible = M.eye.intersectsSphere(M.ball); }
  }
}
