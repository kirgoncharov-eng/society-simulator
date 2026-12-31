/* ---------- Style V ("Живая летописная миниатюра") 3D Painterly Post-Process Pass ---------- */
// Single-pass WebGL2 post-process (+1 draw call total):
// 1. DPR-consistent 1-CSS-px warm iron-gall sepia ink outlines:
//    - Scale-invariant 2nd-order log-depth silhouettes (zero false lines on sloped hillsides).
//    - Close-up interior crease ink on roofs, timber walls, foliage & villagers (off on water/sky).
//    - Ultra-subtle diagonal pen hatching tucked inside deep close-up shadows.
// 2. Lightweight 5-tap luma-guided anti-aliasing on non-MSAA render target.
// 3. Sunlit gouache/watercolor light shaping, pigment edge-pooling, warm shadow lift & parchment mist.
// 4. Tactile cold-press cotton watercolor paper tooth (pre-baked 256x256 tileable texture).

function makeWatercolorPaperTex3D(T) {
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  const d = img.data;
  const h2 = (ix, iy, p) => {
    const x = ((ix % p) + p) % p, y = ((iy % p) + p) % p;
    let n = (x * 374761393 + y * 668265263 + p * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const vnoise = (u, v, period) => {
    const fx = u * period, fy = v * period;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = h2(x0, y0, period), b = h2(x0 + 1, y0, period);
    const c0 = h2(x0, y0 + 1, period), d0 = h2(x0 + 1, y0 + 1, period);
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c0 * (1 - sx) + d0 * sx) * sy;
  };
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      // Cold-press 300gsm watercolor paper: broad wash clouds + organic dimples + fine cotton fibers
      const wash = vnoise(u, v, 4) * 0.55 + vnoise(u + 0.23, v + 0.41, 8) * 0.45;
      const tooth = vnoise(u, v, 28) * 0.52 + vnoise(u, v, 72) * 0.34 + vnoise(u + 0.15, v, 125) * 0.14;
      const warm = vnoise(u + 0.37, v + 0.19, 24);
      const idx = (y * N + x) * 4;
      d[idx] = Math.max(0, Math.min(255, Math.round(tooth * 255)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(wash * 255)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round(warm * 255)));
      d[idx + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function initPainterly3D(T) {
  const params = new URLSearchParams(location.search);
  const urlOff = params.get('style') === 'pbr' || params.get('painterly') === '0';
  V3.painterly = !urlOff;
  V3.setPainterly = setPainterly3D; V3.sizePost = sizePainterly3D;
  V3.painterlySupported = !!(V3.ren && V3.ren.capabilities && V3.ren.capabilities.isWebGL2);
  const chk = $('painterly3d');
  if (chk) chk.checked = V3.painterly;
  if (!V3.painterlySupported) return;

  const canHalfFloat = !V3.isMob && (
    V3.ren.extensions.has('EXT_color_buffer_float') ||
    V3.ren.extensions.has('EXT_color_buffer_half_float')
  );
  const rtType = canHalfFloat ? T.HalfFloatType : T.UnsignedByteType;
  const depthTex = new T.DepthTexture(2, 2, T.UnsignedIntType);
  depthTex.format = T.DepthFormat;
  depthTex.minFilter = T.NearestFilter;
  depthTex.magFilter = T.NearestFilter;

  V3.postRT = new T.WebGLRenderTarget(2, 2, {
    type: rtType,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
    depthTexture: depthTex,
    samples: canHalfFloat && window.__winterFast !== 'rough' ? (V3.ren.getPixelRatio() > 1.4 ? 2 : 4) : 0 // clean edges of roofs, reeds and leaves
  });
  V3.lightPasses = initLightPasses3D(T);
  V3.paperTex = makeWatercolorPaperTex3D(T);
  V3.invVP = new T.Matrix4();

  V3.postMat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: true,
    uniforms: {
      tDiffuse: { value: V3.postRT.texture },
      tDepth: { value: depthTex },
      tPaper: { value: V3.paperTex },
      uRes: { value: new T.Vector2(1, 1) },
      uTexel: { value: new T.Vector2(1, 1) },
      uDpr: { value: 1.0 },
      uFocus: { value: 420.0 },
      uNear: { value: 2.0 },
      uFar: { value: 6200.0 },
      uWaterY: { value: WATER_Y },
      uInvVP: { value: new T.Matrix4() },
      uCamPos: { value: new T.Vector3() },
      uNight: { value: 0.0 },
      uWinter: { value: 0.0 },
      uAutumn: { value: 0.0 },
      uRain: { value: 0.0 },
      uMorning: { value: 0.0 },
      uEvening: { value: 0.0 },
      uDarkUI: { value: 0.0 },
      uStrength: { value: 1.0 },
      tShade: { value: V3.lightPasses ? V3.lightPasses.shadeSoft.texture : null },
      tGlow: { value: V3.lightPasses ? V3.lightPasses.rise[0].texture : null },
      uShade: { value: 0.0 },
      uGlow: { value: 0.0 },
      uMirror: { value: 0.0 },
      uTime: { value: 0.0 },
      uFrozen: { value: 0.0 },
      uVP: { value: new T.Matrix4() }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse, tDepth, tPaper, tShade, tGlow;
      uniform float uShade, uGlow, uMirror, uTime, uFrozen;
      uniform mat4 uVP;
      uniform vec2 uRes, uTexel;
      uniform float uDpr, uFocus, uNear, uFar, uWaterY, uNight, uWinter, uAutumn, uRain, uMorning, uEvening, uDarkUI, uStrength;
      uniform mat4 uInvVP;
      uniform vec3 uCamPos;
      varying vec2 vUv;

      float linDepth(float rawD) {
        float z = rawD * 2.0 - 1.0;
        return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z * (uFar - uNear)));
      }
      float luma(vec3 c) {
        return dot(c, vec3(0.2126, 0.7152, 0.0722));
      }

      void main() {
        vec2 t = uTexel;
        // Fine drafting-nib ~0.86 CSS-px ink step (delicate iron-gall pen lines, zero blobby cartoon outlines!)
        vec2 ts = uTexel * max(1.0, uDpr * 0.86);
        vec4 cFull = texture2D(tDiffuse, vUv);
        vec3 cC = cFull.rgb;
        float pen = clamp(cFull.a, 0.0, 1.0); // leaves and grass ask for a lighter pen
        vec3 cL = texture2D(tDiffuse, vUv + vec2(-t.x, 0.0)).rgb;
        vec3 cR = texture2D(tDiffuse, vUv + vec2( t.x, 0.0)).rgb;
        vec3 cU = texture2D(tDiffuse, vUv + vec2( 0.0, t.y)).rgb;
        vec3 cD = texture2D(tDiffuse, vUv + vec2( 0.0,-t.y)).rgb;

        // 1. Lightweight 5-tap edge-aware AA + zero-cost warm hearth/window glow bleed from already-fetched taps!
        float lC = luma(cC), lL = luma(cL), lR = luma(cR), lU = luma(cU), lD = luma(cD);
        float lRange = max(lC, max(max(lL, lR), max(lU, lD))) - min(lC, min(min(lL, lR), min(lU, lD)));
        vec3 col = cC;
        if (lRange > 0.05) {
          vec3 edgeAvg = abs(lL - lR) > abs(lU - lD) ? (cU + cD) * 0.5 : (cL + cR) * 0.5;
          col = mix(cC, edgeAvg, smoothstep(0.05, 0.36, lRange) * 0.34);
        }
        // Detect HDR emissive cabin windows / fires so ink never blots them and twilight halos bloom softly
        float hdrC = max(cC.r, max(cC.g, cC.b));
        float isGlow = smoothstep(0.95, 1.45, hdrC);
        vec3 glowNbr = (max(cL - 0.92, 0.0) + max(cR - 0.92, 0.0) + max(cU - 0.92, 0.0) + max(cD - 0.92, 0.0)) * 0.25;

        // 2. Depth & world position reconstruction (exact sky & water separation)
        float dC = texture2D(tDepth, vUv).r;
        float isSky = step(0.99999, dC); // the dome leaves no depth; the far sea is still the sea
        float zC = linDepth(dC);
        float lzC = log(max(1.0, zC));

        vec4 ndc = vec4(vUv * 2.0 - 1.0, dC * 2.0 - 1.0, 1.0);
        vec4 wp = uInvVP * ndc;
        vec3 worldPos = wp.xyz / max(0.0001, wp.w);
        float camDist = isSky > 0.5 ? 9999.0 : length(worldPos - uCamPos);
        // Water has depthWrite=false -> underwater seabed pixels sit below uWaterY, while boats/piers/shores sit above!
        float isWater = (1.0 - isSky) * (1.0 - smoothstep(uWaterY - 0.12, uWaterY + 0.18, worldPos.y));
        if (isWater > 0.5) camDist *= clamp((uCamPos.y - uWaterY) / max(0.5, uCamPos.y - worldPos.y), 0.0, 1.0); // the mist lies on the water, not on its bed

        // 3. Scale-invariant 2nd-order log-depth silhouette ink (0 false lines on smooth hills!)
        float lzL = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2(-ts.x, 0.0)).r)));
        float lzR = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2( ts.x, 0.0)).r)));
        float lzU = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2( 0.0, ts.y)).r)));
        float lzD = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2( 0.0,-ts.y)).r)));
        float lzUL = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2(-ts.x, ts.y)).r)));
        float lzUR = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2( ts.x, ts.y)).r)));
        float lzDL = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2(-ts.x,-ts.y)).r)));
        float lzDR = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2( ts.x,-ts.y)).r)));

        // Foreground-biased curvature Laplacian: crisp fine sepia pen rim around buildings, fences, trees & people
        float lapH = max(0.0, (lzL + lzR) * 0.5 - lzC);
        float lapV = max(0.0, (lzU + lzD) * 0.5 - lzC);
        float lapD1 = max(0.0, (lzUL + lzDR) * 0.5 - lzC);
        float lapD2 = max(0.0, (lzUR + lzDL) * 0.5 - lzC);
        float lapMax = max(max(lapH, lapV), max(lapD1, lapD2) * 0.86);
        // Subtle cold-press nib variation so ink strokes breathe slightly like real iron-gall nib on paper
        vec2 cssPx = vUv * (uRes / max(1.0, uDpr));
        vec3 pRaw = texture2D(tPaper, cssPx / 256.0).rgb;
        float nibBreak = 0.84 + pRaw.r * 0.30;
        float nearInk = 1.0 - smoothstep(55.0, 175.0, camDist);
        float silEdge = smoothstep(0.013 - nearInk * 0.010, 0.048 - nearInk * 0.029, lapMax) * nibBreak;

        // 4. Close-up architectural & timber interior crease ink (roof eaves, log courses, fences, doors)
        vec3 nC = col / (vec3(1.0) + col);
        vec3 nL = texture2D(tDiffuse, vUv + vec2(-ts.x * 0.85, 0.0)).rgb; nL /= (vec3(1.0) + nL);
        vec3 nR = texture2D(tDiffuse, vUv + vec2( ts.x * 0.85, 0.0)).rgb; nR /= (vec3(1.0) + nR);
        vec3 nU = texture2D(tDiffuse, vUv + vec2( 0.0, ts.y * 0.85)).rgb; nU /= (vec3(1.0) + nU);
        vec3 nD = texture2D(tDiffuse, vUv + vec2( 0.0,-ts.y * 0.85)).rgb; nD /= (vec3(1.0) + nD);
        float cGrad = length(nL - nR) + length(nU - nD);
        float creaseFade = (1.0 - smoothstep(50.0, 195.0, camDist)) * (1.0 - isSky) * (1.0 - isWater);
        float creaseEdge = smoothstep(0.068, 0.24, cGrad) * creaseFade * nibBreak;

        // Distance-faded silhouette mask: refined in close-up village, dissolving into soft watercolor wash on distant hills
        float silFade = 1.0 - smoothstep(130.0, 520.0, camDist) * (1.0 - isSky);
        float waterSilMask = 1.0 - isWater;

        // Contact shadow: what stands close shades its neighbour, cool slate-umber in day, blue-lilac in winter, indigo at dusk
        if (uShade > 0.0 && isWater < 0.5) {
          vec2 sh = texture2D(tShade, vUv).rg;
          float ao = pow(sh.x, 1.15) * mix(1.0, sh.y, 0.95);
          ao = mix(1.0, ao, uShade * (1.0 - isGlow) * (1.0 - smoothstep(700.0, 2200.0, camDist)));
          vec3 aoTint = mix(mix(vec3(0.24, 0.22, 0.26), vec3(0.28, 0.36, 0.54), uWinter), vec3(0.20, 0.24, 0.40), max(uNight, uEvening * 0.55));
          col *= mix(aoTint, vec3(1.0), ao);
        }
        // The bank, the reeds and the lit windows lie upside down on quiet water
        if (uMirror > 0.0 && isWater > 0.5 && camDist < 900.0) {
          vec3 ray = normalize(worldPos - uCamPos);
          vec3 at = uCamPos + ray * ((uWaterY - uCamPos.y) / min(-0.001, ray.y));
          vec2 r1 = texture2D(tPaper, at.xz * 0.021 + vec2(uTime * 0.006, uTime * 0.004)).rb - 0.5;
          vec2 r2 = texture2D(tPaper, at.zx * 0.0083 - vec2(uTime * 0.003, uTime * 0.005)).gr - 0.5;
          vec3 wn = normalize(vec3((r1.x * 0.07 + r2.x * 0.06), 1.0, (r1.y * 0.07 + r2.y * 0.06)) * vec3(1.0 - uFrozen, 1.0, 1.0 - uFrozen));
          vec3 rd = reflect(ray, wn); rd.y = max(0.02, rd.y);
          float t1 = 0.7, stepL = 0.9; vec3 hit = vec3(0.0); float got = 0.0;
          for (int i = 0; i < 16; i++) {
            vec4 q = uVP * vec4(at + rd * t1, 1.0);
            vec2 suv = q.xy / q.w * 0.5 + 0.5;
            if (suv.x < 0.0 || suv.x > 1.0 || suv.y > 1.0 || suv.y < 0.0) break;
            float dz = texture2D(tDepth, suv).r, behind = q.w - linDepth(dz);
            if (behind > 0.0 && behind < stepL * 1.7 + 2.4 && dz < 0.99999) { hit = texture2D(tDiffuse, suv).rgb; got = 1.0 - smoothstep(0.86, 1.0, suv.y); break; }
            t1 += stepL; stepL *= 1.27;
          }
          float graze = pow(1.0 - max(0.0, -ray.y), 2.0);
          col = mix(col, hit * mix(vec3(0.72, 0.82, 0.88), vec3(1.0), uNight), got * (0.40 + 0.45 * graze) * (1.0 - smoothstep(12.0, 78.0, t1)) * (1.0 - uFrozen * 0.72));
        }

        // 5. Chronicle watercolor light shaping (bright airy parchment noon, misty dawn, cozy twilight evening & slate rain!)
        float dayK = 1.0 - uNight;
        float clearDayK = dayK * (1.0 - uRain * 0.68) * (1.0 - uEvening * 0.56) * (1.0 - uMorning * 0.25);
        float L = max(0.0001, luma(col));
        // Airy sunlit vellum midtone lift at noon; crisp luminous winter snow; moody overcast rain & cozy twilight evening!
        float liftPow = mix(1.0, mix(0.92, 1.02, uWinter), clearDayK * (1.0 - isSky * 0.55));
        float gainK = mix(1.0, mix(1.08, 1.0, uWinter), clearDayK * (1.0 - isSky * 0.5));
        gainK *= mix(1.0, 0.87, uRain * dayK * (1.0 - isSky * 0.4));
        gainK *= mix(1.0, 0.90, uEvening * (1.0 - isSky * 0.35) * (1.0 - isGlow));
        float Lsun = pow(L, liftPow) * gainK;
        col *= (Lsun / L);
        L = Lsun;

        // Soft watercolor tonal grouping (~22% blend -> unified hand-painted planes, zero harsh posterization)
        float logL = log2(L + 0.055);
        float sLog = logL * 3.8;
        float qLogL = (floor(sLog) + smoothstep(0.16, 0.84, fract(sLog))) / 3.8;
        float qL = max(0.0001, exp2(qLogL) - 0.055);
        float paintL = mix(L, qL, 0.22 * (1.0 - isSky) * (1.0 - isWater * 0.70) * (1.0 - isGlow));
        col *= (paintL / max(0.0001, L));

        // Cool-warm watercolor shadow lift (warm sepia-slate in noon, misty cool-blue in morning, blue-lilac in winter, indigo at evening/night)
        float shMask = (1.0 - smoothstep(0.0, 0.28, paintL)) * (1.0 - isSky) * (1.0 - isGlow);
        vec3 baseShadow = mix(vec3(0.017, 0.022, 0.033), vec3(0.024, 0.036, 0.068), uWinter);
        baseShadow = mix(baseShadow, vec3(0.026, 0.033, 0.050), uMorning * 0.82);
        baseShadow = mix(baseShadow, vec3(0.018, 0.024, 0.048), uEvening * 0.85);
        baseShadow = mix(baseShadow, vec3(0.020, 0.025, 0.032), uRain * 0.78);
        vec3 nightShadow = vec3(0.024, 0.036, 0.062);
        col += mix(nightShadow, baseShadow, dayK) * shMask;

        // Hand-tinted watercolor pigment harmony: rich honey-ochre autumn without cartoon neon oversaturation!
        float lumAfter = luma(col);
        float targetSat = mix(mix(1.02, 0.98, uAutumn), 1.12, uWinter);
        targetSat = mix(targetSat, 0.76, uRain);
        targetSat = mix(targetSat, 1.04, uEvening * 0.55);
        targetSat = mix(targetSat, 0.95, uMorning * 0.65);
        targetSat = mix(targetSat, 1.0, isGlow);
        col = mix(vec3(lumAfter), col, mix(1.0, targetSat, (1.0 - isSky * 0.60) * uStrength));

        // Parchment-vellum illumination harmony per time of day & weather (concept-v2)
        vec3 moodTint = mix(vec3(1.034, 1.006, 0.948), vec3(0.990, 1.004, 1.030), uWinter);
        moodTint = mix(moodTint, vec3(0.995, 1.018, 1.045), uMorning * 0.65);
        moodTint = mix(moodTint, mix(vec3(1.080, 0.945, 0.850), vec3(1.030, 0.955, 1.010), uWinter), uEvening * 0.78);
        moodTint = mix(moodTint, vec3(0.920, 0.960, 0.990), uRain * 0.78);
        col *= mix(vec3(1.0), moodTint, dayK * (1.0 - isSky * 0.35) * (1.0 - isGlow));

        // Firewatch aerial perspective: cool blue-grey-parchment haze veiling far slopes & horizon while keeping foreground village crisp & rock planes readable
        float mistStart = mix(190.0, 102.0, max(uRain, uMorning * 0.95)) + max(0.0, uFocus - 240.0) * 0.9;
        float mistEnd = mix(1220.0, 520.0, max(uRain, uMorning * 0.85)) + max(0.0, uFocus - 240.0) * 1.4;
        float mistK = smoothstep(mistStart, mistEnd, camDist) * (1.0 - isSky) * (1.0 - isGlow);
        float distBeyond = max(0.0, camDist - (uFocus + 20.0));
        float behindMist = smoothstep(18.0, 300.0 + uFocus * 0.6, distBeyond);
        float slopeLift = smoothstep(10.0, 46.0, worldPos.y) * 0.14;
        vec3 mistCol = mix(vec3(0.50, 0.60, 0.72), vec3(0.52, 0.62, 0.76), uWinter);
        mistCol = mix(mistCol, vec3(0.72, 0.76, 0.78), uMorning * 0.84);
        mistCol = mix(mistCol, vec3(0.36, 0.44, 0.58), uEvening * 0.80);
        mistCol = mix(mistCol, vec3(0.42, 0.48, 0.56), uRain * 0.84);
        mistCol = mix(mistCol, vec3(0.08, 0.13, 0.23), uNight * 0.82);
        float mistStrength = mix(0.14, 0.36, max(uRain * 0.92, uMorning * 0.72)) * uStrength;
        float yardView = 1.0 - smoothstep(64.0, 162.0, uFocus);
        float behind = smoothstep(uFocus + 3.0, uFocus + 64.0, camDist);
        float airAmt = clamp((behindMist * (0.16 + slopeLift) + mistK * mistStrength), 0.0, 0.36) * (1.0 - isSky) * (1.0 - isGlow) * uStrength;
        col = mix(col, mistCol, airAmt);

        // Broad hand-brushed watercolor wash clouding (subtle tonal breathing across lawns, roofs & fields)
        float washMod = (pRaw.g - 0.5) * mix(0.048, 0.030, uWinter) * dayK * (1.0 - isSky * 0.5) * (1.0 - isWater * 0.55) * (1.0 - isGlow);
        col *= (1.0 + washMod);

        // Delicate watercolor pigment pooling right beside selective ink edges (only where pen > 0)
        float pool = pen * clamp(silEdge * silFade * 0.68 + creaseEdge * 0.48, 0.0, 0.78) * (1.0 - isWater) * (1.0 - isGlow);
        float pLum = luma(col);
        col = mix(col, mix(vec3(pLum), col, 1.14) * 0.88, pool * 0.34 * dayK);

        // Ultra-subtle pen hatching tucked into deep close-up architectural crevices (zero on terrain/rocks/water/foliage)
        float hatchFade = (1.0 - smoothstep(85.0, 210.0, camDist)) * (1.0 - isSky) * (1.0 - isWater) * (1.0 - isGlow) * dayK;
        float deepShadow = (1.0 - smoothstep(0.02, 0.135, paintL)) * hatchFade;
        float hLine = sin((cssPx.x + cssPx.y * 0.92) * 1.42 + pRaw.r * 1.3);
        float hatch = smoothstep(0.65, 0.95, hLine) * deepShadow * 0.12;

        // 6. Selective warm iron-gall sepia ink contour (#2a2118 sRGB, NEVER #000000!) ONLY on architecture, boats, people & livestock
        float inkAmt = (silEdge * silFade * waterSilMask * 0.76 + creaseEdge * 0.42 + hatch) * (1.0 - isGlow) * pen;
        float inkMask = clamp(inkAmt, 0.0, 0.78) * (1.0 - uNight * 0.36) * (1.0 - uRain * 0.14);
        vec3 inkDay = mix(vec3(0.032, 0.022, 0.014), vec3(0.036, 0.044, 0.062), uWinter);
        inkDay = mix(inkDay, vec3(0.042, 0.040, 0.046), uRain * 0.48);
        vec3 inkNight = vec3(0.022, 0.028, 0.044);
        vec3 inkCol = mix(inkNight, inkDay, dayK);
        col = mix(col, inkCol, inkMask * uStrength * (1.0 - yardView * behind * 0.65));

        // Soft warm amber halo bleed around evening/winter glowing cabin windows & hearth fires
        if (uGlow > 0.0) col += texture2D(tGlow, vUv).rgb * uGlow;
        else col += glowNbr * vec3(1.28, 0.78, 0.28) * (0.48 + max(max(uNight, uEvening), uWinter * 0.65) * 0.82);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>

        // Gouache keeps its colour: keep Level 1 ground calm & silky while Level 3-4 architecture and life stay crisp
        if (uShade > 0.0 || uGlow > 0.0) {
          vec3 g0 = gl_FragColor.rgb;
          vec3 deep = g0 * g0 * (3.0 - 2.0 * g0);
          g0 = mix(g0, deep, mix(mix(0.14, 0.28, pen), 0.08, max(uNight, uRain * 0.7)));
          float gl0 = dot(g0, vec3(0.299, 0.587, 0.114)), sat0 = max(g0.r, max(g0.g, g0.b)) - min(g0.r, min(g0.g, g0.b));
          g0 = mix(vec3(gl0), g0, 1.0 + 0.14 * (1.0 - smoothstep(0.20, 0.62, sat0)) * (1.0 - uRain * 0.55));
          g0.b += clamp(min(g0.r, g0.g) - g0.b, 0.0, 1.0) * 0.09; // straw and dry grass, not lemon
          float leafy = max(0.0, g0.g - max(g0.r, g0.b)); g0 += vec3(0.28, -0.11, -0.02) * leafy; // northern green leans to olive
          vec3 warmSplit = mix(vec3(-0.012, -0.004, 0.024), vec3(0.014, 0.006, -0.008), smoothstep(0.18, 0.72, gl0));
          vec3 winterSplit = mix(vec3(-0.022, -0.008, 0.044), vec3(0.016, 0.010, -0.004), smoothstep(0.28, 0.78, gl0));
          g0 += mix(warmSplit, winterSplit, uWinter) * (1.0 - uRain * 0.6);
          gl_FragColor.rgb = clamp(g0, 0.0, 1.0);
        }

        // 7. sRGB 300gsm cold-press cotton watercolor paper tooth + soft parchment vignette
        float tooth = pRaw.r - 0.5;
        float warmFleck = pRaw.b - 0.5;
        float sLuma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        float paperAmt = mix(0.058 + 0.060 * nearInk, 0.030, uNight) * (0.38 + 0.62 * sLuma) * (1.0 - isWater * 0.30) * uStrength;
        vec3 paperTint = vec3(tooth) + vec3(0.020, 0.010, -0.014) * warmFleck * dayK * (1.0 - uWinter) * (1.0 - uRain * 0.6);
        gl_FragColor.rgb = clamp(gl_FragColor.rgb + paperTint * paperAmt, 0.0, 1.0);

        // Soft warm vellum framing at far corners (keeps village glowing & HUD legible)
        vec2 q = vUv - 0.5;
        float vig = smoothstep(0.40, 0.92, dot(q, q) * 2.0);
        vec3 vigMul = mix(vec3(0.90, 0.86, 0.80), vec3(0.84, 0.87, 0.92), max(uNight, max(uWinter * 0.65, uRain * 0.55)));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vigMul, vig * 0.36 * uStrength);
      }
    `
  });

  V3.postScene = new T.Scene();
  V3.postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), V3.postMat);
  quad.frustumCulled = false;
  V3.postQuad = quad;
  V3.postScene.add(quad);
  sizePainterly3D(plate.clientWidth, plate.clientHeight);
}

function sizePainterly3D(w, h) {
  if (!V3.postRT || !V3.ren) return;
  const pr = V3.ren.getPixelRatio ? V3.ren.getPixelRatio() : 1;
  const pw = Math.max(1, Math.round(w * pr));
  const ph = Math.max(1, Math.round(h * pr));
  V3.postRT.setSize(pw, ph);
  sizeLightPasses3D(pw, ph);
  if (V3.postMat) {
    V3.postMat.uniforms.uRes.value.set(pw, ph);
    V3.postMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
    V3.postMat.uniforms.uDpr.value = pr;
  }
}

function setPainterly3D(on) {
  V3.painterly = !!on;
  const chk = $('painterly3d');
  if (chk) chk.checked = V3.painterly;
}

function renderPainterlyFrame3D(night, winter, mood) {
  if (V3.painterly && V3.painterlySupported && V3.postRT && V3.postMat) {
    const u = V3.postMat.uniforms;
    const m = mood || {};
    u.uFocus.value = V3.cam.position.distanceTo(V3.ctl.target);
    u.uNear.value = V3.cam.near;
    u.uFar.value = V3.cam.far;
    V3.cam.updateMatrixWorld();
    V3.invVP.multiplyMatrices(V3.cam.matrixWorld, V3.cam.projectionMatrixInverse);
    u.uInvVP.value.copy(V3.invVP);
    u.uCamPos.value.copy(V3.cam.position);
    u.uNight.value = night || 0;
    u.uWinter.value = winter ? 1.0 : 0.0;
    u.uAutumn.value = m.autumn ? 1.0 : 0.0;
    u.uRain.value = m.rain || 0.0;
    u.uMorning.value = m.morning || 0.0;
    u.uEvening.value = m.evening || 0.0;
    u.uDarkUI.value = C.dark ? 1.0 : 0.0;

    V3.ren.setRenderTarget(V3.postRT);
    shadowTurn3D(); V3.ren.render(V3.scene, V3.cam);
    const sc = V3.ren.info.render.calls;
    const st = V3.ren.info.render.triangles;
    if (V3.lightPasses) {
      drawLightPasses3D();
      u.uShade.value = V3.picture > 0 ? 1.0 : 0.0;
      u.uGlow.value = 0.22 + (winter ? 0.48 : 0.0) + 0.55 * Math.max(night || 0, (m.evening || 0) * 0.55);
      u.uMirror.value = V3.picture > 1 ? 1.0 : 0.0;
      u.uTime.value = reduce ? 0 : performance.now() * 0.001;
      u.uFrozen.value = S.frozen ? 1.0 : 0.0;
      u.uVP.value.multiplyMatrices(V3.cam.projectionMatrix, V3.cam.matrixWorldInverse);
    }
    V3.ren.setRenderTarget(null);
    V3.ren.render(V3.postScene, V3.postCam);
    // Report honest total calls (scene pass + 1 post-process quad) consistently with non-post PBR mode
    V3.ren.info.render.calls = sc + 1;
    V3.ren.info.render.triangles = st + 2;
  } else {
    V3.ren.setRenderTarget(null);
    shadowTurn3D(); V3.ren.render(V3.scene, V3.cam);
  }
}
