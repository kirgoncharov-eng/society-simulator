/* ---------- Stage B2: Embedded CC0-1.0 GLB Asset Loader (reads ฟ2 readEmbeddedAsset -> THREE.GLTFLoader.parse) ---------- */
const GLB3D = { ready: false, loaded: [] };

async function loadEmbeddedModels3D(T) {
  if (GLB3D.ready || !T || !T.GLTFLoader || typeof readEmbeddedAsset !== 'function') return GLB3D;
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

  const parseOne = (key, file) => new Promise(resolve => {
    const buf = readEmbeddedAsset(file);
    if (!buf) { resolve(); return; }
    loader.parse(buf, '', gltf => {
      const parts = {};
      gltf.scene.traverse(obj => {
        if (obj.isMesh && obj.geometry) {
          const name = obj.name || 'mesh';
          parts[name] = obj.geometry;
        }
      });
      GLB3D[key] = parts;
      GLB3D.loaded.push(file);
      resolve();
    }, () => resolve());
  });

  await Promise.all(manifest.map(([k, f]) => parseOne(k, f)));
  GLB3D.ready = true;
  return GLB3D;
}
