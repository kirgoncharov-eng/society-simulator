// Build: concatenates engine and UI parts into dist/index.html, copies pictures to dist/assets/, and writes dist/sim.cjs.
// Usage: node tools/build.mjs   ->  dist/index.html, dist/assets/, dist/sim.cjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const parts = dir => readdirSync(join(root, dir)).filter(f => f.endsWith('.js')).sort().map(f => readFileSync(join(root, dir, f), 'utf8').replace(/\n$/, '')).join('\n');
const assetTypes = new Map([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.webp', 'image/webp'],
]);

// Г2 budget (MacBook Pro M1 Pro / iPad M1): dist/assets/ up to 40 MB. The page plays without this folder:
// everything in the 3D village is drawn by src/ui, there are no model files.
const MAX_ASSETS_BYTES = 40_000_000;

function prepareAssets() {
  const registry = readFileSync(join(root, 'THIRD_PARTY.md'), 'utf8');
  const registered = new Set([...registry.matchAll(/^\|\s*`(src\/assets\/[^`\r\n]+)`\s*\|[^|\r\n]+\|\s*CC0-1\.0\s*\|/gm)]
    .map(match => match[1]));
  const directory = join(root, 'src/assets');
  const filesOut = [];
  let totalBytes = 0;

  function readAssets(relative = '') {
    let files;
    try {
      files = readdirSync(join(directory, relative), { withFileTypes: true });
    } catch (error) {
      if (!relative && error.code === 'ENOENT') return;
      throw error;
    }
    for (const file of files) {
      const name = relative ? relative + '/' + file.name : file.name;
      if (file.isDirectory()) {
        readAssets(name);
      } else if (file.isFile()) {
        const extension = extname(file.name).toLowerCase(), path = 'src/assets/' + name;
        const type = assetTypes.get(extension);
        if (!type) throw new Error(`Неподдерживаемый формат ассета: ${path}`);
        if (!registered.has(path)) throw new Error(`Добавьте ${path} с источником и лицензией CC0-1.0 в THIRD_PARTY.md`);
        const bytes = readFileSync(join(directory, name));
        totalBytes += bytes.length;
        if (totalBytes > MAX_ASSETS_BYTES) throw new Error(`Ассеты занимают больше 40 МБ при добавлении ${path}`);
        filesOut.push([name, bytes]);
      }
    }
  }

  readAssets();
  filesOut.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return { filesOut, totalBytes };
}

// one scope for all engine parts: a second top-level function of the same name silently replaces the first
// (КМ11.1 once shadowed the village meeting's meetView this way), so the build refuses it
{
  const seen = new Map(), dup = [];
  for (const m of parts('src/engine').matchAll(/^(?:(?:async )?function|const|let) ([A-Za-z0-9_$]+)/gm)) { if (seen.has(m[1])) dup.push(m[1]); seen.set(m[1], 1); }
  if (dup.length) throw new Error(`engine: declared twice at the top level: ${dup.join(', ')}`);
}
const engine = 'const SIM = (() => {\n' + parts('src/engine') + '\n})();\nif (typeof module !== \'undefined\') module.exports = SIM;\n';
const ui = '{\n' + parts('src/ui') + '\n}\n';
const atlas = readFileSync(join(root, 'src/ui/atlas-data.json'), 'utf8').trim();
let html = readFileSync(join(root, 'src/index.template.html'), 'utf8');
if (!html.includes('/*SIM*/') || !html.includes('/*UI*/')) throw new Error('template placeholders missing');

// Use the same ES modules the UI imports, bundled once into a local JS Blob.
// No change to the renderer or its dynamic import calls; browsers compile 3D
// only on first use. Unlike file:// imports, this works in a one-file release.
const oldImportMap = /<script type="importmap">\s*([\s\S]*?)\s*<\/script>/;
const oldThree = html.match(oldImportMap);
if (!oldThree) throw new Error('three.js import map not found');
const imports = JSON.parse(oldThree[1]).imports;
if (JSON.stringify(Object.keys(imports).sort()) !== JSON.stringify(['three', 'three/addons/']) ||
    imports.three !== 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js')
  throw new Error('Update the vendored three.js and the offline import map together');
const threeArchive = readFileSync(join(root, 'src/vendor/three-r170.bundle.mjs.gz'));
const threeBundle = gunzipSync(threeArchive);
const threeLicense = readFileSync(join(root, 'src/vendor/THREE-LICENSE.txt'), 'utf8');
if (threeLicense.includes('-->')) throw new Error('Unexpected HTML delimiter in three.js license');
const threeImports = [
  'three',
  'three/addons/controls/OrbitControls.js',
  'three/addons/loaders/GLTFLoader.js',
  'three/addons/environments/RoomEnvironment.js',
];
// A tiny lazy facade keeps the one-file download small and maps every alias to
// one module instance. Decompression and module parsing start on the first
// dynamic import, not at HTML load. No library, worker, or network is needed.
const threeNames = Object.keys(await import('data:text/javascript;base64,' + threeBundle.toString('base64')));
if (threeNames.some(name => !/^[A-Za-z_$][A-Za-z_0-9$]*$/.test(name) || name === 'default'))
  throw new Error('Update the offline three.js facade for the new exports');
const threePayload = threeArchive.toString('base64');
const threeFacade = `const packed = document.getElementById('three-source').textContent.trim();
const bytes = Uint8Array.from(atob(packed), char => char.charCodeAt(0));
const uncompressed = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).blob();
const codeURL = URL.createObjectURL(new Blob([uncompressed], { type: 'text/javascript' }));
const lib = await import(codeURL).finally(() => URL.revokeObjectURL(codeURL));
export const ${threeNames.map(name => name + '=lib[' + JSON.stringify(name) + ']').join(',')};`;
html = html.replace(oldImportMap, () => `<!--
${threeLicense} -->
<script type="text/plain" id="three-source">${threePayload}</script>
<script>
(() => {
  const module = URL.createObjectURL(new Blob([${JSON.stringify(threeFacade)}], { type: 'text/javascript' }));
  const map = document.createElement('script');
  map.type = 'importmap';
  map.textContent = JSON.stringify({ imports: Object.fromEntries(${JSON.stringify(threeImports)}.map(key => [key, module])) });
  document.currentScript.after(map);
})();
</script>`);

const assetPack = prepareAssets();
html = html.replace('/*SIM*/', () => engine).replace('/*UI*/', () => ui).replace('/*ATLAS*/[]', () => atlas);
mkdirSync(join(root, 'dist'), { recursive: true });
const distAssets = join(root, 'dist/assets');
rmSync(distAssets, { recursive: true, force: true });
mkdirSync(distAssets, { recursive: true });
for (const [name, bytes] of assetPack.filesOut) {
  const dest = join(distAssets, name);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, bytes);
}
writeFileSync(join(root, 'dist/index.html'), html);
writeFileSync(join(root, 'dist/sim.cjs'), engine);
console.log(`built dist/index.html (${(html.length / 1024).toFixed(0)} KB), dist/assets/ (${assetPack.filesOut.length} files, ${(assetPack.totalBytes / 1e6).toFixed(2)} MB / 40 MB), and dist/sim.cjs`);
