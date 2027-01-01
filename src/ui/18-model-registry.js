/* ---------- Package 0: Unified Building Model Registry, Shared Materials & Instanced Pools ---------- */
// Single registry for 2D and 3D buildings, outbuildings, and construction sites.
// New building kinds in Packages 1-7 are added with one registerBuildingKind(kind, def) entry.

const MODEL_REGISTRY = Object.create(null);

function registerBuildingKind(kind, def) {
  MODEL_REGISTRY[kind] = { kind, fp: { width: 10, depth: 10 }, ...def };
  return MODEL_REGISTRY[kind];
}

function normalizeBuildState(item) {
  if (!item) return 'standing';
  if (item.ruined || item.state === 'ruin' || item.state === 'ruined') {
    if (item.ruin === 'burnt' || item.burned) return 'burned';
    if (item.rotted || item.ruin === 'rot' || item.ruin === 'empty' || item.ruin === 'left') return 'ruin';
    // Public buildings in g.builds decay from age with wear >= 1 (not fire!)
    if (item.state === 'ruin' && (item.wear || 0) >= 0.99) return 'ruin';
    return 'burned';
  }
  if (item.rot || item.state === 'worn') return 'worn';
  return 'standing';
}

function houseFootprint(h) {
  if (h && h.footprint && h.footprint.width && h.footprint.depth) return h.footprint;
  const k = (h && h.kind && SIM.HOUSE_KIND && SIM.HOUSE_KIND[h.kind]) || (SIM.HOUSE_KIND && SIM.HOUSE_KIND.house);
  const fp = k ? k.fp : [10, 10];
  return { width: fp[0], depth: fp[1] + ((h && h.ext) || 0) * 4 };
}

function buildFootprint(item) {
  if (item && item.footprint && item.footprint.width && item.footprint.depth) return item.footprint;
  const kind = (item && item.kind) || 'house';
  if (kind === 'hut' || kind === 'house' || kind === 'long' || kind === 'hall') return houseFootprint(item);
  const def = MODEL_REGISTRY[kind];
  if (def && def.fp) return def.fp;
  return { width: 10, depth: 10 };
}

function houseAngle2D(h, g) {
  if (h && h.angle !== undefined) return h.angle;
  if (g && g.plan) return Math.atan2(g.plan.uy || 0, g.plan.ux || 1);
  return 0;
}

function yardBackDir(h) {
  const f = h && (h.frontage || h.entrance);
  if (f) { const dx = h.x - f.x, dy = h.y - f.y, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; }
  const a = (h && h.angle) || 0;
  return { x: -Math.sin(a), y: Math.cos(a) };
}

/* ---------- Ф3 Field Strip Geometry Helpers (6-point contour strips + legacy rectangle fallback) ---------- */
function fieldStripPoints(f) {
  if (f && f.strip && Array.isArray(f.strip.points) && f.strip.points.length >= 3) return f.strip.points;
  const ang = (f && (f.strip?.angle ?? f.angle)) || 0;
  const hw = ((f && f.strip?.length) || 18) * 0.5, hh = ((f && f.strip?.width) || 14) * 0.5;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([lx, ly]) => ({
    x: f.x + lx * ca - ly * sa,
    y: f.y + lx * sa + ly * ca
  }));
}
function pointInPoly2D(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
    if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-9) + xi)) inside = !inside;
  }
  return inside;
}
function traceFieldPoly(c, pts, cx, cy, inset = 0) {
  c.beginPath();
  for (let i = 0; i < pts.length; i++) {
    let x = pts[i].x, y = pts[i].y;
    if (inset) {
      const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1;
      const k = Math.max(0.25, (l - inset) / l);
      x = cx + dx * k; y = cy + dy * k;
    }
    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.closePath();
}

function publicBuildsOf(g) {
  if (!g) return [];
  if (g.builds && g.builds.length) {
    // If a ruined building was rebuilt on the same spot, skip the superseded ruin so it doesn't z-fight the standing structure
    const active = g.builds.filter(b => b.state !== 'ruin' && b.state !== 'burned');
    return g.builds.filter(b => {
      if (b.state !== 'ruin' && b.state !== 'burned') return true;
      return !active.some(a => Math.hypot((a.x || 0) - (b.x || 0), (a.y || 0) - (b.y || 0)) < 4.5);
    });
  }
  const out = [];
  if (g.workshop) out.push({ kind: 'workshop', ...g.workshop });
  if (g.granary) out.push({ kind: 'granary', ...g.granary });
  if (g.shrine) out.push({ kind: 'shrine', ...g.shrine });
  if (g.well) out.push({ kind: 'well', ...g.well });
  return out;
}

/* ---------- Procedural early-medieval textures for shared materials ---------- */
function makeLeafClusterGeo(T) {
  // 3 overlapping low-poly leafy lobes merged into 1 BufferGeometry (0 extra draw calls)
  const parts = [
    { r: 0.42, ox: 0, oy: 0.06, oz: 0, sx: 1.05, sy: 0.9, sz: 1.05 },
    { r: 0.34, ox: 0.24, oy: -0.05, oz: 0.14, sx: 0.95, sy: 0.85, sz: 0.95 },
    { r: 0.33, ox: -0.22, oy: -0.04, oz: -0.16, sx: 0.95, sy: 0.88, sz: 0.95 }
  ];
  const pos = [];
  for (const p of parts) {
    const g0 = new T.IcosahedronGeometry(p.r, 0);
    const a = g0.attributes.position;
    for (let i = 0; i < a.count; i++) {
      pos.push(a.getX(i) * p.sx + p.ox, a.getY(i) * p.sy + p.oy, a.getZ(i) * p.sz + p.oz);
    }
    g0.dispose();
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return g;
}

/* ---------- Shared 3D Material Kit & Instanced Geometry Pools ---------- */
function createBuildKit3D(T, scene, isMob = false) {
  const srgb = tex => { if (tex && T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace; return tex; };
  const earthTex = srgb(makeEarthBrush3D(T, false));
  const wattleTex = srgb(makeWattle3D(T));

  const snowUniform = { value: 0 };
  const wetUniform = { value: 0 };
  const windUniform = { value: new T.Vector4(0, 0.7, 0.4, 0.5) }; // x=time, y=windX, z=windZ, w=strength
  const windVertChunk = (amp, y0, y1, freq, isBanner) => isBanner
    ? `
vec4 wOrigin = vec4(0.0, 0.0, 0.0, 1.0);
#ifdef USE_INSTANCING
wOrigin = instanceMatrix * wOrigin;
#endif
vec3 wWorld = (modelMatrix * wOrigin).xyz;
float wPin = smoothstep(${y0.toFixed(2)}, ${y1.toFixed(2)}, transformed.x);
float wWave = sin(transformed.x * 0.72 - uWind.x * 6.4 + wWorld.x * 0.09) * 0.75 + sin(transformed.x * 1.45 - uWind.x * 10.2) * 0.25;
transformed.z += wWave * wPin * ${amp.toFixed(3)} * (0.65 + uWind.w * 0.55);
transformed.y += cos(transformed.x * 0.55 - uWind.x * 5.2) * wPin * ${(amp * 0.22).toFixed(3)};`
    : `
vec4 wOrigin = vec4(0.0, 0.0, 0.0, 1.0);
#ifdef USE_INSTANCING
wOrigin = instanceMatrix * wOrigin;
#endif
vec3 wWorld = (modelMatrix * wOrigin).xyz;
float wMask = smoothstep(${y0.toFixed(2)}, ${y1.toFixed(2)}, transformed.y);
float wPhase = wWorld.x * ${(0.068 * freq).toFixed(4)} + wWorld.z * ${(0.052 * freq).toFixed(4)} - uWind.x * ${(2.35 * freq).toFixed(3)};
float wGust = sin(wPhase) * 0.68 + sin(wPhase * 2.13 + wWorld.z * 0.04) * 0.32;
float wShift = wGust * wMask * ${amp.toFixed(3)} * uWind.w;
transformed.x += uWind.y * wShift;
transformed.z += uWind.z * wShift;`;

  const applySnowShader = (mat, cap = 0.88, windAmp = 0, windY0 = 0.0, windY1 = 1.6, windFreq = 1.0, foliageDapple = false) => {
    if (!mat) return mat;
    if (isMob) { windAmp = 0; foliageDapple = false; } // a phone gets the snow on roofs and trees, without the wind and the brushwork
    const snowKey = `snow:${Math.round(cap * 20)}:${windAmp > 0 ? 1 : 0}:${foliageDapple ? 1 : 0}`;
    const prevKeyFn = mat.customProgramCacheKey;
    mat.customProgramCacheKey = () => (prevKeyFn ? prevKeyFn.call(mat) + '|' : '') + snowKey;
    mat.onBeforeCompile = shader => {
      shader.uniforms.uSnow = snowUniform;
      shader.uniforms.uRainWet = wetUniform;
      if (windAmp > 0) shader.uniforms.uWind = windUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${windAmp > 0 ? 'uniform vec4 uWind;\n' : ''}varying vec3 vSnowWPos;\nvarying float vSnowUp;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>${windAmp > 0 ? windVertChunk(windAmp, windY0, windY1, windFreq, false) : ''}
vec4 snowWP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
snowWP = instanceMatrix * snowWP;
#endif
vSnowWPos = (modelMatrix * snowWP).xyz;
vSnowUp = objectNormal.y;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
uniform float uSnow;
uniform float uRainWet;
varying vec3 vSnowWPos;
varying float vSnowUp;${foliageDapple ? `
float fHash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fNoise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(fHash2(i),fHash2(i+vec2(1.0,0.0)),f.x),mix(fHash2(i+vec2(0.0,1.0)),fHash2(i+vec2(1.0,1.0)),f.x),f.y);}` : ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>${foliageDapple ? `
// Style V painterly foliage leaf-cluster brushwork (fast 2-octave tri-angled 2D noise — 3x faster & crisp brush clusters!)
vec2 fP1 = vSnowWPos.xz * 0.52 + vec2(vSnowWPos.y * 0.37, -vSnowWPos.y * 0.29);
vec2 fP2 = vSnowWPos.xz * 1.75 + vec2(-vSnowWPos.y * 0.84, vSnowWPos.y * 0.62) + vec2(4.2, 7.1);
float fl1 = fNoise2(fP1);
float fl2 = fNoise2(fP2);
float leafVal = clamp((fl1 * 0.56 + fl2 * 0.44 - 0.5) * 2.35, -0.55, 0.55);
// Subtle layered horizontal bough rhythm + organic brush stipple
float boughTier = sin(vSnowWPos.y * 1.85 + fl1 * 4.2) * 0.09;
float crownLift = smoothstep(-0.30, 0.75, vSnowUp);
diffuseColor.rgb *= (0.86 + crownLift * 0.24 + leafVal * 0.42 + boughTier);
// Painterly sunlit warm-gold leaf tips vs cooler smoky shadowed interior clusters (matches 01-explore-clean.jpg)
vec3 shadowLeaf = diffuseColor.rgb * vec3(0.76, 0.80, 0.88);
vec3 sunlitLeaf = diffuseColor.rgb * vec3(1.12, 1.04, 0.86);
diffuseColor.rgb = mix(shadowLeaf, sunlitLeaf, smoothstep(0.12, 0.88, crownLift * 0.72 + leafVal * 0.65 + 0.32));` : ''}
if (uRainWet > 0.01 && uSnow < 0.35) {
  float wetUp = smoothstep(0.05, 0.65, vSnowUp) * uRainWet * (1.0 - uSnow);
  diffuseColor.rgb *= (1.0 - wetUp * 0.14);
}
if (uSnow > 0.01) {
  float upK = smoothstep(0.28, 0.58, vSnowUp);
  float sPatch = 0.88 + 0.12 * sin(vSnowWPos.x * 0.36 + vSnowWPos.z * 0.32);
  float snowK = clamp(upK * uSnow * sPatch, 0.0, ${cap.toFixed(2)});
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.97), snowK);
}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
if (uRainWet > 0.01 && uSnow < 0.35) {
  float wetR = smoothstep(0.10, 0.70, vSnowUp) * uRainWet * (1.0 - uSnow);
  roughnessFactor = mix(roughnessFactor, ${foliageDapple ? '0.58' : '0.36'}, wetR * 0.72);
}`);
      if (foliageDapple) shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.42;'); // a lighter pen on leaves (62-painterly3d)
    };
    return mat;
  };

  const applyWindShader = (mat, windAmp = 0.35, windY0 = 0.05, windY1 = 1.0, freq = 1.0, isBanner = false) => {
    if (isMob || !mat) return mat;
    const windKey = `wind:${Math.round(windAmp * 20)}:${isBanner ? 1 : 0}`;
    const prevKeyFn = mat.customProgramCacheKey;
    mat.customProgramCacheKey = () => (prevKeyFn ? prevKeyFn.call(mat) + '|' : '') + windKey;
    mat.onBeforeCompile = shader => {
      shader.uniforms.uWind = windUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec4 uWind;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>${windVertChunk(windAmp, windY0, windY1, freq, isBanner)}`);
    };
    return mat;
  };

  const matFn = (opts = {}, rough = 0.90) => isMob
    ? new T.MeshLambertMaterial({ color: opts.color || 0xffffff, map: opts.map || null, vertexColors: !!opts.vertexColors, alphaTest: opts.alphaTest || 0, side: opts.side ?? T.FrontSide })
    : new T.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: 0.0, envMapIntensity: 0.36, ...opts });
  const mats = {
    wattle: applySnowShader(matFn({ map: wattleTex, vertexColors: true }), 0.55),
    earth: matFn({ map: earthTex }, 0.95),
    glow: new T.MeshBasicMaterial({ color: 0xffc65a, toneMapped: false, fog: false }),
    // Vertex-colored variants (multiplies glTF COLOR_0 baked AO & accents with instanceColor & bumpMap!)
    leaf: matFn({ color: new T.Color(1.42, 1.42, 1.30), map: leafSheet3D(T), alphaTest: 0.30, vertexColors: true }, 0.92),
    paint: applySnowShader(matFn({ map: yardSheet3D(T), vertexColors: true, side: T.DoubleSide, envMapIntensity: 0.32 }, 0.96), 0.83), // the sheet of 18-yard-forms
    siteEarth: applySnowShader(matFn({ map: yardSheet3D(T), vertexColors: true, side: T.DoubleSide, envMapIntensity: 0.26 }, 0.98), 0.32), // trampled muddy work clearing stays visible in winter
    glowVC: new T.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, toneMapped: false, fog: false })
  };

  const dummy = new T.Object3D();
  const oneCol = new T.Color(0xffffff);
  const mkPool = (geo, mat, cap, cast = true, recv = true, colored = true) => {
    const mesh = new T.InstancedMesh(geo, mat, cap);
    mesh.count = 0; mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.castShadow = cast; mesh.receiveShadow = recv;
    if (colored) mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    scene.add(mesh);
    const pool = {
      mesh, cap, count: 0, colored,
      reset() { pool.count = 0; },
      add(x, y, z, sx, sy, sz, ry = 0, col = oneCol, rx = 0, rz = 0) {
        if (pool.count >= cap) return;
        dummy.position.set(x, y, z);
        dummy.rotation.set(rx, ry, rz);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(pool.count, dummy.matrix);
        if (colored) mesh.setColorAt(pool.count, col || oneCol);
        pool.count++;
      },
      addMat(mat4, col = oneCol) {
        if (pool.count >= cap) return;
        mesh.setMatrixAt(pool.count, mat4);
        if (colored) mesh.setColorAt(pool.count, col || oneCol);
        pool.count++;
      },
      commit() {
        mesh.count = pool.count;
        mesh.visible = pool.count > 0;
        if (pool.count > 0) {
          mesh.instanceMatrix.needsUpdate = true;
          if (colored && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
      }
    };
    return pool;
  };

  const boxG = new T.BoxGeometry(1, 1, 1);
  const foliageG = leafyBush3D(T), brick = paintBricks3D(T); // beams, poles, stones and boards from the painted sheet

  const pools = {
    wattle: mkPool(wovenWattle3D(T), mats.wattle, 5600),
    woodBox: mkPool(brick.box, mats.paint, 5600, true, true, true),
    shingleX: mkPool(brick.roof, mats.paint, 200, true, true, true),
    woodCyl: mkPool(brick.pole, mats.paint, 9600, true, true, true),
    woodCone: mkPool(brick.point, mats.paint, 3200, true, false, true),
    stoneBox: laidStone3D(mkPool(brick.stone, mats.paint, 3000, true, true, true)),
    stoneCyl: mkPool(brick.rock, mats.paint, 480, true, true, true),
    earthCone: mkPool(brick.mound, mats.paint, 480, true, true, true),
    earthBox: mkPool(brick.bed, mats.paint, 1600, true, true, true),
    wornBox: mkPool(brick.box, mats.paint, 1000, true, true, true),
    wornRoof: mkPool(brick.roof, mats.paint, 800, true, true, true),
    charBox: mkPool(brick.charBox, mats.paint, 600, true, true, true),
    charCyl: mkPool(brick.charPole, mats.paint, 600, true, false, true),
    accentBox: mkPool(brick.cloth, mats.paint, 600, true, false, true),
    accentCyl: mkPool(brick.cord, mats.paint, 240, true, true, true),
    accentCone: mkPool(brick.spire, mats.paint, 240, true, true, true),
    foliage: mkPool(foliageG, mats.leaf, 8000, true, true, true),
    glowBox: mkPool(boxG, mats.glow, 960, false, false, false)
  };
  // Everything with a shape of its own (houses, common buildings) is painted in 18-village-forms and joins the pools when first needed

  const palCache = { dark: null, light: null };
  function pal(dark) {
    const k = dark ? 'dark' : 'light';
    if (palCache[k]) return palCache[k];
    const col = hex => new T.Color(hex);
    palCache[k] = {
      rot: col(dark ? 0x6b6052 : 0x7a6e5e),
      burnt: col(dark ? 0x5c524c : 0x6b605a),
      rubble: col(dark ? 0x8e8374 : 0x9e9282),
      hutWall: col(dark ? 0x62503d : 0x725e48),
      hutRoof: col(dark ? 0x6d7748 : 0x7a8452),       // мшистый дёрн (mossy turf — concept-v2)
      logWall: col(dark ? 0xa3825c : 0xb18e66),        // светлый выветренный сруб
      midWall: col(dark ? 0x8f704e : 0x9e7d58),        // крепкий сруб
      longWall: col(dark ? 0x7d6144 : 0x8b6d4d),       // тёмный сруб
      hallWall: col(dark ? 0x9f7b4f : 0xae885a),       // отборный дубовый сруб
      darkTimber: col(dark ? 0x564332 : 0x644f3c),     // копчёный сруб (кузня, мастерская)
      daubWall: col(dark ? 0xc4b392 : 0xd2c2a2),       // глина-мазанка
      daubRoof: col(dark ? 0xbfa362 : 0xceb270),       // солома на мазанке
      thatch: col(dark ? 0xe7bc6c : 0xf8cf7e),         // золотистая пшеничная солома (без зелени)
      thatchOld: col(dark ? 0xb08b52 : 0xc9a365),      // старая потемневшая солома
      shingle: col(dark ? 0x8c7b66 : 0x9b8a74),        // выветренная дранка
      shingleWarm: col(dark ? 0xa38762 : 0xb2956e),    // свежая дранка
      tesRoof: col(dark ? 0x795e44 : 0x886b4f),        // свежий тёс
      tesDark: col(dark ? 0x584637 : 0x675342),        // старый/смолёный тёс (кузня / замок / башня)
      storeWall: col(dark ? 0x997954 : 0xa9865f),
      storeRoof: col(dark ? 0x725940 : 0x82674a),
      barnWall: col(dark ? 0x7f6549 : 0x8f7455),
      barnRoof: col(dark ? 0xbfa360 : 0xceb26e),
      brewWall: col(dark ? 0x8d6640 : 0x9e744a),
      brewRoof: col(dark ? 0x705036 : 0x805c3f),
      stone: col(dark ? 0x989286 : 0xa7a194),          // камень — только замок, храм, колодец, трубы
      earth: col(dark ? 0x817056 : 0x928064),
      ditch: col(dark ? 0x423a2f : 0x544b3e),
      fence: col(dark ? 0x745c40 : 0x846a4b),
      palisade: col(dark ? 0x684e34 : 0x785a3d),
      trench: col(dark ? 0x74644e : 0x86745b),
      chimney: col(dark ? 0x746d64 : 0x847c72),
      brewChim: col(dark ? 0x5a524b : 0x696058),
      barrel: col(dark ? 0x9e6734 : 0xb0743c),
      gold: col(0xcfa654),
      wellRoof: col(dark ? 0x765c3e : 0x886b49),
      wellWater: col(0x3a7ca5),
      siteTimber: col(0xcba978),
      sitePatch: col(0xd8bc82)
    };
    return palCache[k];
  }

  return {
    yardProps: villageProps3D(T, mkPool, mats, windUniform),
    T, mats, pools, mkPool, pal, snowUniform, wetUniform, windUniform, applySnowShader, applyWindShader, smokes: [], flues: new Map(), plotSizes: new WeakMap(),
    reset() {
      for (const k in pools) pools[k].reset();
      this.smokes.length = 0;
      this.flues.clear();
    },
    commit() {
      for (const k in pools) pools[k].commit();
    }
  };
}

// Local-coordinate builder helper bound to a building's position, angle, and terrain elevation.
function makeLocalBuilder3D(kit, x, z, angle, seatEach = false) {
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const yBase = gh(x, z);
  const pt = (lx, lz) => {
    const wx = x + lx * ca - lz * sa;
    const wz = z + lx * sa + lz * ca;
    return [wx, wz, seatEach ? gh(wx, wz) : yBase];
  };
  return {
    x, z, y: yBase, angle, ry: -angle, ca, sa, kit, pools: kit.pools,
    pt,
    put(poolName, lx, ly, lz, sx, sy, sz, col, extraRy = 0, rx = 0, rz = 0, useLocalGround = false) {
      const p = kit.pools[poolName]; if (!p) return;
      const wx = x + lx * ca - lz * sa;
      const wz = z + lx * sa + lz * ca;
      const wy = (useLocalGround || seatEach ? gh(wx, wz) : yBase) + ly;
      p.add(wx, wy, wz, sx, sy, sz, -(angle + extraRy), col, rx, rz);
    },
    world(poolName, wx, ly, wz, sx, sy, sz, col, yaw = 0, rx = 0, rz = 0) {
      const p = kit.pools[poolName]; if (!p) return;
      p.add(wx, gh(wx, wz) + ly, wz, sx, sy, sz, -yaw, col, rx, rz);
    },
    smoke(lx, ly, lz, scale = 0.9) {
      const wx = x + lx * ca - lz * sa;
      const wz = z + lx * sa + lz * ca;
      kit.smokes.push([wx, yBase + ly, wz, scale]);
    }
  };
}

/* ---------- Generic state & site fallbacks ---------- */
function buildGenericRuin3D(B, w, d, state, P) {
  const hw = w * 0.42, hd = d * 0.42;
  if (state === 'burned') {
    // Authentic burned ruin: low ash-grey stone foundation walls + fallen charred beams + jagged corner posts (no pitch-black cube)
    B.put('stoneBox', 0, 0.45, -hd, w * 0.88, 0.9, 0.75, P.rubble);
    B.put('stoneBox', -hw, 0.40, 0, 0.75, 0.8, d * 0.82, P.rubble);
    B.put('charBox', 0.4, 0.55, 0.3, w * 0.72, 0.45, 0.55, P.burnt, 0.28, 0.08, 0.14);
    B.put('charBox', -0.5, 0.45, -0.4, w * 0.62, 0.42, 0.50, P.burnt, -0.35, -0.06, -0.12);
    for (const [lx, lz, h] of [[-hw, -hd, 2.8], [hw, -hd, 2.1], [-hw, hd, 2.4], [hw, hd, 1.7]]) {
      B.put('charCyl', lx, h * 0.5, lz, 0.72, h, 0.72, P.burnt);
    }
  } else {
    // Weathered mossy ruin: broken low stone plinth segments, fallen weathered log beams & wild grass tufts!
    B.put('stoneBox', 0, 0.42, -hd, w * 0.84, 0.85, 0.72, P.rubble);
    B.put('stoneBox', -hw, 0.38, 0.2, 0.72, 0.76, d * 0.72, P.rubble);
    B.put('stoneBox', hw, 0.32, -0.4, 0.68, 0.64, d * 0.54, P.rubble);
    B.put('wornBox', 0.2, 0.48, 0.2, w * 0.76, 0.46, 0.58, P.rot, 0.22, 0.06, 0.12);
    B.put('wornBox', -0.4, 0.42, -0.5, w * 0.64, 0.42, 0.52, P.rot, -0.42, -0.05, -0.10);
    B.put('foliage', hw * 0.45, 0.75, hd * 0.45, 2.4, 1.5, 2.4, P.hutRoof, 0.5);
    B.put('foliage', -hw * 0.5, 0.65, -hd * 0.35, 2.0, 1.3, 2.0, P.hutRoof, 1.9);
  }
}

function houseVariant3D(hh) {
  if (!hh || hh.kind === 'hut' || hh.kind === 'hall') return 0;
  const idStr = String(hh.id || '');
  let h = (Math.round((hh.x || 0) * 11) * 73856093) ^ (Math.round((hh.y || 0) * 17) * 19349663) ^ ((hh.built || 0) * 83492791);
  for (let i = 0; i < idStr.length; i++) h = (Math.imul(h, 31) + idStr.charCodeAt(i)) | 0;
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
  return (h >>> 0) % 3;
}
function houseVariantPitch3D(v) { return v === 1 ? 1.14 : v === 2 ? 0.92 : 1.06; }

// Organic uneven trampled-earth construction ground with wood chips & scattered working logs (replaces sharp rectangular earthBox!)
function putTrampledSite3D(B, w, d, P, seed, isStone = false) {
  let s = ((Math.round((B.x || 0) * 31) * 73856093) ^ (Math.round((B.z || 0) * 47) * 19349663) ^ (seed * 2654435761)) >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  // One seamless scalloped trampled-earth clearing form (never a sharp rectangle or discrete white donuts!)
  const sitePool = typeof formSitePool3D === 'function' ? formSitePool3D(B.kit, isStone) : null;
  if (sitePool) {
    B.put(sitePool, 0, 0.02, 0, w * 1.12, 1.0, d * 1.12, P.earth, (rnd() - 0.5) * 0.45);
  }
  // Scattered wood chips / bark shavings (or stone spalls for masonry sites) around work edges
  const nChips = isStone ? 8 : 14;
  for (let i = 0; i < nChips; i++) {
    const ang = (i / nChips) * 6.283 + (rnd() - 0.5) * 0.45;
    const rad = 0.24 + rnd() * 0.34;
    const cx = Math.cos(ang) * w * rad, cz = Math.sin(ang) * d * rad;
    if (isStone) {
      const sr = 0.34 + rnd() * 0.42;
      B.put('stoneBox', cx, 0.14, cz, sr, sr * 0.46, sr * 0.84, i % 2 ? P.rubble : P.stone, rnd() * 6.28, (rnd() - 0.5) * 0.16, (rnd() - 0.5) * 0.16);
    } else {
      B.put('woodBox', cx, 0.13, cz, 0.42 + rnd() * 0.54, 0.08 + rnd() * 0.05, 0.16 + rnd() * 0.16, i % 3 ? P.sitePatch : P.siteTimber, rnd() * 6.28, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.12);
    }
  }
  // 2-3 casually angled hewn logs lying near the work perimeter
  const nLogs = isStone ? 1 : 3;
  for (let i = 0; i < nLogs; i++) {
    const side = i === 0 ? -1 : i === 1 ? 1 : 0;
    const lx = side ? side * (w * 0.40 + rnd() * 1.0) : (rnd() - 0.5) * w * 0.45;
    const lz = side ? (rnd() - 0.5) * d * 0.52 : (d * 0.44 + rnd() * 0.85);
    const len = Math.min(Math.max(w, d) * 0.50, 2.7 + rnd() * 1.8);
    const rLog = 0.36 + rnd() * 0.14;
    B.put('woodCyl', lx, rLog * 0.52 + 0.06, lz, rLog, len, rLog, i % 2 ? P.siteTimber : P.logWall, (rnd() - 0.5) * 1.4, Math.PI * 0.5, 0);
  }
}

function defaultSite3D(B, st, ctx) {
  const { width: w, depth: d } = buildFootprint(st);
  const P = ctx.P;
  const frac = Math.max(0, Math.min(1, (st.prog || 0) / Math.max(1, st.need || 1)));
  const isBoat = st.kind === 'boat' || st.kind === 'fboat' || st.kind === 'ship';
  const isStone = st.kind === 'well' || st.kind === 'kiln' || st.kind === 'furnace' || st.kind === 'salt' || st.kind === 'castle' || st.kind === 'tower';
  const siteSeed = (st.need || 11) * 17 + (st.kind ? st.kind.charCodeAt(0) : 3);

  // Helper: neat stack of fresh honey-pine logs/planks beside the site
  const putSupplyStack = (sx, sz, count) => {
    const n = Math.max(1, Math.min(5, count));
    for (let i = 0; i < n; i++) {
      const row = i < 3 ? 0 : 1;
      const colIdx = row === 0 ? i - 1 : i - 3.5;
      B.put('woodCyl', sx + colIdx * 0.72, 0.42 + row * 0.62, sz, 0.58, Math.min(4.6, d * 0.7), 0.58, P.siteTimber, 0, Math.PI * 0.5, 0);
    }
  };

  if (isBoat) {
    // Boatbuilding stocks: keel -> curved oak ribs -> planked strakes -> thwarts
    putTrampledSite3D(B, w * 1.12, d * 1.08, P, siteSeed, false);
    for (const dx of [-w * 0.34, 0, w * 0.34]) {
      B.put('woodBox', dx, 0.38, 0, 0.55, 0.48, d * 0.72, P.palisade);
    }
    B.put('woodBox', 0, 0.74, 0, w * 0.92, 0.38, 0.46, P.siteTimber); // keel
    if (frac >= 0.18) {
      // Stem & stern posts + oak frames rising with progress (flare outward along +/-X)
      B.put('woodBox', -w * 0.46, 1.55, 0, 0.42, 1.85, 0.44, P.siteTimber, 0, 0, 0.34);
      B.put('woodBox', w * 0.46, 1.55, 0, 0.42, 1.85, 0.44, P.siteTimber, 0, 0, -0.34);
      const ribs = frac >= 0.42 ? 5 : 3;
      for (let i = 0; i < ribs; i++) {
        const u = ribs === 1 ? 0 : (i / (ribs - 1)) * 2 - 1;
        const rx = u * w * 0.34;
        const halfB = d * (0.44 - Math.abs(u) * 0.14);
        for (const s of [-1, 1]) {
          B.put('woodBox', rx, 1.38, s * halfB * 0.78, 0.26, 1.45, 0.28, P.siteTimber, 0, s * 0.34, 0);
        }
      }
    }
    if (frac >= 0.52) {
      // Side hull strakes climbing up both flanks
      const strakes = frac >= 0.74 ? 2 : 1;
      for (let k = 0; k < strakes; k++) {
        for (const s of [-1, 1]) {
          B.put('woodBox', 0, 1.12 + k * 0.56, s * (d * 0.38 + k * 0.14), w * 0.84, 0.38, 0.26, P.logWall);
        }
      }
    }
    if (frac >= 0.78) {
      for (const dx of [-w * 0.18, w * 0.18]) {
        B.put('woodBox', dx, 1.78, 0, 0.65, 0.22, d * 0.76, P.sitePatch);
      }
    }
    if (st.delivered?.wood || frac < 0.85) putSupplyStack(0, d * 0.86, frac < 0.5 ? 4 : 2);
    return;
  }

  if (isStone) {
    // Stone/earth construction: staked clearing -> rising stone courses -> timber cap
    const fh = st.kind === 'castle' || st.kind === 'tower' ? 8.2 : 4.2;
    putTrampledSite3D(B, w * 1.04, d * 1.04, P, siteSeed + 3, true);
    for (const dx of [-w * 0.48, w * 0.48]) for (const dz of [-d * 0.48, d * 0.48]) {
      B.put('woodCyl', dx, 1.15, dz, 0.24, 2.3, 0.24, P.palisade);
    }
    if (frac >= 0.15) {
      const hWall = Math.max(0.9, fh * Math.min(1, (frac - 0.10) / 0.75));
      if (st.kind === 'well' || st.kind === 'kiln' || st.kind === 'furnace') {
        B.put('stoneCyl', 0, hWall * 0.5, 0, Math.min(w, d) * 0.72, hWall, Math.min(w, d) * 0.72, P.stone);
      } else {
        B.put('stoneBox', 0, hWall * 0.5, -d * 0.40, w * 0.92, hWall, 0.9, P.stone);
        B.put('stoneBox', 0, hWall * 0.5, d * 0.40, w * 0.92, hWall, 0.9, P.stone);
        B.put('stoneBox', -w * 0.40, hWall * 0.5, 0, 0.9, hWall, d * 0.82, P.stone);
        B.put('stoneBox', w * 0.40, hWall * 0.5, 0, 0.9, hWall, d * 0.82, P.stone);
      }
    }
    if (frac >= 0.68) {
      B.put('woodBox', 0, fh + 0.35, 0, w * 0.94, 0.55, d * 0.94, P.siteTimber);
    }
    if (st.delivered?.stone || frac < 0.75) {
      B.put('stoneBox', w * 0.76, 0.65, 0.4, 2.2, 1.3, 2.4, P.rubble);
    }
    if (st.delivered?.wood) putSupplyStack(-w * 0.76, 0, 3);
    return;
  }

  // Standard Northern timber log-raising (4 organic stages driven smoothly by frac = prog/need):
  const fh = st.kind === 'house' && st.hk === 'hall' ? 7.6 : st.kind === 'house' && st.hk === 'hut' ? 3.2 : 5.4;
  const hw = w * 0.46, hd = d * 0.46;

  // Stage 0 (0-100%): Uneven trampled earth clearing with wood chips & scattered logs, 4 corner foundation stones & marking stakes
  putTrampledSite3D(B, w * 1.06, d * 1.06, P, siteSeed + 7, false);
  for (const dx of [-hw, hw]) for (const dz of [-hd, hd]) {
    B.put('stoneBox', dx, 0.38, dz, 1.25, 0.72, 1.25, P.stone);
    if (frac < 0.35) B.put('woodCyl', dx * 1.14, 1.05, dz * 1.14, 0.22, 2.1, 0.22, P.palisade);
  }

  // Stage 1 (14-56%): Interlocking horizontal log wall courses rising layer by layer with notched corners
  if (frac >= 0.12 || st.phase === 'frame' || st.phase === 'roof' || st.phase === 'lining' || st.phase === 'finish') {
    const wallFrac = Math.max(0.18, Math.min(1, (frac - 0.08) / 0.52));
    const maxCourses = fh >= 6.8 ? 6 : fh <= 3.6 ? 3 : 5;
    const courses = Math.max(1, Math.min(maxCourses, Math.ceil(wallFrac * maxCourses)));
    const stepH = (fh - 0.55) / maxCourses;
    const logTh = Math.min(0.86, stepH * 0.92);
    for (let c = 0; c < courses; c++) {
      const cy = 0.72 + c * stepH;
      const colW = (c % 2 === 0) ? P.siteTimber : P.logWall;
      // Back wall (continuous full span + notched corner tails)
      B.put('woodBox', 0, cy, -hd, w + 0.9, logTh, logTh * 0.92, colW);
      // Front wall: leave doorway opening in lower courses
      if (c < Math.max(2, maxCourses - 2) && w >= 6.5) {
        const segW = (w - 2.3) * 0.5;
        B.put('woodBox', -(1.15 + segW * 0.5), cy, hd, segW + 0.45, logTh, logTh * 0.92, colW);
        B.put('woodBox', (1.15 + segW * 0.5), cy, hd, segW + 0.45, logTh, logTh * 0.92, colW);
      } else {
        B.put('woodBox', 0, cy, hd, w + 0.9, logTh, logTh * 0.92, colW);
      }
      // Left & right side walls (interlocking half-step offset)
      B.put('woodBox', -hw, cy + stepH * 0.35, 0, logTh * 0.92, logTh, d + 0.9, colW);
      B.put('woodBox', hw, cy + stepH * 0.35, 0, logTh * 0.92, logTh, d + 0.9, colW);
    }
    // Corner upright braces visible inside the rising crib
    const postH = courses * stepH + 0.5;
    for (const dx of [-hw, hw]) for (const dz of [-hd, hd]) {
      B.put('woodBox', dx, 0.4 + postH * 0.5, dz, 0.65, postH, 0.65, P.palisade);
    }
  }

  // Stage 2 (52-100%): Gable king-posts, ridgepole, angled roof rafters & rustic side scaffolding
  if (frac >= 0.50 || st.phase === 'roof' || st.phase === 'finish') {
    const ridgeH = fh + Math.min(3.4, d * 0.34);
    const roofRise = ridgeH - fh;
    const slopeLen = Math.hypot(d * 0.58, roofRise);
    const slopeAng = Math.atan2(roofRise, d * 0.58);
    // King-posts at both gables & ridgepole
    B.put('woodBox', -hw, fh + roofRise * 0.5, 0, 0.58, roofRise, 0.58, P.siteTimber);
    B.put('woodBox', hw, fh + roofRise * 0.5, 0, 0.58, roofRise, 0.58, P.siteTimber);
    B.put('woodBox', 0, ridgeH, 0, w + 1.2, 0.48, 0.48, P.siteTimber);
    // 3 pairs of angled rafters (rx < 0 slopes down toward -z, rx > 0 slopes down toward +z)
    for (const rx of [-hw * 0.92, 0, hw * 0.92]) {
      B.put('woodBox', rx, fh + roofRise * 0.5, -d * 0.28, 0.38, 0.36, slopeLen, P.siteTimber, 0, -slopeAng, 0);
      B.put('woodBox', rx, fh + roofRise * 0.5, d * 0.28, 0.38, 0.36, slopeLen, P.siteTimber, 0, slopeAng, 0);
    }
    // Rustic builder's scaffold plank along right wall
    if (frac < 0.94) {
      const scX = hw + 1.35, scH = fh * 0.58;
      B.put('woodCyl', scX, scH * 0.5, -hd * 0.65, 0.28, scH, 0.28, P.palisade);
      B.put('woodCyl', scX, scH * 0.5, hd * 0.65, 0.28, scH, 0.28, P.palisade);
      B.put('woodBox', scX, scH + 0.14, 0, 1.15, 0.24, d * 0.92, P.sitePatch);
    }
  }

  // Stage 3 (76-100%): Roof thatch / timber decking advancing smoothly across rafters
  if (frac >= 0.74 || st.phase === 'roof' || st.phase === 'finish') {
    const cover = Math.max(0.28, Math.min(1, (frac - 0.70) / 0.28));
    const ridgeH = fh + Math.min(3.4, d * 0.34);
    const roofRise = ridgeH - fh;
    const slopeLen = Math.hypot(d * 0.62, roofRise);
    const slopeAng = Math.atan2(roofRise, d * 0.62);
    const spanW = (w + 1.0) * cover;
    const offX = -(w + 1.0) * 0.5 + spanW * 0.5;
    B.put('woodBox', offX, fh + roofRise * 0.52 + 0.18, -d * 0.29, spanW, 0.38, slopeLen, P.sitePatch, 0, -slopeAng, 0);
    B.put('woodBox', offX, fh + roofRise * 0.52 + 0.18, d * 0.29, spanW, 0.38, slopeLen, P.sitePatch, 0, slopeAng, 0);
  }

  // Neat fresh timber stack beside the site while materials remain
  if (st.delivered?.wood || frac < 0.85) {
    putSupplyStack(-hw - 2.35, 0, frac < 0.45 ? 5 : 3);
  }
}

function defaultSite2D(c, st, ctx) {
  const { width: w, depth: d } = buildFootprint(st);
  const frac = Math.max(0, Math.min(1, (st.prog || 0) / Math.max(1, st.need || 1)));
  c.fillStyle = C.dark ? 'rgba(222,179,102,.14)' : 'rgba(180,126,52,.14)';
  c.fillRect(-w / 2, -d / 2, w, d);
  if (frac > 0.05) {
    c.fillStyle = C.dark ? 'rgba(224,184,108,.34)' : 'rgba(176,122,48,.30)';
    c.fillRect(-w / 2, -d / 2, w * frac, d);
  }
  c.strokeRect(-w / 2, -d / 2, w, d);
}

// Г5а. The roof mesh, not the nominal wall width, must fit the allocated
// ground. All roof materials share the same silhouette. Use the same scale
// at every zoom level and leave the original engine coordinates untouched.
function houseShellScale3D(kit,h) {
  const half = 0.6425; // the widest eaves of 18-village-forms, as a part of the wall
  // Reserve a little space for the projecting bargeboards and worn roof tilt.
  return Math.min(1, (normalizeBuildState(h) === 'worn' ? 0.45 : 0.49) / half);
}

// Public buildings may consist of several offset parts. Record the local
// pieces once at rebuild, then apply ONE scale to the building, trim and
// smoke together. Linear structures (walls, bridges, piers) follow their
// surveyed endpoints and never pass through this builder.
const PLOT_BUILDINGS_3D = new Set([
  'workshop','granary','smithy','bath','tavern','inn','hostel','mill','tower',
  'haybarn','shepherdHut','saltern','priesthouse','chapel','temple','well'
]);
function buildOnPlot3D(B,item,def,state,ctx) {
  const {width,depth} = item.width && item.depth ? item : buildFootprint(item);
  const T=B.kit.T;
  const parts=[], smoke=[];
  const view={...B, put(...args){parts.push(args);}, smoke(...args){smoke.push(args);}};
  def.build3D(view,item,state,ctx);
  const box = new T.Box3(), m = new T.Matrix4(), rot = new T.Euler(), v = new T.Vector3();
  const local = new T.Matrix4().makeRotationY(B.angle);
  let scale=1;
  for (const [pool,x,,z,w,h,d,,yaw=0,rx=0,rz=0] of parts) {
    if (!/roof|shingle|^(temple|tower|granary|mill|well)\b/i.test(pool)) continue;
    const geo=B.pools[pool]?.mesh.geometry;
    if (!geo) continue;
    if (!geo.boundingBox) geo.computeBoundingBox();
    // Match mkPool.add's Euler order, including leaning, worn buildings.
    m.makeRotationFromEuler(rot.set(rx,-B.angle-yaw,rz)).premultiply(local).scale(v.set(w,h,d));
    box.copy(geo.boundingBox).applyMatrix4(m);
    const dx=Math.max(Math.abs(x+box.min.x),Math.abs(x+box.max.x));
    const dz=Math.max(Math.abs(z+box.min.z),Math.abs(z+box.max.z));
    scale=Math.min(scale,width*0.5/dx,depth*0.5/dz);
  }
  for (const [pool,x,y,z,w,h,d,...rest] of parts)
    B.put(pool,x*scale,y*scale,z*scale,w*scale,h*scale,d*scale,...rest);
  for (const [x,y,z,size] of smoke) B.smoke(x*scale,y*scale,z*scale,size);
  return scale;
}

/* ---------- Dispatch helpers (3D & 2D) ---------- */
function renderBuilding3D(kit, item, g, W0, opts = {}) {
  const kind = (item && item.kind) || 'house';
  const def = MODEL_REGISTRY[kind];
  if (!def || !def.build3D) return false;
  const ang = opts.angle !== undefined ? opts.angle : (item.angle !== undefined ? item.angle : houseAngle2D(item, g));
  const fit = opts.fit || null;
  const rx = fit ? fit.x : item.x;
  const rz = fit ? fit.y : item.y;
  const B = makeLocalBuilder3D(kit, rx, rz, ang, !!def.seatEach);
  const state = normalizeBuildState(item);
  const basePal = kit.pal(C.dark);
  const agedPal = typeof agedBuildingPalette3D === 'function' ? agedBuildingPalette3D(kit, item, W0, basePal) : basePal;
  const ctx = { g, W0, P: agedPal, fitScale: fit ? fit.scale : 1, ...opts };
  if (PLOT_BUILDINGS_3D.has(kind)) {
    kit.plotSizes.set(item,buildOnPlot3D(B,item,def,state,ctx));
  } else def.build3D(B, item, state, ctx);
  return true;
}

function renderSite3D(kit, st, g, W0, opts = {}) {
  if (!st || st.kind === 'field' || st.kind === 'palisade') return false;
  const def = MODEL_REGISTRY[st.kind];
  const B = makeLocalBuilder3D(kit, st.x, st.y, st.angle || 0, false);
  const ctx = { g, W0, P: kit.pal(C.dark), ...opts };
  if (def && def.site3D) def.site3D(B, st, ctx);
  else defaultSite3D(B, st, ctx);
  return true;
}

function renderBuilding2D(c, item, g, W0, opts = {}) {
  const kind = (item && item.kind) || 'house';
  const def = MODEL_REGISTRY[kind];
  if (!def || !def.draw2D) return false;
  if (def.minZoom2D && opts.zoom !== undefined && opts.zoom < def.minZoom2D) return false;
  const ang = opts.angle !== undefined ? opts.angle : (item.angle !== undefined ? item.angle : houseAngle2D(item, g));
  const state = normalizeBuildState(item);
  c.save();
  if (!def.worldCoords2D) { c.translate(item.x, item.y); c.rotate(ang); }
  def.draw2D(c, item, state, { g, W0, ...opts });
  c.restore();
  return true;
}

function renderSite2D(c, st, g, W0, opts = {}) {
  if (!st || st.kind === 'palisade' || st.kind === 'field') return false;
  const def = MODEL_REGISTRY[st.kind];
  const px = opts.px;
  c.save();
  c.strokeStyle = C.dark ? '#e4c58e' : '#7b582c';
  c.lineWidth = px(1.6);
  c.setLineDash(st.phase === 'ground' || st.phase === 'dig' ? [px(3), px(2)] : [px(4), px(2)]);
  if (def && def.site2D) {
    if (!def.worldSite2D) { c.translate(st.x, st.y); c.rotate(st.angle || 0); }
    def.site2D(c, st, { g, W0, ...opts });
  } else {
    c.translate(st.x, st.y); c.rotate(st.angle || 0);
    defaultSite2D(c, st, { g, W0, ...opts });
  }
  c.restore();
  c.setLineDash([]);
  return true;
}

/* ---------- Terrain-following wattle fence ---------- */
let _fenceM4 = null, _fenceVx = null, _fenceVy = null, _fenceVz = null, _fenceSize = null;
function addSlopeFence3D(kit, a, b0, P, railH = 0.96, skipKey = null, baseY = null) {
  const totalLen = Math.hypot(b0.x - a.x, b0.y - a.y); if (totalLen < 0.8) return;
  const T = kit.T;
  if (!_fenceM4) {
    _fenceM4 = new T.Matrix4();
    _fenceVx = new T.Vector3();
    _fenceVy = new T.Vector3();
    _fenceVz = new T.Vector3();
    _fenceSize = new T.Vector3();
  }
  const waterFloor = (typeof WATER_Y === 'number' ? WATER_Y : -3.6) + 0.45;
  const nSub = Math.max(1, Math.min(6, Math.ceil(totalLen / 4.4)));
  const checkOther = typeof isPointInsideOtherBuilding3D === 'function';
  let placedEnd = false;
  for (let i = 0; i < nSub; i++) {
    const t0 = i / nSub, t1 = (i + 1) / nSub;
    const ax = a.x + (b0.x - a.x) * t0, az = a.y + (b0.y - a.y) * t0;
    const bx = a.x + (b0.x - a.x) * t1, bz = a.y + (b0.y - a.y) * t1;
    const yA = gh(ax, az), yB = gh(bx, bz);
    const segLen = totalLen / nSub;
    // Р4: Skip segments entering water, climbing steep hillsides, floating far from house elevation, or cutting through buildings!
    if (yA < waterFloor || yB < waterFloor) { placedEnd = false; continue; }
    if (Math.abs(yB - yA) / Math.max(0.5, segLen) > 0.34) { placedEnd = false; continue; }
    if (baseY !== null && (Math.abs(yA - baseY) > 2.4 || Math.abs(yB - baseY) > 2.4)) { placedEnd = false; continue; }
    const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5, my = (yA + yB) * 0.5;
    if (checkOther && (isPointInsideOtherBuilding3D(mx, mz, skipKey, 0.35) || isPointInsideOtherBuilding3D(ax, az, skipKey, 0.15) || isPointInsideOtherBuilding3D(bx, bz, skipKey, 0.15))) {
      placedEnd = false;
      continue;
    }
    // Build true orthonormal 3D basis: X along segment (A -> B), Z horizontal normal, Y perpendicular up
    _fenceVx.set(bx - ax, yB - yA, bz - az);
    const hyp = _fenceVx.length();
    if (hyp < 0.3) continue;
    _fenceVx.multiplyScalar(1 / hyp);
    _fenceVz.set(-_fenceVx.z, 0, _fenceVx.x);
    if (_fenceVz.lengthSq() < 1e-6) _fenceVz.set(0, 0, 1);
    else _fenceVz.normalize();
    _fenceVy.crossVectors(_fenceVz, _fenceVx).normalize();

    // One woven panel between the existing posts, following the terrain.
    _fenceM4.makeBasis(_fenceVx, _fenceVy, _fenceVz);
    _fenceM4.scale(_fenceSize.set(hyp + 0.06, railH * 0.91, 0.15));
    _fenceM4.setPosition(mx, my + railH * 0.53, mz);
    kit.pools.wattle.addMat(_fenceM4, P.fence);
    kit.pools.woodCyl.add(ax, yA + railH * 0.52, az, 0.27, railH + 0.44, 0.27, 0, P.palisade);
    placedEnd = true;
  }
  if (placedEnd) {
    const yEnd = gh(b0.x, b0.y);
    if (yEnd >= waterFloor && (!checkOther || !isPointInsideOtherBuilding3D(b0.x, b0.y, skipKey, 0.15))) {
      kit.pools.woodCyl.add(b0.x, yEnd + railH * 0.52, b0.y, 0.27, railH + 0.44, 0.27, 0, P.palisade);
    }
  }
}

/* ---------- Yard outbuildings & fence (B1 / B3a) ---------- */
function renderYard3D(kit, hh, P, g = null) {
  if (!hh || hh.ruined || !hh.out || typeof SIM.yardLayout !== 'function') return;
  const lay = visualYard3D(hh);
  if (!lay) return;
  const painted = V3.yardDetail?.h === hh ? V3.yardDetail.drawn : null; // 18-hero-yard has woven this fence and built the store and the byre
  for (const o of lay.out || []) {
    if (painted?.has(o.kind)) continue;
    const def = MODEL_REGISTRY[o.kind];
    if (def && def.build3D) {
      const B = makeLocalBuilder3D(kit, o.x, o.y, o.angle || 0);
      buildOnPlot3D(B,o,def,'standing',{P});
    }
  }
  if (!painted && lay.fence && lay.fence.length >= 3) {
    const skipKey = g ? `h:${g.id}:${hh.id}` : null;
    const baseY = gh(hh.x, hh.y);
    const [p0, p1] = lay.fence, gate = lay.gate;
    for (let i=1; i<lay.fence.length; i++) {
      addSlopeFence3D(kit, lay.fence[i], lay.fence[(i+1)%lay.fence.length], P, 1.05, skipKey, baseY);
    }
    if (gate) {
      const dx = p1.x - p0.x, dy = p1.y - p0.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, gap = Math.min(2.4, l * 0.26);
      const gL = { x: gate.x - ux * gap, y: gate.y - uy * gap }, gR = { x: gate.x + ux * gap, y: gate.y + uy * gap };
      addSlopeFence3D(kit, p0, gL, P, 1.05, skipKey, baseY);
      addSlopeFence3D(kit, gR, p1, P, 1.05, skipKey, baseY);
      const waterFloor = (typeof WATER_Y === 'number' ? WATER_Y : -3.6) + 0.45;
      const yL = gh(gL.x, gL.y), yR = gh(gR.x, gR.y);
      const okL = yL >= waterFloor && Math.abs(yL - baseY) <= 2.4 && (!skipKey || !isPointInsideOtherBuilding3D(gL.x, gL.y, skipKey, 0.2));
      const okR = yR >= waterFloor && Math.abs(yR - baseY) <= 2.4 && (!skipKey || !isPointInsideOtherBuilding3D(gR.x, gR.y, skipKey, 0.2));
      if (okL) kit.pools.woodCyl.add(gL.x, yL + 1.88, gL.y, 0.36, 3.86, 0.36, 0, P.palisade);
      if (okR) kit.pools.woodCyl.add(gR.x, yR + 1.88, gR.y, 0.36, 3.86, 0.36, 0, P.palisade);
      // Classic early-medieval post-and-lintel timber yard gate crossbar (ворота — like Ваш двор in 01-explore-clean.jpg!)
      if (okL && okR && gap >= 0.7 && Math.abs(yL - yR) < 1.2) {
        const mx = (gL.x + gR.x) * 0.5, mz = (gL.y + gR.y) * 0.5, my = Math.max(yL, yR) + 3.72;
        const gYaw = -Math.atan2(uy, ux);
        kit.pools.woodBox.add(mx, my, mz, gap * 2 + 0.75, 0.26, 0.30, gYaw, P.darkTimber);
      }
    } else addSlopeFence3D(kit, p0, p1, P, 1.05, skipKey, baseY);
  }
}

/* ---------- Data-driven early-medieval house materials (солома по умолчанию / дёрн / дранка / тёс) ---------- */
function villageMedianWealth(g, W0) {
  if (!g || !g.houses || !g.houses.length || !W0 || !W0._a) return 4;
  const ws = [];
  for (const h of g.houses) {
    if (h.ruined) continue;
    const o = h.owner && W0._a.get(h.owner);
    ws.push(o ? (o.wealth || 0) : 2);
  }
  if (!ws.length) return 4;
  ws.sort((a, b) => a - b);
  return ws[ws.length >> 1] || 4;
}
function houseMat3D(hh, g, W0, P, medW = 4) {
  const tick = W0 ? W0.tick : 0;
  const wallAgeYears = Math.max(0, (tick - (hh && hh.built || 0)) / 360);
  const wallWeatherK = Math.min(0.38, wallAgeYears / 45 * 0.38);
  // Roof weathering uses h.roofT (when the roof was last laid): fresh thatch is bright straw, old thatch darkens
  const roofSince = hh && hh.roofT !== undefined ? hh.roofT : (hh && hh.built || 0);
  const roofAgeYears = Math.max(0, (tick - roofSince) / 360);
  const roofAgeK = Math.min(1, roofAgeYears / 28);
  const hHash = Math.abs(Math.round((hh?.x || 0) * 13 + (hh?.y || 0) * 31)) % 7;
  const dl = (hHash - 3) * 0.014;
  const season = W0 ? SIM.seasonOf(W0.tick, W0.climate) : 2;
  const winter = season === 0;

  // Ж2: read roof material directly from engine data (h.roof: turf | thatch | shingle | plank); fall back to formula only if absent
  let roofKind = hh && hh.roof ? String(hh.roof) : null;
  if (!roofKind) {
    const owner = hh && hh.owner && W0 && W0._a ? W0._a.get(hh.owner) : null;
    const wealth = owner ? (owner.wealth || 0) : 2.0;
    const isLeader = !!(owner && (owner.role === 'leader' || owner.role === 'lt'));
    const hasFullYard = !!(hh && hh.out && hh.out.store && hh.out.barn);
    const hasBrew = !!(hh && hh.out && hh.out.brew);
    if (hh.kind === 'hut') roofKind = 'turf';
    else if (hh.earth) roofKind = 'thatch';
    else if (hh.kind === 'hall') roofKind = 'plank';
    else if (hh.kind === 'long') {
      roofKind = (isLeader || wealth >= Math.max(28, medW * 2.4)) ? 'plank' : ((hh.ext || 0) > 0 || wealth >= Math.max(14, medW * 1.45)) ? 'shingle' : 'thatch';
    } else {
      const richCut = Math.max(16.0, medW * 1.6);
      const eliteCut = Math.max(34.0, medW * 2.8);
      if (isLeader || hasBrew || wealth >= eliteCut) roofKind = 'plank';
      else if (wealth >= richCut || hasFullYard) roofKind = 'shingle';
      else roofKind = 'thatch';
    }
  }

  // Walls strictly follow house structure (log / daub / dugout / longhouse / hall) regardless of temporary roof cover
  const isPlank = roofKind === 'plank' || roofKind === 'tes' || roofKind === 'boards';
  const isShingle = roofKind === 'shingle' || roofKind === 'shakes';
  let wallCol;
  if (hh.kind === 'hut') wallCol = P.hutWall.clone();
  else if (hh.earth) wallCol = P.daubWall.clone();
  else if (hh.kind === 'hall') wallCol = P.hallWall.clone();
  else if (hh.kind === 'long') wallCol = P.longWall.clone();
  else wallCol = (isPlank || isShingle ? P.midWall : P.logWall).clone();

  let roofCol, roofType = 'thatch'; // 'thatch' | 'shingle' | 'plank' | 'turf'
  if (roofKind === 'turf') {
    roofCol = P.hutRoof.clone();
    if (roofAgeK > 0.05) roofCol.lerp(P.earth, roofAgeK * 0.22);
    if (winter) roofCol.lerp(new THREE.Color(0x9ca5a4), 0.45);
    roofType = 'turf';
  } else if (isPlank) {
    roofCol = P.tesRoof.clone().lerp(P.tesDark, roofAgeK * 0.55);
    roofType = 'plank';
  } else if (isShingle) {
    roofCol = P.shingleWarm.clone().lerp(P.shingle, roofAgeK * 0.80);
    roofType = 'shingle';
  } else {
    // Straw thatch (солома): bright golden when fresh, visibly darkened over ~28 years since h.roofT
    roofCol = (hh.earth ? P.daubRoof : P.thatch).clone().lerp(P.thatchOld, roofAgeK * 0.85);
    roofType = 'thatch';
  }
  if (wallWeatherK > 0.05 && hh.kind !== 'hut') wallCol.lerp(P.rot, wallWeatherK * 0.24);
  wallCol.offsetHSL(0, 0, dl);
  roofCol.offsetHSL(0, 0, dl * 0.8);
  return { wallCol, roofCol, roofType };
}

/* ---------- Any rectangular log building: a painted form of 18-village-forms per size and roof ---------- */
function putLogBuilding3D(B, x, y, z, w, wallH, d, wCol, rCol, roofType = 'thatch', yaw = 0, worn = false, seat = false, P = null) {
  return putLogForm3D(B, x, y, z, w, wallH, d, roofType, yaw, worn, seat, P && wCol === P.daubWall, rCol);
}

/* ---------- Register B1 Houses (hut, house, long, hall) ---------- */
function buildHouseCommon3D(B, hh, state, ctx, spec) {
  const { width: rawW, depth: rawD } = houseFootprint(hh);
  const fitSc = Number.isFinite(ctx.fitScale) ? ctx.fitScale : 1;
  const w = rawW * fitSc, d = rawD * fitSc;
  const P = ctx.P;
  if (state === 'ruin' || state === 'burned') {
    buildGenericRuin3D(B, w, d, state, P);
    return;
  }
  const worn = state === 'worn';
  const mat = houseMat3D(hh, ctx.g, ctx.W0, P, ctx.medW);
  let wallH = spec.wallH * fitSc, roofH = spec.roofH * fitSc;
  let wc = mat.wallCol;
  let rc = mat.roofCol;
  if (worn) {
    wallH *= 0.76; roofH *= 0.80;
    wc = wc.clone().lerp(P.rot, 0.65);
    rc = rc.clone().lerp(P.rot, 0.65);
  }
  const tiltX = worn ? -0.05 : 0, tiltZ = worn ? 0.11 : 0;
  // Ж4: Orient front doorway, doorstep, windows & barrels strictly toward hh.entrance / street on BOTH sides of every street!
  let faceFlip = 0;
  const ent = hh && (hh.entrance || hh.frontage);
  if (ent && !spec.alongZ) {
    const ex = ent.x - hh.x, ey = ent.y - hh.y;
    if (ex * (-B.sa) + ey * B.ca < 0) faceFlip = Math.PI;
  }
  // 18-village-forms: the walls and the roof are painted once per size and roof and repeated; the hero's own house is built apart
  const yaw0 = spec.alongZ ? Math.PI / 2 : faceFlip, near = (ctx.lod ?? 2) === 2, T = B.kit.T, own = V3.yardDetail?.h === hh;
  if (spec.isHut) {
    const tint = formTint3D(rc, FORM_BASE.turf, 0.5); if (worn) tint.multiplyScalar(0.8);
    B.put(formPool3D(B.kit, 'roofed hut', p => paintHut3D(p, 7.0, 6.4)), 0, 0, 0, fitSc * 1.12, fitSc * 1.12 * (worn ? 0.85 : 1), fitSc * 1.12, tint, faceFlip, tiltX, tiltZ);
  } else {
    const lw = spec.alongZ ? rawD : rawW, ld = spec.alongZ ? rawW : rawD, H = spec.isHall ? 6.4 : spec.alongZ ? 4.6 : 5.6, k = spec.isHall ? 1.12 : 1, sx0 = lw * fitSc, sz0 = ld * fitSc;
    const hVar = houseVariant3D(hh), hPitch = houseVariantPitch3D(hVar);
    // smoke leaves by the ridge of a straw roof and by a low chimney where the roof does not burn
    const lx = 0.18 * sx0 * Math.cos(yaw0) + (mat.roofType === 'thatch' ? 0 : 0.22 * sz0) * Math.sin(yaw0), lz = 0.18 * sx0 * Math.sin(yaw0) - (mat.roofType === 'thatch' ? 0 : 0.22 * sz0) * Math.cos(yaw0);
    const top = (H + ld * (hPitch * 0.5) + 0.9) * fitSc, [x, z] = B.pt(lx, lz), offset = sz0 / 2 + 1.15, [fx, fz] = B.pt(-offset * Math.sin(yaw0), offset * Math.cos(yaw0));
    B.kit.flues.set(hh.id, { x, y: B.y + top, z, front: { x: fx, z: fz, lit: ctx.nightGlow } });
    if (own) buildHeroYard3D(B, yaw0, sx0, sz0, wallH, wc, mat.roofType, ctx.nightGlow, fitSc, rc, ctx.W0?.tick || 0);
    else {
      const tick = ctx.W0?.tick || 0, winter = ctx.W0 && SIM.seasonOf(tick, ctx.W0.climate) === 0, roll = (Math.abs(Math.round(hh.x * 7 + hh.y * 3)) % 11) / 10;
      const wallTint = worn ? new T.Color(0x9b9182) : formAge3D(T, hh.earth ? 'daub' : 'wall', (tick - (hh.built || 0)) / 360, 60, roll);
      putHouse3D(B, { w: lw, d: ld, H, k, roof: mat.roofType, daub: !!hh.earth, near, variant: hVar, pitch: hPitch, torn: mat.roofType === 'thatch' ? roofTorn3D(hh, tick, winter) : 0, s: fitSc * (worn ? 0.94 : 1), yaw: yaw0, rx: tiltX, rz: tiltZ, wallTint, roofTint: worn ? new T.Color(0xa09482) : formAge3D(T, mat.roofType, roofYears3D(hh, tick), 26, 1 - roll) });
      if (ctx.nightGlow && (ctx.lod ?? 2) >= 1) for (const side of [-1, 1]) { const u = side * lw * 0.31 * fitSc, v = (ld / 2 + 0.42) * fitSc; B.put('glowBox', u * Math.cos(yaw0) - v * Math.sin(yaw0), Math.min(3.18 * k, H * 0.62) * fitSc, u * Math.sin(yaw0) + v * Math.cos(yaw0), 1.5 * fitSc, 0.58 * fitSc, 0.08, null, yaw0); }
    }
  }
  if (spec.isHall && !worn) {
    // Village heraldic banner pole beside the chief's hall
    if (ctx.bannerCol) {
      B.put('woodCyl', w * 0.58, 6.2, d * 0.42, 0.48, 12.4, 0.48, P.palisade);
      B.put('accentBox', w * 0.58 + 1.4, 11.1, d * 0.42, 2.8, 1.8, 0.25, ctx.bannerCol);
    }
  }
  if ((ctx.lod ?? 2) >= 1) renderYard3D(B.kit, hh, P, ctx.g);
}

function drawHouseRuin2D(c, w, d, state, px) {
  if (state === 'ruin') {
    c.fillStyle = C.dark ? 'rgba(118,108,94,.52)' : 'rgba(130,118,100,.48)';
    c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? 'rgba(165,152,132,.75)' : 'rgba(105,94,78,.8)';
    c.lineWidth = px(1.1); c.setLineDash([px(2.5), px(2)]);
    c.strokeRect(-w / 2, -d / 2, w, d); c.setLineDash([]);
    c.beginPath();
    c.moveTo(-w * 0.36, -d * 0.34); c.lineTo(w * 0.36, d * 0.34);
    c.moveTo(w * 0.36, -d * 0.34); c.lineTo(-w * 0.36, d * 0.34);
    c.stroke();
  } else {
    c.fillStyle = C.dark ? 'rgba(30,26,24,.82)' : 'rgba(46,40,36,.72)';
    c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? 'rgba(110,92,82,.65)' : 'rgba(65,52,44,.8)';
    c.lineWidth = px(1.2);
    c.strokeRect(-w / 2, -d / 2, w, d);
  }
}

function drawWornCrack2D(c, w, d, px) {
  c.strokeStyle = C.dark ? 'rgba(18,14,10,.85)' : 'rgba(40,30,20,.8)';
  c.lineWidth = px(1.1); c.setLineDash([px(2), px(1.5)]);
  c.beginPath(); c.moveTo(-w * 0.38, -d * 0.28); c.lineTo(w * 0.34, d * 0.32); c.stroke();
  c.setLineDash([]);
}

/* ---------- Register Shelter (m74 temporary family lean-to of poles, boughs & turf) ---------- */
registerBuildingKind('shelter', {
  label: 'шалаш', fp: { width: 4, depth: 3 },
  build3D(B, sh, _state, { P, nightGlow, winter }) {
    // Р4: Low packed-earth foundation skirt so lean-to shelters on hillsides never float at corners
    B.put('earthBox', 0, -0.78, 0, 5.2, 1.85, 4.6, P.earth || P.rot);
    putForm3D(B, 'shelter', p => VILLAGE_FORMS.shelter(p), { s: 1.12, tint: winter ? 0xe8ece8 : 0xffffff });
    // Cozy small hearth ember & wispy smoke in the front fire ring during dusk/night or winter (+0 draw calls)
    if (nightGlow || winter) {
      B.put('glowBox', 0, 0.48, 3.36, 0.82, 0.66, 0.82, 0.5);
      B.smoke(0, 1.25, 3.36, 0.48);
    }
  },
  draw2D(c, _sh, _state, { px }) {
    // Handmade early-medieval A-frame lean-to: earthy base, thatched spruce gable, wooden ridgepole & small hearth dot
    c.fillStyle = C.dark ? '#5a5038' : '#7b6b4a';
    c.fillRect(-3.6, -2.8, 7.2, 5.6);
    c.fillStyle = C.dark ? '#9c8b52' : '#baa364';
    c.beginPath(); c.moveTo(-3.4, -2.6); c.lineTo(3.4, -2.6); c.lineTo(0, 0); c.closePath(); c.fill();
    c.fillStyle = C.dark ? '#73683f' : '#8f7d4c';
    c.beginPath(); c.moveTo(-3.4, 2.6); c.lineTo(3.4, 2.6); c.lineTo(0, 0); c.closePath(); c.fill();
    c.strokeStyle = C.dark ? '#46331e' : '#583f24'; c.lineWidth = px(1.1);
    c.beginPath(); c.moveTo(-3.8, 0); c.lineTo(3.8, 0); c.stroke();
    // Small hearth campfire dot in front of entrance
    c.fillStyle = '#e8963e';
    c.beginPath(); c.arc(0, 4.1, 1.15, 0, 7); c.fill();
  }
});

registerBuildingKind('hut', {
  label: 'землянка', fp: { width: 8, depth: 7 },
  build3D(B, hh, state, ctx) {
    buildHouseCommon3D(B, hh, state, ctx, {
      wallH: 1.4, roofH: 3.2, alongZ: false, isHut: true,
      wallCol: (_h, P) => P.hutWall.clone(),
      roofCol: (_h, P, roofC) => P.hutRoof.clone().lerp(roofC, 0.16)
    });
  },
  draw2D(c, hh, state, { px }) {
    const { width: rawW, depth: rawD } = houseFootprint(hh);
  const fitSc = Number.isFinite(ctx.fitScale) ? ctx.fitScale : 1;
  const w = rawW * fitSc, d = rawD * fitSc;
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    const rot = state === 'worn';
    c.fillStyle = rot ? (C.dark ? '#5a4e3e' : '#736553') : (C.dark ? '#6f6548' : '#8a7e5c');
    c.beginPath(); c.ellipse(0, 0, w * 0.54, d * 0.54, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = C.dark ? 'rgba(28,24,18,.75)' : 'rgba(55,46,32,.7)';
    c.lineWidth = px(1); c.stroke();
    c.strokeStyle = C.dark ? 'rgba(195,180,140,.55)' : 'rgba(60,52,38,.55)';
    c.beginPath(); c.moveTo(-w * 0.32, 0); c.lineTo(w * 0.32, 0); c.stroke();
    if (rot) drawWornCrack2D(c, w, d, px);
  }
});

registerBuildingKind('house', {
  label: 'изба', fp: { width: 10, depth: 10 },
  build3D(B, hh, state, ctx) {
    buildHouseCommon3D(B, hh, state, ctx, {
      wallH: 5.6, roofH: 4.5, alongZ: false,
      wallCol: (h, P, fill) => (h.earth ? P.daubWall : P.logWall).clone().lerp(fill, h.earth ? 0.08 : 0.16),
      roofCol: (h, P, roofC) => (h.earth ? P.daubRoof : roofC).clone()
    });
  },
  draw2D(c, hh, state, { fill, roof, px }) {
    const { width: rawW, depth: rawD } = houseFootprint(hh);
  const fitSc = Number.isFinite(ctx.fitScale) ? ctx.fitScale : 1;
  const w = rawW * fitSc, d = rawD * fitSc;
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    const rot = state === 'worn';
    const wallCol = rot ? (C.dark ? '#584b3d' : '#736352') : (hh.earth ? (C.dark ? '#a7926e' : '#c4ae82') : fill);
    const roofCol = rot ? (C.dark ? '#4c4034' : '#635546') : (hh.earth ? (C.dark ? '#8d7956' : '#a58f64') : roof);
    c.fillStyle = roofCol; c.fillRect(-w / 2, -d / 2, w, d);
    c.fillStyle = wallCol; c.globalAlpha *= 0.45; c.fillRect(-w / 2, -d / 2, w, d / 2); c.globalAlpha = 1;
    c.strokeStyle = C.dark ? 'rgba(15,18,24,.75)' : 'rgba(42,32,20,.6)';
    c.lineWidth = px(1); c.strokeRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = rot ? 'rgba(38,30,22,.7)' : (C.dark ? 'rgba(240,224,190,.65)' : 'rgba(255,248,232,.75)');
    c.lineWidth = px(1.2); c.beginPath(); c.moveTo(-w / 2 + 1, 0); c.lineTo(w / 2 - 1, 0); c.stroke();
    if (rot) drawWornCrack2D(c, w, d, px);
  }
});

registerBuildingKind('long', {
  label: 'длинный дом', fp: { width: 10, depth: 18 },
  build3D(B, hh, state, ctx) {
    buildHouseCommon3D(B, hh, state, ctx, {
      wallH: 4.0, roofH: 4.1, alongZ: true,
      wallCol: (_h, P, fill) => P.longWall.clone().lerp(fill, 0.12),
      roofCol: (_h, _P, roofC) => { const c = roofC.clone(); c.offsetHSL(0, -0.08, -0.05); return c; }
    });
  },
  draw2D(c, hh, state, { fill, roof, px }) {
    const { width: rawW, depth: rawD } = houseFootprint(hh);
  const fitSc = Number.isFinite(ctx.fitScale) ? ctx.fitScale : 1;
  const w = rawW * fitSc, d = rawD * fitSc;
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    const rot = state === 'worn';
    const baseCol = rot ? (C.dark ? '#544739' : '#6c5c4b') : roof;
    const litCol = rot ? (C.dark ? '#665748' : '#7f6e5b') : fill;
    c.fillStyle = baseCol; c.fillRect(-w / 2, -d / 2, w, d);
    c.fillStyle = litCol; c.globalAlpha *= 0.38; c.fillRect(-w / 2, -d / 2, w / 2, d); c.globalAlpha = 1;
    c.strokeStyle = C.dark ? 'rgba(15,18,24,.8)' : 'rgba(42,32,20,.65)';
    c.lineWidth = px(1.1); c.strokeRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = rot ? 'rgba(40,32,24,.7)' : (C.dark ? 'rgba(240,224,190,.72)' : 'rgba(255,248,232,.78)');
    c.lineWidth = px(1.4); c.beginPath(); c.moveTo(0, -d / 2 + 1); c.lineTo(0, d / 2 - 1); c.stroke();
    if (hh.ext) {
      c.strokeStyle = 'rgba(0,0,0,.32)'; c.lineWidth = px(0.9);
      for (let e = 1; e <= hh.ext; e++) { const yy = d / 2 - e * 4; c.beginPath(); c.moveTo(-w / 2, yy); c.lineTo(w / 2, yy); c.stroke(); }
    }
    if (rot) drawWornCrack2D(c, w, d, px);
  }
});

registerBuildingKind('hall', {
  label: 'зал вождя', fp: { width: 12, depth: 20 },
  build3D(B, hh, state, ctx) {
    buildHouseCommon3D(B, hh, state, ctx, {
      wallH: 9.0, roofH: 9.2, alongZ: true, isHall: true,
      wallCol: (_h, P, fill) => P.hallWall.clone().lerp(fill, 0.20),
      roofCol: (_h, _P, roofC) => { const c = roofC.clone(); c.offsetHSL(0, 0.05, C.dark ? 0.04 : -0.02); return c; }
    });
  },
  draw2D(c, hh, state, { fill, roof, px }) {
    const { width: rawW, depth: rawD } = houseFootprint(hh);
  const fitSc = Number.isFinite(ctx.fitScale) ? ctx.fitScale : 1;
  const w = rawW * fitSc, d = rawD * fitSc;
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    const rot = state === 'worn';
    const baseCol = rot ? (C.dark ? '#5d4d3c' : '#74614d') : roof;
    c.fillStyle = baseCol; c.fillRect(-w / 2, -d / 2, w, d);
    c.fillStyle = fill; c.globalAlpha *= 0.45; c.fillRect(-w / 2, -d / 2, w / 2, d); c.globalAlpha = 1;
    c.strokeStyle = rot ? '#8c7556' : (C.dark ? '#e8c468' : '#a87c1e');
    c.lineWidth = px(1.9); c.strokeRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = rot ? '#9c8664' : (C.dark ? '#f6da8a' : '#d6a42b');
    c.lineWidth = px(2.1); c.beginPath(); c.moveTo(0, -d / 2 + 1.2); c.lineTo(0, d / 2 - 1.2); c.stroke();
    c.lineWidth = px(1); c.beginPath();
    c.moveTo(-w * 0.35, -d * 0.25); c.lineTo(w * 0.35, -d * 0.25);
    c.moveTo(-w * 0.35, d * 0.25); c.lineTo(w * 0.35, d * 0.25);
    c.stroke();
    if (rot) drawWornCrack2D(c, w, d, px);
  }
});

/* ---------- Register B1/B3a Yard Outbuildings (store, barn, brew) ---------- */
registerBuildingKind('store', {
  label: 'клеть', fp: { width: 5, depth: 5 },
  build3D(B, o, _state, { P }) {
    const w = o.width || 5, d = o.depth || 5;
    putLogBuilding3D(B, 0, 0, 0, w, 3.6, d, P.storeWall, P.hutRoof, 'turf', 0, false, false, P);
  },
  draw2D(c, o, _state, { px }) {
    const w = o.width || 5, d = o.depth || 5;
    c.fillStyle = C.dark ? '#b6905e' : '#c69e66'; c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? '#4d371e' : '#6c4d29'; c.lineWidth = px(0.9); c.strokeRect(-w / 2, -d / 2, w, d);
    c.beginPath(); c.moveTo(-w / 2, -d / 2); c.lineTo(w / 2, d / 2); c.moveTo(w / 2, -d / 2); c.lineTo(-w / 2, d / 2); c.stroke();
  }
});

registerBuildingKind('barn', {
  label: 'хлев', fp: { width: 6, depth: 5 },
  build3D(B, o, _state, { P }) {
    const w = o.width || 6, d = o.depth || 5;
    putLogBuilding3D(B, 0, 0, 0, w, 2.7, d, P.barnWall, P.barnRoof, 'thatch', 0, false, false, P);
  },
  draw2D(c, o, _state, { px }) {
    const w = o.width || 6, d = o.depth || 5;
    c.fillStyle = C.dark ? '#9b8754' : '#bfa76a'; c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? '#4a3d24' : '#6e5c35'; c.lineWidth = px(0.9); c.strokeRect(-w / 2, -d / 2, w, d);
    c.beginPath(); c.moveTo(-w / 2 + 0.8, 0); c.lineTo(w / 2 - 0.8, 0); c.stroke();
  }
});

registerBuildingKind('brew', {
  label: 'пивоварня', fp: { width: 6, depth: 5 },
  build3D(B, o, _state, { P }) {
    const w = o.width || 6, d = o.depth || 5;
    putLogBuilding3D(B, 0, 0, 0, w, 4.0, d, P.brewWall, P.brewRoof, 'shingle', 0, false, false, P);
    B.put('stoneBox', w * 0.24, 6.2, -d * 0.18, 1.5, 4.8, 1.5, P.brewChim);
    B.smoke(w * 0.24, 9.0, -d * 0.18, 0.90);
    for (const side of [-1.35, 1.35]) B.put('woodCyl', side, 1.0, -d * 0.5 - 1.35, 2.0, 2.2, 2.0, P.barrel, 0, 0, 0, true);
  },
  draw2D(c, o, _state, { px, now }) {
    const w = o.width || 6, d = o.depth || 5;
    c.fillStyle = C.dark ? '#c9783e' : '#b86228'; c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? '#f0c47a' : '#5e2e10'; c.lineWidth = px(1.0); c.strokeRect(-w / 2, -d / 2, w, d);
    c.fillStyle = '#3b332e'; c.beginPath(); c.arc(w * 0.24, -d * 0.22, 1.1, 0, 7); c.fill();
    c.fillStyle = C.dark ? '#d9a452' : '#8a541d';
    c.beginPath(); c.arc(-1.1, -d / 2 - 1.1, 0.9, 0, 7); c.arc(1.1, -d / 2 - 1.1, 0.9, 0, 7); c.fill();
    const tt = reduce ? 0 : (now || 0) / 1200;
    for (let i = 0; i < 2; i++) {
      const p = (tt + i * 0.5 + o.x * 0.03) % 1;
      c.fillStyle = rgba(C.dark ? 'rgb(225,215,195)' : 'rgb(110,105,95)', 0.45 * (1 - p));
      c.beginPath(); c.arc(w * 0.24 + p * 2.5, -d * 0.22 - p * 5, 0.9 + p * 1.4, 0, 7); c.fill();
    }
  }
});

/* ---------- Register B0 Public Buildings (workshop, granary, shrine, well) ---------- */
registerBuildingKind('workshop', {
  label: 'мастерская', fp: { width: 18, depth: 13 },
  build3D(B, bd, state, { P, hasCrafter }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, w, d, state, P); return; }
    const worn = state === 'worn', hs = worn ? 0.86 : 1;
    putForm3D(B, 'roofed workshop', p => VILLAGE_FORMS.workshop(p), { sx: w / 18, sz: d / 13, sy: hs, worn });
    if (hasCrafter) {
      B.put('glowBox', (-2.2 - 8.6 * 0.31) * w / 18, 2.44 * hs, (-0.4 + 3.92) * d / 13, 1.25, 0.52, 0.10);
      B.smoke(0, 9.4 * hs, -2.1 * d / 13, 1.12);
    }
  },
  draw2D(c, bd, state, { fill, roof, px, now, hasCrafter }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    c.scale(1.3, 1.3);
    c.beginPath(); c.rect(-9, -4, 18, 10); c.rect(4, -12, 3.5, 7);
    c.fillStyle = state === 'worn' ? (C.dark ? '#5a5046' : '#74685c') : roof; c.fill();
    c.fillStyle = state === 'worn' ? (C.dark ? '#6d6256' : '#897c6e') : fill; c.fillRect(-7, -2, 14, 7);
    c.fillStyle = roof; c.fillRect(-2, 1, 4, 5);
    if (hasCrafter) {
      const t = reduce ? 0 : (now || 0) / 900;
      for (let i = 0; i < 3; i++) {
        const p = (t + i / 3) % 1;
        c.fillStyle = rgba(C.muted, 0.45 * (1 - p));
        c.beginPath(); c.arc(5.7 + Math.sin(p * 6 + i) * 2, -13 - p * 12, 2 + p * 3, 0, 7); c.fill();
      }
    }
  },
  worldCoords2D: false
});

registerBuildingKind('granary', {
  label: 'амбар', fp: { width: 11, depth: 11 },
  build3D(B, bd, state, { P }) {
    const { width: w, depth: d } = buildFootprint(bd);
    const dia = Math.max(9.5, Math.min(w, d));
    if (state === 'ruin' || state === 'burned') {
      buildGenericRuin3D(B, dia * 0.85, dia * 0.85, state, P);
      return;
    }
    const worn = state === 'worn', hs = worn ? 0.86 : 1;
    putForm3D(B, 'granary', p => VILLAGE_FORMS.granary(p), { s: dia / 10, sy: dia / 10 * hs, worn });
  },
  draw2D(c, bd, state, { fill, roof, px }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    c.scale(1.3, 1.3);
    c.beginPath(); c.rect(-5, -4, 10, 10); c.moveTo(-6.5, -4); c.lineTo(0, -11); c.lineTo(6.5, -4); c.closePath();
    c.fillStyle = state === 'worn' ? (C.dark ? '#6d6256' : '#897c6e') : fill; c.fill();
    c.beginPath(); c.moveTo(-6.5, -4); c.lineTo(0, -11); c.lineTo(6.5, -4); c.closePath();
    c.fillStyle = state === 'worn' ? (C.dark ? '#5a5046' : '#74685c') : roof; c.fill();
    c.strokeStyle = roof; c.lineWidth = px(1); c.beginPath(); c.moveTo(-5, 1); c.lineTo(5, 1); c.stroke();
  }
});

registerBuildingKind('shrine', {
  label: 'святилище', fp: { width: 10, depth: 10 },
  build3D(B, bd, state, { P, g, W0 }) {
    const f = W0.faiths && W0.faiths[g?.faith];
    const sCol = hsl3(f ? f.hue : (g ? g.hue : 40), -2);
    if (state === 'ruin' || state === 'burned') {
      B.put(state === 'burned' ? 'charCyl' : 'wornBox', 0, 2.0, 0, 7.2, 4.0, 7.2, state === 'burned' ? P.burnt : P.rubble, 0.2);
      return;
    }
    const worn = state === 'worn';
    if (worn) sCol.lerp(P.rot, 0.52);
    B.put('accentCone', 0, worn ? 9.5 : 11, 0, 10.4, worn ? 19 : 22, 10.4, sCol, 0, 0, worn ? 0.08 : 0);
  },
  draw2D(c, bd, state, { g, W0, roof, px }) {
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, 10, 10, state, px); return; }
    const f = W0.faiths && W0.faiths[g?.faith];
    c.fillStyle = f ? hueC(f.hue, 1, -4) : roof;
    c.beginPath();
    c.moveTo(-7, 5); c.lineTo(7, 5); c.lineTo(4, -1); c.lineTo(2, -1); c.lineTo(0, -9); c.lineTo(-2, -1); c.lineTo(-4, -1);
    c.closePath(); c.fill();
  }
});

registerBuildingKind('well', {
  label: 'колодец', fp: { width: 9, depth: 9 },
  build3D(B, bd, state, { P }) {
    if (state === 'ruin' || state === 'burned') {
      B.put('stoneCyl', 0, 0.7, 0, 6.2, 1.4, 6.2, state === 'burned' ? P.burnt : P.rubble);
      B.put('foliage', 1.8, 0.7, 1.4, 2.2, 1.4, 2.2, P.hutRoof, 0.8);
      return;
    }
    const worn = state === 'worn';
    putForm3D(B, bd.dry ? 'well dry' : 'well', p => VILLAGE_FORMS.well(p, !bd.dry), { s: 1.18, worn });
  },
  draw2D(c, bd, state, { px }) {
    c.beginPath(); c.arc(0, 0, 5, 0, 7);
    c.fillStyle = state === 'ruin' || state === 'burned' ? '#585048' : bd.dry ? '#a08060' : (C.dark ? '#5aa0d0' : '#4a90c8');
    c.fill();
    c.lineWidth = px ? Math.min(2.4, px(2.2)) : 2.2;
    c.strokeStyle = C.dark ? '#9a9a90' : '#7d7a70'; c.stroke();
  }
});

/* ---------- Register Special Construction Site Kinds (bridge, mend, extend, rebuild, yardOut) ---------- */
registerBuildingKind('bridge', {
  label: 'мост', worldSite2D: true,
  site3D(B, st, { P }) {
    if (!st.approaches) return;
    const [a, b0] = st.approaches;
    for (const p of [a, b0]) B.world('woodBox', p.x, 0.4, p.y, 6, 0.8, 10, P.siteTimber);
    if (st.phase === 'supports' || st.phase === 'deck') {
      const mid = (a.x + b0.x) / 2, top = Math.max(gh(a.x, a.y), gh(b0.x, b0.y)) + 1;
      for (const x of [a.x + (mid - a.x) * 0.6, b0.x + (mid - b0.x) * 0.6]) {
        const base = gh(x, a.y);
        B.kit.pools.woodBox.add(x, (top + base) / 2, a.y, 2.5, top - base, 10, 0, P.siteTimber);
      }
      if (st.phase === 'deck') {
        B.kit.pools.woodBox.add(mid, top, a.y, Math.abs(b0.x - a.x) * (0.3 + 0.7 * (st.prog / st.need - 0.68) / 0.32), 1.2, 9, 0, P.siteTimber);
      }
    }
  },
  site2D(c, st) {
    if (!st.approaches) return;
    const [a, b] = st.approaches;
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
  }
});

registerBuildingKind('mend', {
  label: 'починка дома', worldSite2D: true,
  site3D(B, st, { g, P }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h) { defaultSite3D(B, st, { P }); return; }
    const fp = houseFootprint(h), ha = houseAngle2D(h, g);
    const kh = h.kind === 'hall' ? 9.5 : h.kind === 'hut' ? 2.8 : 6.2;
    const hb = makeLocalBuilder3D(B.kit, h.x, h.y, ha);
    for (const dx of [-fp.width * 0.56, fp.width * 0.56]) for (const dz of [-fp.depth * 0.4, fp.depth * 0.4]) {
      hb.put('woodBox', dx, kh * 0.5, dz, 0.55, kh, 0.55, P.siteTimber, 0, 0, 0, true);
    }
    hb.put('woodBox', 0, kh + 2.2, 0, fp.width * 0.55, 0.7, fp.depth * 0.45, P.sitePatch);
  },
  site2D(c, st, { g, px }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h) return;
    const fp = houseFootprint(h);
    c.translate(h.x, h.y); c.rotate(houseAngle2D(h, g));
    c.setLineDash([]);
    c.strokeStyle = C.dark ? '#e8cc94' : '#9c6e32'; c.lineWidth = px(1.4);
    c.strokeRect(-fp.width / 2 - 1.4, -fp.depth / 2 - 1.4, fp.width + 2.8, fp.depth + 2.8);
    c.fillStyle = C.dark ? 'rgba(232,200,130,.75)' : 'rgba(218,176,96,.85)';
    c.fillRect(-fp.width * 0.25, -fp.depth * 0.22, fp.width * 0.5, fp.depth * 0.36);
  }
});

registerBuildingKind('extend', {
  label: 'прируб к дому', worldSite2D: true,
  site3D(B, st, { g, P }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h) { defaultSite3D(B, st, { P }); return; }
    const fp = houseFootprint(h), ha = houseAngle2D(h, g), bd = yardBackDir(h);
    const ex = h.x + bd.x * (fp.depth / 2 + 2), ez = h.y + bd.y * (fp.depth / 2 + 2);
    const eh = h.kind === 'hall' ? 8.5 : h.kind === 'long' ? 4.8 : 5.8;
    const eb = makeLocalBuilder3D(B.kit, ex, ez, ha);
    putTrampledSite3D(eb, fp.width * 0.96, 4.2, P, 131, false);
    for (const dx of [-fp.width * 0.44, fp.width * 0.44]) for (const dz of [-1.6, 1.6]) {
      eb.put('woodBox', dx, eh * 0.5, dz, 0.7, eh, 0.7, P.siteTimber, 0, 0, 0, true);
    }
    if (st.phase === 'roof' || st.phase === 'finish') eb.put('woodBox', 0, eh, 0, fp.width, 0.8, 4.2, P.sitePatch);
  },
  site2D(c, st, { g }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h) return;
    const fp = houseFootprint(h), d = yardBackDir(h);
    c.translate(h.x + d.x * (fp.depth / 2 + 2), h.y + d.y * (fp.depth / 2 + 2)); c.rotate(houseAngle2D(h, g));
    c.fillStyle = C.dark ? 'rgba(222,179,102,.2)' : 'rgba(180,126,52,.2)';
    c.fillRect(-fp.width / 2, -2, fp.width, 4); c.strokeRect(-fp.width / 2, -2, fp.width, 4);
  }
});

registerBuildingKind('rebuild', {
  label: 'перестройка дома', worldSite2D: true,
  site3D(B, st, { g, P }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h) { defaultSite3D(B, st, { P }); return; }
    const { width: w, depth: d } = buildFootprint(st);
    const bd = yardBackDir(h), side = { x: -bd.y, y: bd.x }, dir = ((h.gen || 0) + 1) % 2 ? 3.5 : -3.5;
    const rx0 = h.x + side.x * dir, rz0 = h.y + side.y * dir, ha = houseAngle2D(h, g);
    const fh = st.hk === 'hall' ? 9.2 : st.hk === 'hut' ? 2.4 : 6.0;
    const rb = makeLocalBuilder3D(B.kit, rx0, rz0, ha);
    putTrampledSite3D(rb, w * 0.98, d * 0.98, P, 157, false);
    for (const dx of [-w * 0.44, w * 0.44]) for (const dz of [-d * 0.44, d * 0.44]) {
      rb.put('woodBox', dx, fh * 0.5, dz, 0.8, fh, 0.8, P.siteTimber, 0, 0, 0, true);
    }
    if (st.phase === 'roof' || st.phase === 'finish') rb.put('woodBox', 0, fh, 0, w, 0.9, d, P.sitePatch);
  },
  site2D(c, st, { g }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h) return;
    const { width: w, depth: d } = buildFootprint(st);
    const bd = yardBackDir(h), side = { x: -bd.y, y: bd.x }, dir = ((h.gen || 0) + 1) % 2 ? 3.5 : -3.5;
    c.translate(h.x + side.x * dir, h.y + side.y * dir); c.rotate(houseAngle2D(h, g));
    c.fillStyle = C.dark ? 'rgba(222,179,102,.18)' : 'rgba(180,126,52,.18)';
    c.fillRect(-w / 2, -d / 2, w, d); c.strokeRect(-w / 2, -d / 2, w, d);
  }
});

registerBuildingKind('yardOut', {
  label: 'постройка во дворе', worldSite2D: true,
  site3D(B, st, { g, P }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h || typeof SIM.yardLayout !== 'function') { defaultSite3D(B, st, { P }); return; }
    const lay = SIM.yardLayout({ ...h, out: { ...(h.out || {}), [st.part]: 1 } });
    const ob = lay && lay.out.find(o => o.kind === st.part);
    if (!ob) return;
    const yb = makeLocalBuilder3D(B.kit, ob.x, ob.y, ob.angle || 0);
    putTrampledSite3D(yb, ob.width * 0.98, ob.depth * 0.98, P, 181, false);
    yb.put('woodBox', 0, 1.8, 0, ob.width * 0.85, 3.0, ob.depth * 0.85, P.sitePatch);
  },
  site2D(c, st, { g }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h || typeof SIM.yardLayout !== 'function') return;
    const lay = SIM.yardLayout({ ...h, out: { ...(h.out || {}), [st.part]: 1 } });
    if (st.part === 'fence' && lay && lay.fence) {
      c.beginPath();
      lay.fence.forEach((pt, i) => i ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y));
      c.closePath(); c.stroke();
    } else {
      const ob = lay && lay.out.find(o => o.kind === st.part);
      if (ob) { c.translate(ob.x, ob.y); c.rotate(ob.angle || 0); c.strokeRect(-ob.width / 2, -ob.depth / 2, ob.width, ob.depth); }
    }
  }
});
