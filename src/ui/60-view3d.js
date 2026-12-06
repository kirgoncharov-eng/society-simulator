/* ---------- 3D view (Stage 2.1 — sunlit diorama, shadows, living water, Л1 forest, weather & village life) ---------- */
const V3 = {
  on: false, ready: false, loading: false, texAt: 0, texKey: '', objAt: 0, treeKey: '', wallsKey: '',
  heights: null, seed: null, shHalf: 0, prevPos: new Map(), lastRender: 0
};
const URL3 = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js'];
function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
function set3D(on) {
  $('v2d').classList.toggle('on', !on); $('v3d').classList.toggle('on', on);
  $('v2d').setAttribute('aria-pressed', String(!on)); $('v3d').setAttribute('aria-pressed', String(on));
  document.body.classList.toggle('flat', !on);
  V3.wanted = on;
  if (typeof hideWayTip === 'function') hideWayTip(true);
  if (!on) { V3.on = false; $('camZoom').value = Math.round(100 * Math.log(vt.z) / Math.log(5)); cv.style.visibility = ''; if (V3.ren) V3.ren.domElement.style.display = 'none'; $('v3lab').hidden = true; $('v3msg').hidden = true; return; }
  if (V3.ready) { $('v3msg').hidden = true; V3.on = true; cv.style.visibility = 'hidden'; V3.ren.domElement.style.display = ''; $('v3lab').hidden = false; size3D(); syncCameraZoom(); return; }
  if (V3.loading) return;
  V3.loading = true; $('v3msg').hidden = false; $('v3msg').textContent = 'Загружаю 3D…';
  (async () => {
    try {
      if (!window.THREE) await loadScript(URL3[0]);
      if (!THREE.OrbitControls) await loadScript(URL3[1]);
      if (V3.wanted) {
        init3D();
        V3.ready = true;
        set3D(true);
      }
    } catch (e) {
      $('v3msg').textContent = 'Не удалось загрузить 3D-библиотеку. Проверьте интернет и нажмите «3D» ещё раз.';
    } finally {
      V3.loading = false;
    }
  })();
}
function cellH(t) { return t === 's' ? -16 : t === 'b' ? 0.3 : t === 'h' ? 29 : t === 'f' ? 3.6 : t === 'w' ? -9 : t === 'r' || t === 'm' ? 0.7 : 1.8; }
function buildHeights(W0) {
  const n = 101, H = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i * 10, z = j * 10;
    let s = 0, w = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ci = Math.min(49, Math.max(0, Math.floor(x / 20) + di)), cj = Math.min(49, Math.max(0, Math.floor(z / 20) + dj));
      const cx = ci * 20 + 10, cz = cj * 20 + 10, ww = 1 / (1 + Math.hypot(cx - x, cz - z) / 10);
      s += cellH(W0.ter[cj * 50 + ci]) * ww; w += ww;
    }
    let h = s / w;
    const r = W0.river; if (r) { const k = Math.min(r.length - 1, Math.max(0, Math.round((z + 20) / 20))), d = Math.abs(x - r[k][0]); if (d < 22) h = Math.min(h, -9 * (1 - d / 22) + h * (d / 22)); }
    h += Math.sin(x * 0.031 + z * 0.017) * 0.85 + Math.cos(z * 0.027 - x * 0.013) * 0.85;
    H[j * n + i] = h;
  }
  return H;
}
function gh(x, z) {
  const H = V3.heights; if (!H) return 0;
  const fx = Math.min(99.999, Math.max(0, x / 10)), fz = Math.min(99.999, Math.max(0, z / 10)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, n = 101;
  return H[j * n + i] * (1 - u) * (1 - v) + H[j * n + i + 1] * u * (1 - v) + H[(j + 1) * n + i] * (1 - u) * v + H[(j + 1) * n + i + 1] * u * v;
}
function makeGrainTex(T, vertical = false, strength = 18) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, 128, 128);
  let seed = vertical ? 9137 : 4219;
  const rnd0 = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 64; i++) {
    const v = 236 - Math.floor(rnd0() * strength);
    g.fillStyle = `rgb(${v},${v - 2},${v - 5})`;
    if (vertical) g.fillRect(Math.floor(rnd0() * 128), 0, 1 + Math.floor(rnd0() * 3), 128);
    else g.fillRect(0, Math.floor(rnd0() * 128), 128, 1 + Math.floor(rnd0() * 3));
  }
  // Subtle plank/course seams
  g.fillStyle = 'rgba(70,52,32,0.12)';
  for (let p = 0; p < 128; p += 16) {
    if (vertical) g.fillRect(p, 0, 1, 128);
    else g.fillRect(0, p, 128, 1);
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
function makeWaterBump(T) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), img = g.createImageData(256, 256), d = img.data;
  const tau = Math.PI * 2;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = x / 256 * tau, v = y / 256 * tau;
    const h = Math.sin(u * 4 + v * 2) * 0.35 + Math.cos(u * 3 - v * 5) * 0.25 + Math.sin(u * 8 + v * 6) * 0.2 + Math.cos(u * 12 - v * 9) * 0.12;
    const val = Math.max(0, Math.min(255, Math.round(128 + h * 110)));
    const idx = (y * 256 + x) * 4;
    d[idx] = d[idx + 1] = d[idx + 2] = val; d[idx + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(34, 34);
  return tex;
}
function makeParticleTex(T) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.65)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return new T.CanvasTexture(c);
}
function gableRoofGeo(T, ridgeAlongZ, overX = 0.08, overZ = 0.12) {
  const hx = 0.5 + overX, hz = 0.5 + overZ;
  const tris = [], uvs = [];
  const tri = (a, b, c, ua, ub, uc) => {
    tris.push(...a, ...b, ...c);
    uvs.push(...ua, ...ub, ...uc);
  };
  const quad = (a, b, c, d) => {
    tri(a, b, c, [0, 0], [1, 0], [1, 1]);
    tri(a, c, d, [0, 0], [1, 1], [0, 1]);
  };
  if (ridgeAlongZ) {
    const fl = [-hx, 0, hz], fr = [hx, 0, hz], bl = [-hx, 0, -hz], br = [hx, 0, -hz];
    const tf = [0, 1, hz], tb = [0, 1, -hz];
    quad(bl, fl, tf, tb);
    quad(fr, br, tb, tf);
    tri(fl, fr, tf, [0, 0], [1, 0], [0.5, 1]);
    tri(br, bl, tb, [0, 0], [1, 0], [0.5, 1]);
    quad(bl, br, fr, fl);
  } else {
    const fl = [-hx, 0, hz], fr = [hx, 0, hz], bl = [-hx, 0, -hz], br = [hx, 0, -hz];
    const tl = [-hx, 1, 0], tr = [hx, 1, 0];
    quad(fl, fr, tr, tl);
    quad(br, bl, tl, tr);
    tri(bl, fl, tl, [0, 0], [1, 0], [0.5, 1]);
    tri(fr, br, tr, [0, 0], [1, 0], [0.5, 1]);
    quad(bl, br, fr, fl);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(tris), 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uvs), 2));
  g.computeVertexNormals();
  return g;
}
function pineGeo(T) {
  // Two-tier low-poly alpine conifer merged into one BufferGeometry (1 draw call for entire forest)
  const tris = [];
  const addCone = (r, h, y0, seg = 7, twist = 0) => {
    for (let i = 0; i < seg; i++) {
      const a0 = twist + i / seg * Math.PI * 2, a1 = twist + (i + 1) / seg * Math.PI * 2;
      const x0 = Math.cos(a0) * r, z0 = Math.sin(a0) * r, x1 = Math.cos(a1) * r, z1 = Math.sin(a1) * r;
      tris.push(x1, y0, z1, x0, y0, z0, 0, y0 + h, 0);
      tris.push(0, y0, 0, x0, y0, z0, x1, y0, z1);
    }
  };
  addCone(5.6, 11.2, 0, 7, 0);
  addCone(4.1, 9.6, 6.2, 7, 0.45);
  addCone(2.4, 6.4, 12.2, 6, 0.2);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(tris), 3));
  g.computeVertexNormals();
  return g;
}
function wheatGeo(T) {
  // Cluster of 4 slender tapered wheat stalks (1 InstancedMesh draw call for all fields!)
  const tris = [];
  const addStalk = (ox, oz, r, h, leanX, leanZ) => {
    const seg = 4;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const x0 = ox + Math.cos(a0) * r, z0 = oz + Math.sin(a0) * r;
      const x1 = ox + Math.cos(a1) * r, z1 = oz + Math.sin(a1) * r;
      tris.push(x1, 0, z1, x0, 0, z0, ox + leanX, h, oz + leanZ);
    }
  };
  addStalk(-0.9, -0.8, 0.72, 1.0, -0.22, -0.14);
  addStalk(0.95, -0.7, 0.68, 0.92, 0.2, -0.18);
  addStalk(-0.7, 0.95, 0.7, 0.96, -0.16, 0.24);
  addStalk(0.85, 0.85, 0.74, 1.05, 0.22, 0.16);
  addStalk(0, 0, 0.78, 1.08, 0.05, -0.05);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(tris), 3));
  g.computeVertexNormals();
  return g;
}
function init3D() {
  const T = THREE;
  V3.scene = new T.Scene();
  const isMob3 = plate.clientWidth < 700 || (navigator.maxTouchPoints > 0 && window.innerWidth < 900);
  V3.cam = new T.PerspectiveCamera(42, 1, 2, 6200);
  V3.cam.position.set(500, 640, 1180);
  V3.ren = new T.WebGLRenderer({ antialias: !isMob3, powerPreference: 'high-performance' });
  V3.ren.setPixelRatio(Math.min(isMob3 ? 1.5 : 2, devicePixelRatio || 1));
  V3.ren.shadowMap.enabled = true;
  V3.ren.shadowMap.type = T.PCFSoftShadowMap;
  V3.ren.toneMapping = T.ACESFilmicToneMapping;
  V3.ren.toneMappingExposure = 1.05;
  V3.ren.domElement.className = 'v3c'; V3.ren.domElement.style.touchAction = 'none';
  plate.insertBefore(V3.ren.domElement, $('v3lab'));
  V3.ctl = new T.OrbitControls(V3.cam, V3.ren.domElement);
  V3.ctl.target.set(500, 0, 520); V3.ctl.enableDamping = true; V3.ctl.dampingFactor = 0.08;
  V3.ctl.maxPolarAngle = 1.34; V3.ctl.minDistance = 95; V3.ctl.maxDistance = 3200; V3.ctl.update();
  V3.ctl.addEventListener('start', () => {
    if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
    if (V3.dragging) { follow = false; V3.fly = null; }
  });
  V3.ctl.addEventListener('end', syncCameraZoom);

  // Three-point warm natural lighting rig with camera-tracked soft shadows
  V3.hemi = new T.HemisphereLight(0xdcebff, 0x564d3c, 0.62); V3.scene.add(V3.hemi);
  V3.sun = new T.DirectionalLight(0xfff0d4, 0.95);
  V3.sun.position.set(220, 480, 740);
  V3.sun.castShadow = true;
  V3.sun.shadow.mapSize.set(isMob3 ? 1024 : 2048, isMob3 ? 1024 : 2048);
  V3.sun.shadow.camera.near = 40;
  V3.sun.shadow.camera.far = 1650;
  V3.sun.shadow.bias = -0.00055;
  V3.sun.shadow.normalBias = 0.35;
  V3.scene.add(V3.sun);
  V3.scene.add(V3.sun.target);
  V3.fillLight = new T.DirectionalLight(0x88b0dc, 0.24);
  V3.fillLight.position.set(850, 320, 120);
  V3.scene.add(V3.fillLight);

  V3.texCv = document.createElement('canvas'); V3.texCv.width = V3.texCv.height = 2048;
  V3.terrCv = document.createElement('canvas'); V3.ownCv = document.createElement('canvas');
  V3.tex = new T.CanvasTexture(V3.texCv); V3.tex.anisotropy = 4;
  V3.wallTex = makeGrainTex(T, false, 18);
  V3.roofTex = makeGrainTex(T, true, 24);
  V3.waterBump = makeWaterBump(T);

  V3.groundGeo = new T.PlaneGeometry(1000, 1000, 100, 100); V3.groundGeo.rotateX(-Math.PI / 2); V3.groundGeo.translate(500, 0, 500);
  V3.ground = new T.Mesh(V3.groundGeo, new T.MeshLambertMaterial({ map: V3.tex }));
  V3.ground.receiveShadow = true;
  V3.scene.add(V3.ground);

  // Seamless seabed under outer ocean so ground bounds never show through translucent water
  V3.seabedMat = new T.MeshLambertMaterial({ color: 0x182b3a });
  V3.seabed = new T.Mesh(new T.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2).translate(500, -16.4, 500), V3.seabedMat);
  V3.scene.add(V3.seabed);

  V3.waterMat = new T.MeshPhongMaterial({
    color: 0x4b8eb2, specular: 0xffe6ba, shininess: 88,
    bumpMap: V3.waterBump, bumpScale: 0.72, transparent: true, opacity: 0.89
  });
  V3.water = new T.Mesh(new T.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2).translate(500, -2.8, 500), V3.waterMat);
  V3.water.receiveShadow = true;
  V3.scene.add(V3.water);

  const lam = (c, opts = {}) => new T.MeshLambertMaterial({ color: c, ...opts });
  const mk = (geo, mat, n, cast = false, recv = false) => {
    const m = new T.InstancedMesh(geo, mat, n);
    m.count = 0; m.castShadow = cast; m.receiveShadow = recv;
    V3.scene.add(m); return m;
  };

  // Living forest (Л1 stages: mature, young, scrub, stumps) & terrain rocks
  V3.trees = mk(pineGeo(T), lam(0xffffff), 3000, true, true);
  V3.trunks = mk(new T.CylinderGeometry(0.95, 1.4, 4.6, 5), lam(0x634427), 3200, true, false);
  V3.bushes = mk(new T.DodecahedronGeometry(4.0, 0), lam(0xffffff), 2800, true, true);
  V3.stumps = mk(new T.CylinderGeometry(1.3, 1.65, 2.2, 6), lam(0x7c5a38), 2600, false, true);
  V3.hills = mk(new T.DodecahedronGeometry(4.6, 0), lam(0xffffff), 420, true, true);

  // Package 0: Unified Building Model Kit (shared 5 materials + weathered/worn + instanced pools)
  const roofXGeo = gableRoofGeo(T, false, 0.08, 0.12);
  const roofZGeo = gableRoofGeo(T, true, 0.12, 0.06);
  V3.kit = createBuildKit3D(T, V3.scene, V3.wallTex, V3.roofTex, roofXGeo, roofZGeo);
  V3.brewSmokes = [];

  // Villagers, selection ring, transport & wildlife (1000 instanced capacity for dense islands)
  V3.bodies = mk(new T.CylinderGeometry(1.1, 1.75, 5.8, 7), lam(0xffffff), 1000, true, false);
  V3.heads = mk(new T.SphereGeometry(1.55, 8, 6), lam(0xffffff), 1000, true, false);
  V3.frustum = new T.Frustum(); V3.projMat = new T.Matrix4(); V3.pt = new T.Vector3(); V3.lod = 1;
  V3.selRing = new T.Mesh(
    new T.RingGeometry(3.0, 4.4, 28).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xf6cf62, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false })
  );
  V3.selRing.visible = false; V3.scene.add(V3.selRing);

  V3.carts = mk(new T.BoxGeometry(7, 4, 10), lam(0x8a5a2b), 80, true, false);
  V3.flags = mk(new T.ConeGeometry(4, 10, 3), lam(0xffffff), 20, true, false);
  V3.poles = mk(new T.CylinderGeometry(0.6, 0.6, 30, 4), lam(0x2a2a2a), 20, true, false);

  const logG = new T.CylinderGeometry(1, 1, 8, 6); logG.rotateZ(Math.PI / 2);
  V3.cargoW = mk(logG, lam(0x8a5a2b), 600);
  V3.cargoS = mk(new T.BoxGeometry(3.6, 3, 3.6), lam(0x9a968c), 600);
  V3.cargoF = mk(new T.SphereGeometry(2.5, 8, 6), lam(0xd9c38e), 600);
  V3.bridges = mk(new T.BoxGeometry(24, 2.2, 11), lam(0x8f6a40, { map: V3.wallTex }), 80, true, true);
  V3.rails = mk(new T.BoxGeometry(24, 2.5, 0.8), lam(0x6b4a2b), 160, true, false);
  V3.crops = mk(wheatGeo(T), lam(0xffffff), 1800, false, true);
  V3.smoke = mk(new T.SphereGeometry(2.3, 7, 5), new T.MeshLambertMaterial({ color: 0xe6e4de, transparent: true, opacity: 0.44, depthWrite: false }), 360);
  V3.bucket = mk(new T.CylinderGeometry(1.6, 1.3, 2.6, 8), lam(0x3d86c6), 200);
  V3.springM = mk(new T.CylinderGeometry(7, 7, 0.8, 16), lam(0x5aa8dc), 64, false, true);
  V3.hull = mk(new T.BoxGeometry(26, 5, 10), lam(0xffffff), 80, true, false);
  V3.sail = mk(new T.BoxGeometry(1, 18, 12), lam(0xffffff), 80, true, false);
  V3.goat = mk(new T.BoxGeometry(3.4, 2.6, 2), lam(0xffffff), 400, true, false);
  V3.garden = mk(new T.BoxGeometry(8, 0.8, 6), lam(0x7fae5a), 900, false, true);
  V3.wreckWood = mk(new T.BoxGeometry(14, 2.4, 3.6), lam(0x946641), 3, true, true);
  V3.deer = mk(new T.BoxGeometry(2.8, 3, 6.5), lam(0x9a6a3e), 80, true, false);
  V3.deerH = mk(new T.BoxGeometry(1.8, 2.4, 2.2), lam(0x8a5a32), 80, true, false);

  // Weather precipitation: crisp slanted rain streaks (LineSegments) + soft winter snowflakes (Points)
  const pCount = 900, pPos = new Float32Array(pCount * 3);
  V3.precipSeeds = new Float32Array(pCount * 4);
  for (let i = 0; i < pCount; i++) {
    V3.precipSeeds[i * 4] = ((i * 733) % 1000) / 1000 - 0.5;
    V3.precipSeeds[i * 4 + 1] = ((i * 389) % 1000) / 1000;
    V3.precipSeeds[i * 4 + 2] = ((i * 919) % 1000) / 1000 - 0.5;
    V3.precipSeeds[i * 4 + 3] = ((i * 197) % 1000) / 1000 * Math.PI * 2;
  }
  const pGeo = new T.BufferGeometry();
  pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
  V3.precipMat = new T.PointsMaterial({
    map: makeParticleTex(T), color: 0xf2f7fc, size: 3.1,
    transparent: true, opacity: 0.76, depthWrite: false, sizeAttenuation: true
  });
  V3.precip = new T.Points(pGeo, V3.precipMat);
  V3.precip.frustumCulled = false;
  V3.precip.visible = false;
  V3.scene.add(V3.precip);

  const rCount = 520, rPos = new Float32Array(rCount * 6);
  const rGeo = new T.BufferGeometry();
  rGeo.setAttribute('position', new T.BufferAttribute(rPos, 3));
  V3.rainMat = new T.LineBasicMaterial({ color: 0xb8d4ee, transparent: true, opacity: 0.48, depthWrite: false });
  V3.rainLines = new T.LineSegments(rGeo, V3.rainMat);
  V3.rainLines.frustumCulled = false;
  V3.rainLines.visible = false;
  V3.scene.add(V3.rainLines);

  V3.dummy = new T.Object3D(); V3.col = new T.Color();
  for (const m of [V3.trees, V3.bushes, V3.hills, V3.bodies, V3.heads, V3.flags, V3.crops, V3.goat, V3.hull, V3.sail]) {
    m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3).fill(1), 3);
  }
  V3.atmoKey = '';
  V3.ray = new T.Raycaster(); V3.ptr = new T.Vector2();
  let down = null;
  V3.dragging = false;
  V3.ren.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; V3.dragging = true; });
  window.addEventListener('pointerup', () => { V3.dragging = false; });
  window.addEventListener('pointercancel', () => { V3.dragging = false; });
  V3.ren.domElement.addEventListener('pointermove', e => { if (typeof handle3DWayHover === 'function') handle3DWayHover(e); });
  V3.ren.domElement.addEventListener('pointerleave', () => { if (typeof scheduleHideWayTip === 'function') scheduleHideWayTip(); });
  V3.ren.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = V3.ren.domElement.getBoundingClientRect();
    V3.ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    V3.ray.setFromCamera(V3.ptr, V3.cam);
    const hit = V3.ray.intersectObjects([V3.bodies, V3.heads])[0];
    if (hit && V3.ids && V3.ids[hit.instanceId] !== undefined) {
      if (typeof hideWayTip === 'function') hideWayTip(true);
      sel = V3.ids[hit.instanceId]; card();
    } else if (typeof handle3DWayClick === 'function') {
      handle3DWayClick(e);
    }
  });
  new ResizeObserver(size3D).observe(plate);
  size3D();
  const landing = introOpen && firstLanding(S);
  if (landing) fly3D(landing.x1, landing.y1, true);
  else islandCamera(true);
}
function overviewDistance() {
  const vertical = V3.cam.fov * Math.PI / 360;
  return Math.max(1350, 510 / Math.sin(Math.min(vertical, Math.atan(Math.tan(vertical) * V3.cam.aspect))));
}
function syncCameraZoom() {
  if (!V3.on || !V3.ctl) return;
  const max = overviewDistance(), range = $('camZoom');
  const distance = V3.cam.position.distanceTo(V3.ctl.target);
  range.value = Math.round(Math.max(0, Math.min(100, 100 * Math.log(max / distance) / Math.log(max / 110))));
}
function fly3D(x, z, now, distance = 420, overview = false) {
  if (!V3.ctl) return;
  V3.fly = { x, z, distance, overview };
  if (now || reduce) {
    V3.ctl.target.set(x, 0, z);
    V3.cam.position.set(x + distance * 0.07, distance * 0.73, z + distance * 0.68);
    V3.ctl.update(); V3.fly = null; syncCameraZoom();
  }
}
function islandCamera(now) {
  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  follow = false;
  vt = { x: 500, y: 500, z: 1 };
  if (now || reduce) view = { ...vt };
  $('camZoom').value = 0;
  if (V3.ctl) fly3D(S.isle?.x ?? 500, S.isle?.y ?? 500, now, overviewDistance(), true);
}
function size3D() {
  if (!V3.ren) return;
  const w = plate.clientWidth, h = plate.clientHeight;
  V3.ren.setSize(w, h, false); V3.ren.domElement.style.width = w + 'px'; V3.ren.domElement.style.height = h + 'px';
  V3.cam.aspect = Math.max(1, w) / Math.max(1, h); V3.cam.updateProjectionMatrix();
  V3.ctl.maxDistance = Math.max(3200, overviewDistance());
}
function hexOf(css) { V3.col.setStyle(css); return V3.col; }
function hsl3(h, dl = 0) { return new THREE.Color().setHSL(((h % 360) + 360) % 360 / 360, 0.58, ((C.dark ? 58 : 44) + dl) / 100); }
function paint3DTexture(W0) {
  const res = 2048, t = V3.texCv.getContext('2d'), season = SIM.seasonOf(W0.tick, W0.climate), winter = season === 0;
  paintTerrain(1400, W0, V3.terrCv); paintOwn(W0, V3.ownCv, 1400);
  t.setTransform(1, 0, 0, 1, 0, 0);
  t.drawImage(V3.terrCv, 0, 0, res, res);
  t.save(); t.globalAlpha = 0.56; t.drawImage(V3.ownCv, 0, 0, res, res); t.restore();
  const q = res / 1000; t.setTransform(q, 0, 0, q, 0, 0);
  t.lineCap = 'round'; t.lineJoin = 'round';

  // Warm sandy shallows halo under coastal water so translucent water glows turquoise near beaches
  if (W0.ter) {
    t.fillStyle = C.dark ? 'rgba(186,162,118,0.22)' : 'rgba(232,212,166,0.34)';
    for (let c = 0; c < 2500; c++) {
      if (W0.ter[c] !== 'b') continue;
      t.beginPath(); t.arc((c % 50) * 20 + 10, Math.floor(c / 50) * 20 + 10, 16, 0, 7); t.fill();
    }
  }

  drawWater(t, W0);
  drawNet(t, W0, 1.25);

  // Village plan commons & packed-earth lanes from Б8б (SIM.planGeometry) painted cleanly over road grid
  const earthCol = winter ? (C.dark ? '#5f5649' : '#c9beae') : (C.dark ? '#7a664b' : '#c6ab82');
  const greenCol = winter ? (C.dark ? '#4c5b5c' : '#cfd9d8') : (C.dark ? '#45613e' : '#96b376');
  const laneCol = winter ? (C.dark ? '#695f50' : '#d2c6b4') : (C.dark ? '#8d7554' : '#d3b88c');
  if (typeof SIM.planGeometry === 'function') {
    for (const g of W0.groups) {
      if (!g.home) continue;
      const pg = SIM.planGeometry(W0, g);
      if (!pg) continue;
      if (pg.common) {
        t.fillStyle = greenCol;
        t.beginPath(); t.arc(pg.common.x, pg.common.y, pg.common.radius + 2, 0, 7); t.fill();
        t.fillStyle = earthCol;
        t.beginPath(); t.arc(pg.common.x, pg.common.y, pg.common.radius * 0.52, 0, 7); t.fill();
        t.strokeStyle = 'rgba(0,0,0,0.08)'; t.lineWidth = 1.2;
        t.beginPath(); t.arc(pg.common.x, pg.common.y, pg.common.radius + 1, 0, 7); t.stroke();
      }
      for (const p of pg.paths || []) {
        if (!p.points || p.points.length < 2) continue;
        t.strokeStyle = p.kind === 'yard' ? earthCol : laneCol;
        t.lineWidth = Math.max(2.2, (p.width || 3) * 1.15);
        t.beginPath();
        t.moveTo(p.points[0].x, p.points[0].y);
        for (let i = 1; i < p.points.length; i++) t.lineTo(p.points[i].x, p.points[i].y);
        t.stroke();
      }
    }
  }

  // Seasonal fields aligned with Б8б strip angle (f.angle)
  const fieldCol = winter
    ? (C.dark ? '#564938' : '#cec0a8')
    : season === 1
      ? (C.dark ? '#5d6b38' : '#96a856')
      : season === 2
        ? (C.dark ? '#8c7e36' : '#ceb84e')
        : (C.dark ? '#a48332' : '#e6be56');
  for (const g of W0.groups) for (const f of g.fields || []) {
    t.save();
    t.translate(f.x, f.y);
    if (f.angle) t.rotate(f.angle);
    t.fillStyle = fieldCol; t.fillRect(-9, -7, 18, 14);
    t.strokeStyle = winter ? 'rgba(255,255,255,0.12)' : 'rgba(54,36,14,0.18)'; t.lineWidth = 0.85;
    t.beginPath(); for (let i = -5.5; i <= 5.5; i += 2.75) { t.moveTo(-8.2, i); t.lineTo(8.2, i); } t.stroke();
    t.restore();
  }

  // Subtle shaded grove beds under berry/game nodes
  for (const n of W0.nodes) {
    if (n.kind === 'fish') continue;
    t.fillStyle = winter ? 'rgba(130,150,145,0.22)' : (C.dark ? 'rgba(42,84,52,0.38)' : 'rgba(92,138,76,0.34)');
    t.beginPath(); t.arc(n.x, n.y, 17, 0, 7); t.fill();
  }

  if (winter) {
    t.fillStyle = C.dark ? 'rgba(204,224,244,0.14)' : 'rgba(255,255,255,0.28)';
    t.fillRect(0, 0, 1000, 1000);
  }
  V3.tex.needsUpdate = true;
}
function setInst(mesh, i, x, y, z, s = 1, ry = 0, sy) { const d = V3.dummy; d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.scale.set(s, sy || s, s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); }
function setInst3(mesh, i, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
  const d = V3.dummy; d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.set(sx, sy, sz); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
}
function rebuildStatic(W0, now) {
  if (V3.seed !== W0.seed) {
    V3.seed = W0.seed; V3.heights = buildHeights(W0);
    const pos = V3.groundGeo.attributes.position;
    for (let k = 0; k < pos.count; k++) pos.setY(k, gh(pos.getX(k), pos.getZ(k)));
    pos.needsUpdate = true; V3.groundGeo.computeVertexNormals();
    let hi = 0;
    const rockBase = new THREE.Color();
    for (let c = 0; c < 2500 && hi < 420; c++) {
      if (W0.ter[c] === 'h' && ((c * 2654435761) >>> 0) % 6 === 0) {
        const hh = (c * 2246822519) >>> 0, x = (c % 50) * 20 + 2 + (hh % 16), z = Math.floor(c / 50) * 20 + 2 + ((hh >>> 8) % 16);
        const s = 0.85 + ((hh >>> 16) % 6) * 0.24;
        setInst3(V3.hills, hi, x, gh(x, z) + 0.6 * s, z, s * 1.15, s * 0.78, s * 0.95, (hh % 628) / 100);
        const shade = 0.56 + ((hh >>> 20) % 16) / 100;
        rockBase.setRGB(shade, shade * 0.97, shade * 0.91);
        V3.hills.setColorAt(hi++, rockBase);
      }
    }
    V3.hills.count = hi; V3.hills.instanceMatrix.needsUpdate = true; V3.hills.instanceColor.needsUpdate = true;
    V3.texKey = ''; V3.treeKey = '';
  }

  // Living forest (Л1 stages: stumps=2, scrub=3, young=4, mature=5) + seasonal palette + berry groves
  const season = SIM.seasonOf(W0.tick, W0.climate), winter = season === 0;
  const coppiceCells = typeof coppiceCellSet === 'function' ? coppiceCellSet(W0) : null;
  const tk = `${Math.floor(W0.tick / 120)}|${season}|${C.dark}|${W0.navV || 0}|${coppiceCells ? coppiceCells.size : 0}`;
  if (tk !== V3.treeKey) {
    V3.treeKey = tk;
    let ti = 0, trI = 0, bi0 = 0, st0 = 0;
    const tc = new THREE.Color();
    const pinePal = winter
      ? [0x587678, 0x6b8888, 0x8ea6a8, 0x4b6a6c]
      : season === 3
        ? [0x2f5a38, 0x3b6840, 0x4f7438, 0x294c32]
        : [0x2a5c38, 0x346d42, 0x3f7b48, 0x255032];
    const leafPal = winter
      ? [0x8b9aa0, 0x9aa8ad, 0x7a8990]
      : season === 3
        ? [0xc98a2c, 0xd8a63c, 0xb45e28, 0x7b8a3a]
        : season === 1
          ? [0x5ea14a, 0x72b454, 0x4f8e40]
          : [0x45803c, 0x528f44, 0x3b7234];
    const scrubPal = winter
      ? [0x6f7c78, 0x808c88]
      : season === 3
        ? [0x9e7a34, 0x846c2e, 0x6c7432]
        : [0x53843e, 0x629246, 0x4b7838];
    const hasForest = Array.isArray(W0.forest) && W0.forest.length === 2500;
    for (let c = 0; c < 2500; c++) {
      if (coppiceCells && coppiceCells.has(c)) continue;
      const stage = hasForest ? W0.forest[c] : (W0.ter[c] === 'f' ? (W0.wood[c] > 0 ? 5 : 2) : 0);
      if (stage < 2) continue;
      if (stage === 2) {
        // Freshly felled stumps
        for (let i = 0; i < 2 && st0 < 2600; i++) {
          const x = (c % 50) * 20 + 4 + ((c * 31 + i * 47) % 12), z = Math.floor(c / 50) * 20 + 4 + ((c * 17 + i * 29) % 12);
          setInst(V3.stumps, st0++, x, gh(x, z) + 0.9, z, 0.85 + ((c + i) % 3) * 0.15, (c + i) * 1.1);
        }
      } else if (stage === 3) {
        // Scrub / young brushwood
        for (let i = 0; i < 3 && bi0 < 2800; i++) {
          const x = (c % 50) * 20 + 3 + ((c * 29 + i * 41) % 14), z = Math.floor(c / 50) * 20 + 3 + ((c * 19 + i * 37) % 14);
          const s = 0.45 + ((c * 7 + i) % 4) * 0.12;
          setInst3(V3.bushes, bi0, x, gh(x, z) + 1.4 * s, z, s * 1.1, s * 0.72, s, (c + i) * 1.4);
          tc.setHex(scrubPal[(c + i) % scrubPal.length]);
          if (!C.dark) tc.offsetHSL(0, 0.04, 0.06);
          V3.bushes.setColorAt(bi0++, tc);
        }
      } else {
        // Young (4) or Mature (5) forest
        const mature = stage >= 5;
        const maxStock = mature ? 60 : 26;
        const cnt = Math.max(1, Math.round(3 * Math.min(1, (W0.wood[c] || 1) / maxStock)));
        for (let i = 0; i < 3; i++) {
          const x = (c % 50) * 20 + 3 + ((c * 31 + i * 47) % 14), z = Math.floor(c / 50) * 20 + 3 + ((c * 17 + i * 29) % 14);
          const h0 = gh(x, z), var0 = ((c * 13 + i * 7) % 5) * 0.11;
          if (i < cnt) {
            const isLeaf = mature && ((c * 17 + i * 11) % 5 === 0);
            if (isLeaf && bi0 < 2800 && trI < 3200) {
              const s = 0.92 + var0;
              setInst3(V3.trunks, trI++, x, h0 + 3.2 * s, z, s * 0.85, s * 1.5, s * 0.85, (c + i));
              setInst3(V3.bushes, bi0, x, h0 + 8.5 * s, z, s * 1.32, s * 1.15, s * 1.25, (c + i) * 0.9);
              tc.setHex(leafPal[(c + i) % leafPal.length]);
              if (!C.dark) tc.offsetHSL(0, 0.03, 0.06);
              V3.bushes.setColorAt(bi0++, tc);
            } else if (ti < 3000 && trI < 3200) {
              const s = (mature ? 0.88 : 0.54) + var0 * (mature ? 1 : 0.65);
              setInst(V3.trunks, trI++, x, h0 + 1.8 * s, z, s);
              setInst3(V3.trees, ti, x, h0 + 3.0 * s, z, s, s * (0.94 + ((c + i) % 3) * 0.08), s, (c + i) * 1.3);
              tc.setHex(pinePal[(c + i) % pinePal.length]);
              if (!C.dark) tc.offsetHSL(0, 0.03, 0.07);
              V3.trees.setColorAt(ti++, tc);
            }
          } else if (st0 < 2600) {
            setInst(V3.stumps, st0++, x, h0 + 0.9, z, 0.85 + var0 * 0.4, (c + i));
          }
        }
      }
    }
    // Berry & hunting groves (W0.nodes) as clustered 3D orchard/shrub trees
    for (const nd of W0.nodes || []) {
      if (nd.kind === 'fish') continue;
      for (let i = 0; i < 6 && bi0 < 2800; i++) {
        const a = i * 1.047 + nd.id, r = i ? 12.5 : 0;
        const bx = nd.x + Math.cos(a) * r, bz = nd.y + Math.sin(a) * r, s = i ? 0.62 : 0.78;
        setInst3(V3.bushes, bi0, bx, gh(bx, bz) + 2.2 * s, bz, s * 1.1, s * 0.9, s * 1.1, a);
        tc.setHex(winter ? 0x7c8f88 : season === 3 ? 0xb86636 : 0x4b8744);
        if (!C.dark) tc.offsetHSL(0, 0.04, 0.06);
        V3.bushes.setColorAt(bi0++, tc);
      }
    }
    V3.trees.count = ti; V3.trunks.count = trI; V3.bushes.count = bi0; V3.stumps.count = st0;
    for (const m of [V3.trees, V3.trunks, V3.bushes, V3.stumps]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  const xk = `${Math.floor(W0.tick / 30)}|${season}|${C.dark}|${W0.groups.length}|${(W0.states || []).length}|${W0.frozen}|${W0.roadV}|${W0.trailV || 0}|${typeof wayStateSig === 'function' ? wayStateSig(W0) : ''}|${Object.keys(W0.bridge || {}).length}`;
  const texAge = now - V3.texAt;
  if (!V3.texKey || texAge > 8000 || (xk !== V3.texKey && texAge >= 200)) { V3.texKey = xk; V3.texAt = now; paint3DTexture(W0); }
  if (now - V3.objAt < 500) return;
  V3.objAt = now;

  // Package 0: rebuild all buildings, yards, B0 structures, sites and palisades via MODEL_REGISTRY + shared instanced pools
  const kit = V3.kit;
  const P = kit.pal(C.dark);
  kit.reset();

  let cr = 0;
  const sh = [0, 0.38, 0.92, 1.25][season];
  const ccol = season === 3
    ? new THREE.Color(C.dark ? 0xd2a83c : 0xe8be4c)
    : season === 2
      ? new THREE.Color(C.dark ? 0xa99e3e : 0xc9b84a)
      : new THREE.Color(C.dark ? 0x5c8c3e : 0x7eb44e);

  const lod = V3.lod ?? 2;
  for (const g of W0.groups) {
    if (!g.home) continue;
    const gHue = g.monastery && typeof faithHueOf === 'function' ? faithHueOf(g, null, W0) : g.hue;
    const fill = hsl3(gHue, C.dark ? -4 : 12), roofC = hsl3(gHue, C.dark ? -18 : -12);
    const hasCrafter = g.members.some(id => { const m = W0._a.get(id); return m && m.job === 'craft'; });
    for (const hh of g.houses) renderBuilding3D(kit, hh, g, W0, { fill, roofC, lod });
    for (const bd of publicBuildsOf(g)) renderBuilding3D(kit, bd, g, W0, { fill, roofC, hasCrafter, lod });
    if (g.site) renderSite3D(kit, g.site, g, W0, { fill, roofC, lod });
    if (sh > 0 && lod >= 1) for (const f of g.fields) {
      const ca = Math.cos(f.angle || 0), sa = Math.sin(f.angle || 0);
      for (let i = 0; i < 8 && cr < 1800; i++) {
        const lx = -6.2 + (i % 4) * 4.1, lz = -2.8 + Math.floor(i / 4) * 5.6;
        const fx = f.x + lx * ca - lz * sa, fz = f.y + lx * sa + lz * ca;
        const jitter = 0.85 + ((i * 19 + Math.round(f.x)) % 4) * 0.1;
        setInst(V3.crops, cr, fx, gh(fx, fz), fz, 1.05, -(f.angle || 0) + i * 0.7, sh * 3.9 * jitter);
        const wc = ccol.clone();
        wc.offsetHSL(0, 0, (((i + Math.round(f.y)) % 3) - 1) * 0.035);
        V3.crops.setColorAt(cr++, wc);
      }
    }
  }
  for (const r of W0.ruins || []) {
    for (const hh of r.houses) renderBuilding3D(kit, { ...hh, ruined: true }, null, W0, { fill: P.rubble, roofC: P.rot, lod });
  }
  buildPalisades3D(kit, W0, P);
  if (typeof buildPlantings3D === 'function') buildPlantings3D(kit, W0, season, P, lod);
  if (typeof buildLivestock3D === 'function') buildLivestock3D(kit, W0, season, P, lod);
  if (typeof buildRiverFishing3D === 'function') buildRiverFishing3D(kit, W0, season, P, lod);
  if (typeof buildSketes3D === 'function') buildSketes3D(kit, W0, P);
  kit.commit();
  V3.brewSmokes = kit.smokes;

  let bi = 0, ri = 0;
  for (const { a, b: b0 } of bridgeSpans(W0)) {
    if (bi >= 80) break;
    const len = (b0.x - a.x) / 24, x = (a.x + b0.x) / 2, z = a.y;
    const y = Math.max(gh(a.x, z), gh(b0.x, z), 0) + 1.5;
    V3.bridges.setMatrixAt(bi++, V3.dummy.matrix.compose(V3.dummy.position.set(x, y, z), V3.dummy.quaternion.identity(), V3.dummy.scale.set(len, 1, 1)));
    if (ri < 158) for (const dz of [-5, 5]) V3.rails.setMatrixAt(ri++, V3.dummy.matrix.compose(V3.dummy.position.set(x, y + 2.2, z + dz), V3.dummy.quaternion.identity(), V3.dummy.scale.set(len, 1, 1)));
  }
  V3.bridges.count = bi; V3.bridges.visible = bi > 0;
  V3.rails.count = ri; V3.rails.visible = ri > 0;
  if (bi > 0) V3.bridges.instanceMatrix.needsUpdate = true;
  if (ri > 0) V3.rails.instanceMatrix.needsUpdate = true;
  if (W0.frozen) {
    V3.waterMat.color.set(C.dark ? 0x9bb2c2 : 0xdbe8f0);
    V3.waterMat.opacity = 0.95; V3.waterMat.bumpScale = 0.16; V3.waterMat.shininess = 32;
  } else {
    V3.waterMat.color.set(C.dark ? 0x3b7699 : 0x5196b8);
    V3.waterMat.opacity = 0.88; V3.waterMat.bumpScale = 0.72; V3.waterMat.shininess = 90;
  }
  V3.crops.count = cr; V3.crops.visible = cr > 0;
  if (cr > 0) { V3.crops.instanceMatrix.needsUpdate = true; V3.crops.instanceColor.needsUpdate = true; }
}
function buildPalisades3D(kit, W0, P) {
  const active = W0.groups.filter(g => g.site?.kind === 'palisade').map(g => g.site);
  const built = [...W0.groups, ...(W0.ruins || [])].flatMap(g => g.fortifications || []);
  const { woodCyl, woodCone, woodBox, earthBox } = kit.pools;
  for (const [layout, site] of [...built.map(w => [w, null]), ...active.map(st => [st.layout, st])]) {
    let remaining = site ? Math.max(0, Math.min(1, (site.prog / site.need - .32) / .56)) * layout.posts : Infinity;
    for (const { a, b } of layout.segments) {
      const len = Math.hypot(b.x - a.x, b.y - a.y), yaw = Math.atan2(b.y - a.y, b.x - a.x);
      const count = Math.ceil(len / (layout.posts ? 1.55 : 1.8)), height = layout.height;
      for (let i = 0; i < count; i++) {
        const t = (i + .5) / count, x = a.x + (b.x - a.x) * t, z = a.y + (b.y - a.y) * t;
        const y = gh(x, z);
        if (site && remaining-- < 1) {
          const dug = Math.min(1, site.prog / site.need / .32);
          if (t > dug) continue;
          earthBox.add(x, y + .15, z, len / count, .35, 1.6, -yaw, P.trench);
        } else {
          woodCyl.add(x, y + height / 2, z, 1.65, height, 1.65, 0, P.palisade);
          woodCone.add(x, y + height + .43, z, 1.6, .86, 1.6, 0, P.palisade);
        }
      }
    }
    if (!site || site.phase === 'finish') for (const gate of layout.gates) {
      if (gate.angle === undefined) continue;
      const x0 = gate.x, z0 = gate.y, height = layout.height;
      for (const side of [-1, 1]) {
        const x = x0 + Math.cos(gate.angle) * side * gate.width / 2;
        const z = z0 + Math.sin(gate.angle) * side * gate.width / 2;
        woodCyl.add(x, gh(x, z) + height / 2, z, 2.3, height, 2.3, 0, P.palisade);
      }
      woodBox.add(x0, gh(x0, z0) + height, z0, gate.width + 1.1, 1.05, 1.6, -gate.angle, P.palisade);
    }
  }
}
function updateAtmosphere3D(W0, now) {
  const season = SIM.seasonOf(W0.tick, W0.climate), winter = season === 0;
  const wk = W0.weather?.kind || 'clear';
  const storm = wk === 'storm', rain = wk === 'rain' || storm, drought = wk === 'drought', frost = wk === 'frost';
  const sunHour = dayWatch ? S.minute / 60 : (season === 3 ? 15.2 : 13.8);
  const night = dayWatch ? dailyNight : 0;
  const golden = dayWatch ? Math.max(0, 1 - Math.abs(sunHour - 7) / 2.2, 1 - Math.abs(sunHour - 18.5) / 2.2) : (season === 3 ? 0.55 : 0.22);

  // Dynamic background & atmospheric fog
  const bg = hexOf(C.plate).clone();
  if (rain) bg.lerp(new THREE.Color(C.dark ? 0x16222c : 0x9aaab6), storm ? 0.55 : 0.35);
  else if (drought) bg.lerp(new THREE.Color(C.dark ? 0x262119 : 0xe4d7b8), 0.3);
  else if (winter) bg.lerp(new THREE.Color(C.dark ? 0x1a2836 : 0xd6e4ee), 0.35);
  else if (golden > 0.3) bg.lerp(new THREE.Color(C.dark ? 0x241d22 : 0xebd7bc), golden * 0.25);
  if (night > 0.05) bg.lerp(new THREE.Color(0x09101a), night * 0.72);
  V3.scene.background = bg;
  if (!V3.scene.fog) V3.scene.fog = new THREE.Fog(bg.clone(), 1200, 3400);
  V3.scene.fog.color.copy(bg);
  V3.scene.fog.near = rain ? 700 : 1250;
  V3.scene.fog.far = storm ? 2100 : rain ? 2600 : 3500;

  // Sun color, hemisphere balance & camera-tracked soft shadow frustum
  const sunCol = new THREE.Color(winter ? 0xeaf4ff : 0xfff0d4);
  if (golden > 0.1) sunCol.lerp(new THREE.Color(0xffb868), golden * 0.65);
  if (rain) sunCol.lerp(new THREE.Color(0xb8cadb), storm ? 0.65 : 0.45);
  V3.sun.color.copy(sunCol);
  const baseSun = (C.dark ? 0.92 : 1.02) * (storm ? 0.48 : rain ? 0.66 : 1) * (1 - night * 0.88);
  V3.sun.intensity = baseSun;

  V3.hemi.color.setHex(rain ? 0xa4b8c8 : winter ? 0xd8eaf8 : 0xe4f0ff);
  V3.hemi.groundColor.setHex(winter ? 0x5a6870 : season === 3 ? 0x6b5638 : 0x4e5c3e);
  V3.hemi.intensity = (C.dark ? 0.56 : 0.66) * (1 - night * 0.62);
  V3.fillLight.intensity = (C.dark ? 0.24 : 0.28) * (1 - night * 0.7);

  // Keep directional shadow box centered on camera target and snapped to texels (zero shimmer)
  const tg = V3.ctl.target;
  const dist = V3.cam.position.distanceTo(tg);
  const half = Math.max(135, Math.min(620, dist * 0.58));
  if (Math.abs(half - V3.shHalf) > 8) {
    V3.shHalf = half;
    const sc = V3.sun.shadow.camera;
    sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half;
    sc.updateProjectionMatrix();
  }
  const texel = (half * 2) / 2048;
  const sx = Math.round(tg.x / texel) * texel, sz = Math.round(tg.z / texel) * texel;
  const sunAngle = (sunHour - 12) * Math.PI / 12;
  const ox = dayWatch ? Math.sin(sunAngle) * 520 : -280;
  const oy = dayWatch ? Math.max(85, Math.cos(sunAngle) * 520) : 440;
  const oz = dayWatch ? 240 : 210;
  V3.sun.target.position.set(sx, 0, sz);
  V3.sun.position.set(sx + ox, oy, sz + oz);
  V3.sun.target.updateMatrixWorld();

  // Animated water ripples drifting with island wind
  if (!W0.frozen && !reduce) {
    const wx = W0.wind?.x ?? 0.7, wy = W0.wind?.y ?? 0.4;
    const spd = storm ? 0.00018 : 0.00007;
    V3.waterBump.offset.set((now * spd * wx) % 1, (now * spd * wy) % 1);
  }

  V3.seabedMat.color.set(C.dark ? 0x152534 : 0x8eb8cf);

  // 3D weather precipitation: slanted rain streaks (non-winter rain/storm) vs drifting snowflakes (winter)
  const showPrecip = (rain || (winter && frost)) && dist < 1150;
  const showSnow = showPrecip && winter;
  const showRain = showPrecip && !winter;
  V3.precip.visible = showSnow;
  V3.rainLines.visible = showRain;
  if (showSnow) {
    V3.precipMat.color.setHex(0xf2f7fc);
    V3.precipMat.size = 3.1;
    V3.precipMat.opacity = 0.76;
    const span = Math.max(180, Math.min(720, dist * 1.15)), topH = 145;
    const wx = (W0.wind?.x ?? 0.6) * 12, wz = (W0.wind?.y ?? 0.3) * 12;
    const t0 = reduce ? 0 : now * 0.001;
    const pos = V3.precip.geometry.attributes.position.array, sd = V3.precipSeeds;
    for (let i = 0; i < 900; i++) {
      const k = i * 4, p = (sd[k + 1] - t0 * 0.018) % 1;
      const frac = p < 0 ? p + 1 : p;
      const drift = 1 - frac, sway = Math.sin(t0 * 1.8 + sd[k + 3]) * 4.5;
      pos[i * 3] = tg.x + sd[k] * span + wx * drift + sway;
      pos[i * 3 + 1] = frac * topH;
      pos[i * 3 + 2] = tg.z + sd[k + 2] * span + wz * drift;
    }
    V3.precip.geometry.attributes.position.needsUpdate = true;
  } else if (showRain) {
    V3.rainMat.color.setHex(C.dark ? 0xb4d2ee : 0x5c7c98);
    V3.rainMat.opacity = storm ? 0.62 : 0.44;
    const span = Math.max(170, Math.min(680, dist * 1.05)), topH = 140;
    const wx = (W0.wind?.x ?? 0.65) * (storm ? 40 : 18), wz = (W0.wind?.y ?? 0.35) * (storm ? 40 : 18);
    const streakLen = storm ? 12 : 8.5, slantX = wx * 0.08, slantZ = wz * 0.08;
    const fallRate = storm ? 0.22 : 0.14;
    const t0 = reduce ? 0 : now * 0.001;
    const pos = V3.rainLines.geometry.attributes.position.array, sd = V3.precipSeeds;
    for (let i = 0; i < 520; i++) {
      const k = i * 4, p = (sd[k + 1] - t0 * fallRate) % 1;
      const frac = p < 0 ? p + 1 : p;
      const drift = 1 - frac;
      const x0 = tg.x + sd[k] * span + wx * drift, y0 = frac * topH, z0 = tg.z + sd[k + 2] * span + wz * drift;
      const j = i * 6;
      pos[j] = x0; pos[j + 1] = y0 + streakLen; pos[j + 2] = z0;
      pos[j + 3] = x0 + slantX; pos[j + 4] = y0; pos[j + 5] = z0 + slantZ;
    }
    V3.rainLines.geometry.attributes.position.needsUpdate = true;
  }
}
function render3D(now) {
  const W0 = S;
  const camDist = V3.cam.position.distanceTo(V3.ctl.target);
  const lod = camDist > 920 ? 0 : camDist > 460 ? 1 : 2;
  if (lod !== V3.lod) { V3.lod = lod; V3.objAt = 0; }
  rebuildStatic(W0, now);
  updateAtmosphere3D(W0, now);

  V3.cam.updateMatrixWorld();
  V3.projMat.multiplyMatrices(V3.cam.projectionMatrix, V3.cam.matrixWorldInverse);
  V3.frustum.setFromProjectionMatrix(V3.projMat);

  const dt = Math.min(0.1, Math.max(0.004, (now - (V3.lastRender || now)) / 1000));
  V3.lastRender = now;

  const n = effectiveMode === 'centuries' ? 0 : Math.min(1000, W0.agents.length); V3.ids = [];
  let vi = 0, c = 0, f = 0, cw = 0, cs = 0, cf = 0, bk = 0, selFound = false;
  if (V3.prevPos.size > 1400) V3.prevPos.clear();
  const useFrustum = lod >= 1;
  for (let i = 0; i < n; i++) {
    const a = W0.agents[i], d = D.get(a.id); if (!d) continue;
    const g = a.group && W0._g.get(a.group), s = a.role === 'leader' ? 1.22 : 1;
    const seaPlan = (dayWatch || effectiveMode === 'days') && hasDailyView() && dailyRoutes.get(a.id);
    const aboard = seaPlan && seaPlan.kind === 'seaFish' && seaPlan.sea && S.minute >= seaPlan.sea.sail && S.minute <= seaPlan.sea.land;
    let px3 = d.x, pz3 = d.y;
    if (aboard && seaPlan.sea.crew && seaPlan.sea.crew.length > 1) {
      const slot = seaPlan.sea.crew.indexOf(a.id);
      px3 += (slot === 0 ? -2.8 : 2.8);
    }
    const y = aboard ? -0.9 : gh(px3, pz3);
    if (useFrustum && a.id !== sel && !V3.frustum.containsPoint(V3.pt.set(px3, y + 4, pz3))) continue;
    let prev = V3.prevPos.get(a.id);
    if (!prev) { prev = [d.x, d.y, (a.id * 1.7) % 6.28, 0]; V3.prevPos.set(a.id, prev); }
    const dx = d.x - prev[0], dz = d.y - prev[1], stepDist = Math.hypot(dx, dz);
    if (stepDist > 0.03) {
      prev[3] = Math.atan2(dx, dz);
      prev[2] += Math.min(1.6, stepDist * 0.9 + dt * 9.5);
    }
    prev[0] = d.x; prev[1] = d.y;
    const moving = !reduce && stepDist > 0.03;
    const bob = moving ? Math.abs(Math.sin(prev[2])) * 0.8 * s : 0;
    const sway = moving ? Math.sin(prev[2]) * 0.08 : 0;
    const yaw = prev[3];
    setInst3(V3.bodies, vi, px3, y + 2.9 * s + bob, pz3, s, s, s, yaw, 0, sway);
    setInst3(V3.heads, vi, px3, y + 6.9 * s + bob * 1.05, pz3, s, s, s, yaw, 0, sway * 0.5);
    const gHue = g && g.monastery && typeof faithHueOf === 'function' ? faithHueOf(g, null, W0) : (g ? g.hue : 0);
    const col = a.thrall ? new THREE.Color(0x767b82) : a.captive ? new THREE.Color(0x6e5c52) : g ? hsl3(gHue, a.war ? -10 : 0) : hexOf(rgba(C.muted, 1)).clone();
    V3.bodies.setColorAt(vi, col);
    V3.heads.setColorAt(vi, a.war ? hexOf(C.red).clone() : col.clone().lerp(new THREE.Color(0xf0d2b0), 0.35));
    if (a.id === sel) {
      selFound = true;
      V3.selRing.visible = true;
      V3.selRing.position.set(d.x, y + 0.55, d.y);
      const pulse = reduce ? 1 : 1 + Math.sin(now / 260) * 0.08;
      V3.selRing.scale.set(pulse * s, 1, pulse * s);
    }
    V3.ids[vi] = a.id;
    vi++;
    if (a.car && c < 80) { setInst(V3.carts, c++, d.x + 6, y + 3, d.y, 1, Math.atan2(a.x - d.x, a.y - d.y)); }
    if (lod >= 1 && a.job === 'water' && a.wc && bk < 200) setInst(V3.bucket, bk++, d.x + 2.5, y + 6.8 * s + bob, d.y);
    if (lod >= 1) {
      const cargo = a.load > 0.3 ? a.lk : a.job === 'build' && a.siteTrip?.id === g?.site?.id ? a.siteTrip?.kind : null;
      if (cargo) { const m = cargo === 'wood' ? V3.cargoW : cargo === 'stone' ? V3.cargoS : V3.cargoF, k = m === V3.cargoW ? cw++ : m === V3.cargoS ? cs++ : cf++; if (k < 600) setInst(m, k, d.x, y + 12.2 * s + bob, d.y, 1, a.id); }
    }
  }
  if (!selFound) V3.selRing.visible = false;

  let sm = 0;
  const winter = SIM.seasonOf(W0.tick, W0.climate) === 0, tt = reduce ? 0 : now / 1600;
  for (const g of W0.groups) {
    if (!g.home) continue;
    const chimneys = [];
    if (winter) for (const hh of g.houses.slice(0, lod === 0 ? 3 : 6)) { if (hh.ruined) continue; const kh = hh.kind === 'hall' ? 19.5 : hh.kind === 'hut' ? 7 : 12.8; chimneys.push([hh.x, gh(hh.x, hh.y) + kh, hh.y, hh.kind === 'hall' ? 1.0 : 0.78]); }
    for (const [x, y, z, k] of chimneys) for (let i = 0; i < 3 && sm < 360; i++) { const p = (tt + i / 3 + x * 0.013) % 1; setInst(V3.smoke, sm++, x + p * 5, y + p * 20, z + p * 2, k * (0.45 + p * 1.25)); }
  }
  for (const [x, y, z, k] of V3.brewSmokes || []) for (let i = 0; i < 3 && sm < 360; i++) { const p = (tt + i / 3 + x * 0.019) % 1; setInst(V3.smoke, sm++, x + p * 4, y + p * 16, z + p * 1.8, k * (0.45 + p * 1.1)); }

  { if (typeof renderSeaVessels3D === 'function') renderSeaVessels3D(W0, now);
    if (typeof updateHerds3D === 'function') updateHerds3D(W0, now, SIM.seasonOf(W0.tick, W0.climate));
    { let gd = 0; if (lod >= 1) for (const g of W0.groups) { if (g.home) { const P = g.plan; for (const h of g.houses) { if (h.ruined || gd >= 900) continue; let ox = 0, oz = 7; if (P) { const side = Math.sign((h.x - g.home.x) * -P.uy + (h.y - g.home.y) * P.ux) || 1; ox = -P.uy * side * 9; oz = P.ux * side * 9; } setInst(V3.garden, gd++, h.x + ox, gh(h.x + ox, h.y + oz) + 0.5, h.y + oz); } } } V3.garden.count = gd; V3.garden.visible = gd > 0; if (gd > 0) V3.garden.instanceMatrix.needsUpdate = true; }
  }
  const landing = firstLanding(W0);
  let wreckCount = 0;
  const wreck = firstWreck(W0);
  if (wreck) for (const plank of wreckTimbers(wreck)) {
    setInst(V3.wreckWood, wreckCount++, plank.x, Math.max(-2, gh(plank.x, plank.y)) + 1, plank.y, 1, -plank.angle);
  }
  V3.wreckWood.count = wreckCount; V3.wreckWood.visible = wreckCount > 0; if (wreckCount > 0) V3.wreckWood.instanceMatrix.needsUpdate = true;
  let dr = 0;
  if (lod >= 1) for (const nd of W0.nodes) {
    if (nd.kind === 'fish') continue;
    const nn = nd.amt / nd.cap > 0.6 ? 2 : nd.amt / nd.cap > 0.3 ? 1 : 0;
    for (let i = 0; i < nn && dr < 80; i++) { const ang = (reduce ? 0 : now / 5000) * (i ? -1 : 1) + nd.id + i * 3, x = nd.x + Math.cos(ang) * 24, z = nd.y + Math.sin(ang) * 24, y = gh(x, z), ry = -ang + (i ? 0 : Math.PI); setInst(V3.deer, dr, x, y + 3.2, z, 1, ry); const hx = x + Math.cos(ang + (i ? -1.57 : 1.57)) * 3.8, hz = z + Math.sin(ang + (i ? -1.57 : 1.57)) * 3.8; setInst(V3.deerH, dr, hx, y + 5.7, hz, 1, ry); dr++; }
  }
  { let si2 = 0; for (const sp of W0.springs || []) if (!sp.dry && si2 < 20) setInst(V3.springM, si2++, sp.x, gh(sp.x, sp.y) + 0.6, sp.y, sp.big ? 1.25 : 1); if (lod >= 1 && typeof appendRiverRipples3D === 'function') si2 = appendRiverRipples3D(W0, now, si2); V3.springM.count = si2; V3.springM.visible = si2 > 0; if (si2 > 0) V3.springM.instanceMatrix.needsUpdate = true; }
  let bodyCount = vi;
  if (effectiveMode !== 'centuries' && typeof appendCastleCorvee3D === 'function') {
    [bodyCount, cs] = appendCastleCorvee3D(W0, now, bodyCount, cs);
  }
  if (effectiveMode !== 'centuries' && typeof appendRiverFishing3D === 'function') {
    [bodyCount, cw] = appendRiverFishing3D(W0, now, bodyCount, cw);
  }
  for (const [m, k] of [[V3.bucket, bk], [V3.cargoW, cw], [V3.cargoS, cs], [V3.cargoF, cf], [V3.smoke, sm], [V3.deer, dr], [V3.deerH, dr]]) {
    const cnt = Math.min(k, m.instanceMatrix.count); m.count = cnt; m.visible = cnt > 0; if (cnt > 0) m.instanceMatrix.needsUpdate = true;
  }
  const orbiting = typeof stepVillageOrbit3D === 'function' && stepVillageOrbit3D(now);
  const tracked = !orbiting ? followedPlace() : null;
  if (tracked && !directedCamera()) {
    if (V3.fly && V3.fly.distance !== undefined) { V3.fly.x = tracked.x; V3.fly.z = tracked.y; }
    else V3.fly = { x: tracked.x, z: tracked.y };
  }
  if (!orbiting && V3.fly) {
    const { x, z, distance, overview } = V3.fly, tg = V3.ctl.target, pos = V3.cam.position;
    const dx = x - tg.x, dz = z - tg.z, dy = -tg.y, f0 = reduce ? 1 : 0.10;
    const current = pos.distanceTo(tg), range = distance ?? current;
    tg.x += dx * f0; tg.y += dy * f0; tg.z += dz * f0;
    if (overview) {
      pos.x += (x + range * 0.07 - pos.x) * f0;
      pos.y += (range * 0.73 - pos.y) * f0;
      pos.z += (z + range * 0.68 - pos.z) * f0;
    } else {
      pos.x += dx * f0; pos.y += dy * f0; pos.z += dz * f0;
      pos.sub(tg).multiplyScalar((current + (range - current) * f0) / current).add(tg);
    }
    const error = overview ? Math.hypot(x + range * 0.07 - pos.x, range * 0.73 - pos.y, z + range * 0.68 - pos.z) : Math.abs(range - current);
    if (Math.hypot(dx, dy, dz) < 2 && error < 3) { V3.fly = null; syncCameraZoom(); }
  }
  for (const w of effectiveMode === 'centuries' ? [] : W0.wars || []) {
    if (f >= 20) break;
    const band = (w.fighters || []).map(id => D.get(id)).filter(Boolean), A = W0._g.get(w.att); if (!band.length || !A) continue;
    let fx = 0, fz = 0; for (const p of band) { fx += p.x; fz += p.y; } fx /= band.length; fz /= band.length;
    const y = gh(fx, fz); setInst(V3.poles, f, fx, y + 15, fz); setInst(V3.flags, f, fx + 3, y + 26, fz, 1, Math.PI / 2); V3.flags.setColorAt(f, hsl3(A.hue)); f++;
  }
  for (const [m, k] of [[V3.bodies, bodyCount], [V3.heads, bodyCount], [V3.carts, c], [V3.flags, f], [V3.poles, f]]) {
    m.count = k; m.visible = k > 0;
    if (k > 0) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  V3.ctl.update();
  V3.ren.render(V3.scene, V3.cam);
  if (!V3.lf || now - V3.lf > 60) { labels3D(W0); V3.lf = now; }
}
function labels3D(W0) {
  const el = $('v3lab'), w = plate.clientWidth, h = plate.clientHeight, v = new THREE.Vector3(), out = [], placed3D = [];
  const hit3D = (x1, y1, x2, y2, pad = 4) => placed3D.some(p => x1 - pad < p.x2 && x2 + pad > p.x1 && y1 - pad < p.y2 && y2 + pad > p.y1);
  const put = (x, y, z, html, cls, bw = 80, bh = 24, force = false) => {
    v.set(x, y, z).project(V3.cam);
    if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return;
    const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
    const x1 = sx - bw * 0.5, y1 = sy - bh, x2 = sx + bw * 0.5, y2 = sy + 4;
    if (!force && hit3D(x1, y1, x2, y2, 3)) return;
    placed3D.push({ x1, y1, x2, y2 });
    out.push(`<span class="${cls}" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px">${html}</span>`);
  };
  if (typeof appendPersonLabels3D === 'function') appendPersonLabels3D(W0, w, h, placed3D, out, hit3D);
  if (!V3.sc || performance.now() - V3.scAt > 2000) { V3.sc = stateCenters(W0); V3.scAt = performance.now(); }
  const landing = firstLanding(W0);
  if (landing) put(landing.x1, Math.max(0, gh(landing.x1, landing.y1)) + 22, landing.y1, LANDING_LABEL, 'l3landing', 110, 26, true);
  for (const item of F) put(item.x, gh(item.x, item.y) + 32, item.y,
    `<i style="color:${typeColor(item.type, 1, item.hue)}">●</i>`, 'l3', 18, 18, true);
  for (const c of V3.sc) put(c.x, gh(c.x, c.y) + 30, c.y, esc(c.st.name), 'l3s', Math.max(80, c.st.name.length * 10), 26);
  for (const g of W0.groups.filter(g => g.home && (g.members.length >= 4 || g.sick > 0)).sort((a, b) => (b.sick > 0) - (a.sick > 0) || b.members.length - a.members.length).slice(0, 9)) {
    const r = RC.get(g.id); put(g.home.x, gh(g.home.x, g.home.y) + 26, g.home.y, `${esc(g.name)}${g.sick > 0 ? '<small class="sick">мор</small>' : r && g.members.length >= 5 ? `<small>${esc(SHORT[r.type] || '')}</small>` : ''}`, 'l3', Math.max(70, g.name.length * 8), 32);
  }
  if (typeof wayLabels3D === 'function') out.push(...wayLabels3D(W0, w, h, placed3D));
  el.innerHTML = out.join('');
}
$('v2d').addEventListener('click', () => set3D(false));
$('v3d').addEventListener('click', () => set3D(true));
