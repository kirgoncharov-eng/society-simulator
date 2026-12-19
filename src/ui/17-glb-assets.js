/* ---------- Stage B2 / Г2: CC0-1.0 GLB Asset Loader (reads dist/assets/ first, falls back to embedded GLBs) ---------- */
const GLB3D = { ready: false, loaded: [], external: [], embedded: [], missing: [], source: 'none', assetsBase: './assets/' };

function isValidAssetBuffer3D(file, buf) {
  if (!buf || buf.byteLength < 12) return false;
  if (file.endsWith('.glb')) return new DataView(buf).getUint32(0, true) === 0x46546c67;
  return true;
}

async function readAssetBuffer3D(file) {
  // Prefer external dist/assets/ over http(s) so large high-detail packs (up to 40 MB) stay outside index.html.
  // Skip fetch() on file:// to avoid noisy browser CORS errors; fall back seamlessly to embedded models.
  const canFetch = typeof fetch === 'function' && typeof location !== 'undefined' && location.protocol !== 'file:';
  if (canFetch) {
    try {
      const res = await fetch(GLB3D.assetsBase + file, { cache: 'default' });
      if (res.ok) {
        const buf = await res.arrayBuffer();
        if (isValidAssetBuffer3D(file, buf)) return { buf, source: 'external' };
      }
    } catch (_) {}
  }
  if (typeof readEmbeddedAsset === 'function') {
    const buf = readEmbeddedAsset(file);
    if (isValidAssetBuffer3D(file, buf)) return { buf, source: 'embedded' };
  }
  return null;
}

async function loadEmbeddedModels3D(T) {
  if (GLB3D.ready || !T || !T.GLTFLoader) return GLB3D;
  const loader = new T.GLTFLoader();
  const manifest = [
    ['house', 'house.glb'],
    ['hut', 'hut.glb'],
    ['smithy', 'smithy.glb'],
    ['well', 'well.glb'],
    ['pier', 'pier.glb'],
    ['boat', 'boat.glb'],
    ['pine', 'pine.glb'],
    ['broadleaf', 'broadleaf.glb'],
    ['bush', 'bush.glb'],
    ['villager', 'villager.glb'],
    ['livestock', 'livestock.glb'],
    ['shoreRock', 'shore-rock.glb'],
    ['wheat', 'wheat.glb'],
    ['granary', 'granary.glb'],
    ['mill', 'mill.glb'],
    ['tavern', 'tavern.glb'],
    ['temple', 'temple.glb'],
    ['castle', 'castle.glb'],
    ['tower', 'tower.glb'],
    ['furnace', 'furnace.glb'],
    ['flora', 'flora.glb'],
    ['reeds', 'reeds.glb'],
    ['deer', 'deer.glb'],
    ['cow', 'cow.glb'],
    ['sheep', 'sheep.glb'],
    ['bird', 'bird.glb'],
    ['bridge', 'bridge.glb'],
    ['cart', 'cart.glb'],
    ['props', 'props.glb'],
    ['shelter', 'shelter.glb']
  ];

  const parseOne = async (key, file) => {
    const got = await readAssetBuffer3D(file);
    if (!got) { GLB3D.missing.push(file); return; }
    await new Promise(resolve => {
      loader.parse(got.buf, '', gltf => {
        const parts = {};
        gltf.scene.traverse(obj => {
          if (obj.isMesh && obj.geometry) {
            const name = obj.name || 'mesh';
            parts[name] = obj.geometry;
          }
        });
        GLB3D[key] = parts;
        GLB3D.loaded.push(file);
        if (got.source === 'external') GLB3D.external.push(file);
        else GLB3D.embedded.push(file);
        resolve();
      }, () => { GLB3D.missing.push(file); resolve(); });
    });
  };

  await Promise.all(manifest.map(([k, f]) => parseOne(k, f)));
  GLB3D.source = GLB3D.external.length && !GLB3D.embedded.length
    ? 'dist/assets'
    : GLB3D.external.length ? 'mixed' : GLB3D.embedded.length ? 'embedded' : 'procedural';
  GLB3D.ready = true;
  return GLB3D;
}
