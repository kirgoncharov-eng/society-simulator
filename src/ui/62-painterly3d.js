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
      const tooth = vnoise(u, v, 28) * 0.52 + vnoise(u, v, 72) * 0.34 + vnoise(u * 0.35, v, 48) * 0.14;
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
  V3.setPainterly = setPainterly3D;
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
    depthTexture: depthTex
  });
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
      uNear: { value: 2.0 },
      uFar: { value: 6200.0 },
      uWaterY: { value: WATER_Y },
      uInvVP: { value: new T.Matrix4() },
      uCamPos: { value: new T.Vector3() },
      uNight: { value: 0.0 },
      uWinter: { value: 0.0 },
      uDarkUI: { value: 0.0 },
      uStrength: { value: 1.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse, tDepth, tPaper;
      uniform vec2 uRes, uTexel;
      uniform float uDpr, uNear, uFar, uWaterY, uNight, uWinter, uDarkUI, uStrength;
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
        // Consistent ~1.05 CSS-px ink step regardless of Retina DPR (crisp on 1080p and Retina alike)
        vec2 ts = uTexel * max(1.0, uDpr * 1.05);
        vec3 cC = texture2D(tDiffuse, vUv).rgb;
        vec3 cL = texture2D(tDiffuse, vUv + vec2(-t.x, 0.0)).rgb;
        vec3 cR = texture2D(tDiffuse, vUv + vec2( t.x, 0.0)).rgb;
        vec3 cU = texture2D(tDiffuse, vUv + vec2( 0.0, t.y)).rgb;
        vec3 cD = texture2D(tDiffuse, vUv + vec2( 0.0,-t.y)).rgb;

        // 1. Lightweight 5-tap edge-aware AA (keeps non-MSAA RT crisp without blurring textures)
        float lC = luma(cC), lL = luma(cL), lR = luma(cR), lU = luma(cU), lD = luma(cD);
        float lRange = max(lC, max(max(lL, lR), max(lU, lD))) - min(lC, min(min(lL, lR), min(lU, lD)));
        vec3 col = cC;
        if (lRange > 0.05) {
          vec3 edgeAvg = abs(lL - lR) > abs(lU - lD) ? (cU + cD) * 0.5 : (cL + cR) * 0.5;
          col = mix(cC, edgeAvg, smoothstep(0.05, 0.36, lRange) * 0.34);
        }

        // 2. Depth & world position reconstruction (exact sky & water separation)
        float dC = texture2D(tDepth, vUv).r;
        float isSky = step(0.9994, dC);
        float zC = linDepth(dC);
        float lzC = log(max(1.0, zC));

        vec4 ndc = vec4(vUv * 2.0 - 1.0, dC * 2.0 - 1.0, 1.0);
        vec4 wp = uInvVP * ndc;
        vec3 worldPos = wp.xyz / max(0.0001, wp.w);
        float camDist = isSky > 0.5 ? 9999.0 : length(worldPos - uCamPos);
        // Water has depthWrite=false -> underwater seabed pixels sit below uWaterY, while boats/piers/shores sit above!
        float isWater = (1.0 - isSky) * (1.0 - smoothstep(uWaterY - 0.12, uWaterY + 0.18, worldPos.y));

        // 3. Scale-invariant 2nd-order log-depth silhouette ink (0 false lines on smooth hills!)
        float lzL = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2(-ts.x, 0.0)).r)));
        float lzR = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2( ts.x, 0.0)).r)));
        float lzU = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2( 0.0, ts.y)).r)));
        float lzD = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2( 0.0,-ts.y)).r)));
        float lzUL = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2(-ts.x, ts.y)).r)));
        float lzUR = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2( ts.x, ts.y)).r)));
        float lzDL = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2(-ts.x,-ts.y)).r)));
        float lzDR = log(max(1.0, linDepth(texture2D(tDepth, vUv + vec2( ts.x,-ts.y)).r)));

        // Foreground-biased curvature Laplacian: clean drafting-pen rim around every building, tree, person & boat
        float lapH = max(0.0, (lzL + lzR) * 0.5 - lzC);
        float lapV = max(0.0, (lzU + lzD) * 0.5 - lzC);
        float lapD1 = max(0.0, (lzUL + lzDR) * 0.5 - lzC);
        float lapD2 = max(0.0, (lzUR + lzDL) * 0.5 - lzC);
        float lapMax = max(max(lapH, lapV), max(lapD1, lapD2) * 0.88);
        // Subtle paper-wobble modulation so ink strokes breathe slightly like real nib on cotton paper
        vec2 cssPx = vUv * (uRes / max(1.0, uDpr));
        vec3 pRaw = texture2D(tPaper, cssPx / 240.0).rgb;
        float nibBreak = 0.86 + pRaw.r * 0.28;
        float silEdge = smoothstep(0.009, 0.038, lapMax) * nibBreak;

        // 4. Architectural & foliage interior crease ink (roof ridges, eaves, timber corners, tree facets)
        vec3 nC = col / (vec3(1.0) + col);
        vec3 nL = texture2D(tDiffuse, vUv + vec2(-ts.x * 0.85, 0.0)).rgb; nL /= (vec3(1.0) + nL);
        vec3 nR = texture2D(tDiffuse, vUv + vec2( ts.x * 0.85, 0.0)).rgb; nR /= (vec3(1.0) + nR);
        vec3 nU = texture2D(tDiffuse, vUv + vec2( 0.0, ts.y * 0.85)).rgb; nU /= (vec3(1.0) + nU);
        vec3 nD = texture2D(tDiffuse, vUv + vec2( 0.0,-ts.y * 0.85)).rgb; nD /= (vec3(1.0) + nD);
        float cGrad = length(nL - nR) + length(nU - nD);
        float creaseFade = (1.0 - smoothstep(160.0, 480.0, camDist)) * (1.0 - isSky) * (1.0 - isWater);
        float creaseEdge = smoothstep(0.055, 0.20, cGrad) * creaseFade * nibBreak;

        // Distance-faded silhouette mask: rich in village/street, refined in overview, zero on sky & hidden seabed seams
        float silFade = mix(0.32, 1.0, 1.0 - smoothstep(280.0, 1050.0, camDist)) * (1.0 - isSky);
        float waterSilMask = 1.0 - isWater;

        // 5. Sunlit gouache/watercolor light shaping (storybook warmth, never flat muddy CG!)
        float dayK = 1.0 - uNight;
        float L = max(0.0001, luma(col));
        // Gentle sunlit midtone lift so village feels painted on warm cream vellum
        float liftPow = mix(1.0, mix(0.89, 0.94, uWinter), dayK * (1.0 - isSky * 0.55));
        float gainK = mix(1.0, mix(1.14, 1.05, uWinter), dayK * (1.0 - isSky * 0.5));
        float Lsun = pow(L, liftPow) * gainK;
        col *= (Lsun / L);
        L = Lsun;

        // Soft-stepped gouache tonal grouping (~30% blend -> cohesive painted planes, zero ugly banding)
        float logL = log2(L + 0.055);
        float sLog = logL * 3.5;
        float qLogL = (floor(sLog) + smoothstep(0.14, 0.86, fract(sLog))) / 3.5;
        float qL = max(0.0001, exp2(qLogL) - 0.055);
        float paintL = mix(L, qL, 0.30 * (1.0 - isSky) * (1.0 - isWater * 0.65));
        col *= (paintL / max(0.0001, L));

        // Warm ochre-umber shadow lift (eliminates sterile dark grey undersides; cool crisp slate in winter/night)
        float shMask = smoothstep(0.28, 0.0, paintL) * (1.0 - isSky);
        vec3 warmShadow = mix(vec3(0.032, 0.022, 0.011), vec3(0.014, 0.020, 0.028), uWinter);
        vec3 nightShadow = vec3(0.006, 0.011, 0.020);
        col += mix(nightShadow, warmShadow, dayK) * shMask;

        // Storybook watercolor palette harmony: rich golden-ochre warmth & natural pigment vibrancy
        float lumAfter = luma(col);
        float satBoost = mix(1.16, 1.05, uWinter) * mix(1.0, 0.96, uNight);
        col = mix(vec3(lumAfter), col, mix(1.0, satBoost, 1.0 - isSky * 0.65));
        vec3 dayTint = mix(vec3(1.055, 1.020, 0.930), vec3(0.995, 1.005, 1.022), uWinter);
        col *= mix(vec3(1.0), dayTint, dayK * (1.0 - isSky * 0.35));

        // Broad watercolor wash clouding (subtle hand-brushed tonal variation; calmer on open sea)
        float washMod = (pRaw.g - 0.5) * mix(0.075, 0.040, uWinter) * dayK * (1.0 - isSky * 0.5) * (1.0 - isWater * 0.55);
        col *= (1.0 + washMod);

        // Watercolor pigment pooling right beside edges (pigment concentrates along brush & ink boundaries)
        float pool = clamp(silEdge * silFade * 0.75 + creaseEdge * 0.55, 0.0, 0.85) * (1.0 - isWater);
        float pLum = luma(col);
        col = mix(col, mix(vec3(pLum), col, 1.24) * 0.84, pool * 0.62 * dayK);

        // Ultra-subtle diagonal pen hatching tucked into deep close-up shadows (under eaves, pines, walls)
        float hatchFade = (1.0 - smoothstep(110.0, 265.0, camDist)) * (1.0 - isSky) * (1.0 - isWater) * dayK;
        float deepShadow = smoothstep(0.145, 0.025, paintL) * hatchFade;
        float hLine = sin((cssPx.x + cssPx.y * 0.92) * 1.38 + pRaw.r * 1.4);
        float hatch = smoothstep(0.62, 0.94, hLine) * deepShadow * 0.24;

        // 6. Apply delicate warm iron-gall sepia ink contour
        float inkMask = clamp(silEdge * silFade * waterSilMask * 0.80 + creaseEdge * 0.42 + hatch, 0.0, 0.84) * (1.0 - uNight * 0.48);
        vec3 inkDay = mix(vec3(0.048, 0.030, 0.018), vec3(0.042, 0.050, 0.068), uWinter);
        vec3 inkNight = vec3(0.012, 0.019, 0.034);
        vec3 inkCol = mix(inkNight, inkDay, dayK);
        col = mix(col, inkCol, inkMask * uStrength);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>

        // 7. sRGB 300gsm cold-press cotton watercolor paper tooth + soft framed chronicle vignette
        float tooth = pRaw.r - 0.5;
        float warmFleck = pRaw.b - 0.5;
        float sLuma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        float paperAmt = mix(0.074, 0.030, uNight) * (0.40 + 0.60 * sLuma) * (1.0 - isWater * 0.35) * uStrength;
        vec3 paperTint = vec3(tooth) + vec3(0.018, 0.008, -0.014) * warmFleck * dayK * (1.0 - uWinter);
        gl_FragColor.rgb = clamp(gl_FragColor.rgb + paperTint * paperAmt, 0.0, 1.0);

        // Soft warm vellum framing at far corners (keeps center glowing & HUD legible)
        vec2 q = vUv - 0.5;
        float vig = smoothstep(0.38, 0.90, dot(q, q) * 2.0);
        vec3 vigMul = mix(vec3(0.88, 0.84, 0.78), vec3(0.84, 0.87, 0.92), max(uNight, uWinter * 0.65));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vigMul, vig * 0.42 * uStrength);
      }
    `
  });

  V3.postScene = new T.Scene();
  V3.postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), V3.postMat);
  quad.frustumCulled = false;
  V3.postScene.add(quad);
  sizePainterly3D(plate.clientWidth, plate.clientHeight);
}

function sizePainterly3D(w, h) {
  if (!V3.postRT || !V3.ren) return;
  const pr = V3.ren.getPixelRatio ? V3.ren.getPixelRatio() : 1;
  const pw = Math.max(1, Math.round(w * pr));
  const ph = Math.max(1, Math.round(h * pr));
  V3.postRT.setSize(pw, ph);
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

function renderPainterlyFrame3D(night, winter) {
  if (V3.painterly && V3.painterlySupported && V3.postRT && V3.postMat) {
    const u = V3.postMat.uniforms;
    u.uNear.value = V3.cam.near;
    u.uFar.value = V3.cam.far;
    V3.cam.updateMatrixWorld();
    V3.invVP.multiplyMatrices(V3.cam.matrixWorld, V3.cam.projectionMatrixInverse);
    u.uInvVP.value.copy(V3.invVP);
    u.uCamPos.value.copy(V3.cam.position);
    u.uNight.value = night || 0;
    u.uWinter.value = winter ? 1.0 : 0.0;
    u.uDarkUI.value = C.dark ? 1.0 : 0.0;

    V3.ren.setRenderTarget(V3.postRT);
    V3.ren.render(V3.scene, V3.cam);
    const sc = V3.ren.info.render.calls;
    const st = V3.ren.info.render.triangles;
    V3.ren.setRenderTarget(null);
    V3.ren.render(V3.postScene, V3.postCam);
    // Report honest total calls (scene pass + 1 post-process quad) consistently with non-post PBR mode
    V3.ren.info.render.calls = sc + 1;
    V3.ren.info.render.triangles = st + 2;
  } else {
    V3.ren.setRenderTarget(null);
    V3.ren.render(V3.scene, V3.cam);
  }
}
