// Build: concatenates engine and UI parts and inlines them into one self-contained page.
// Usage: node tools/build.mjs   ->  dist/index.html (the page), dist/sim.cjs (engine for Node tools)
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const parts = dir => readdirSync(join(root, dir)).filter(f => f.endsWith('.js')).sort().map(f => readFileSync(join(root, dir, f), 'utf8').replace(/\n$/, '')).join('\n');
const assetTypes = new Map([
  ['.glb', 'model/gltf-binary'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.webp', 'image/webp'],
]);

const MAX_MODEL_BYTES = 5_000_000;

function embeddedAssets() {
  const registry = readFileSync(join(root, 'THIRD_PARTY.md'), 'utf8');
  const registered = new Set([...registry.matchAll(/^\|\s*`(src\/assets\/[^`\r\n]+)`\s*\|[^|\r\n]+\|\s*CC0-1\.0\s*\|/gm)]
    .map(match => match[1]));
  const directory = join(root, 'src/assets');
  const entries = [];
  let modelBytes = 0;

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
        if (extension === '.glb') {
          modelBytes += bytes.length;
          if (modelBytes > MAX_MODEL_BYTES) throw new Error(`Модели GLB занимают больше 5 МБ при добавлении ${path}`);
        }
        entries.push([name, `data:${type};base64,${bytes.toString('base64')}`]);
      }
    }
  }

  readAssets();
  entries.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  // Even a filename containing a script closing tag must remain JSON text.
  return JSON.stringify(Object.fromEntries(entries)).replaceAll('<', '\\u003c');
}

const engine = 'const SIM = (() => {\n' + parts('src/engine') + '\n})();\nif (typeof module !== \'undefined\') module.exports = SIM;\n';
const ui = '{\n' + parts('src/ui') + '\n}\n';
const atlas = readFileSync(join(root, 'src/ui/atlas-data.json'), 'utf8').trim();
let html = readFileSync(join(root, 'src/index.template.html'), 'utf8');
if (!html.includes('/*SIM*/') || !html.includes('/*UI*/')) throw new Error('template placeholders missing');
const assetReader = `const readEmbeddedAsset = (() => {
  let assets;
  return name => {
    assets ??= JSON.parse(document.getElementById('sim-assets').textContent);
    if (!Object.hasOwn(assets, name)) return null;
    const url = assets[name];
    return Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), character => character.charCodeAt(0)).buffer;
  };
})();`;
const simScript = '<script id="sim-source">';
if (!html.includes(simScript)) throw new Error('engine script missing');
html = html.replace(simScript, () => `<script type="application/json" id="sim-assets">${embeddedAssets()}</script>\n<script>${assetReader}</script>\n${simScript}`);
html = html.replace('/*SIM*/', () => engine).replace('/*UI*/', () => ui).replace('/*ATLAS*/[]', () => atlas);
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/index.html'), html);
writeFileSync(join(root, 'dist/sim.cjs'), engine);
console.log(`built dist/index.html (${(html.length / 1024).toFixed(0)} KB) and dist/sim.cjs`);
