// Everything drawn has its paint: node tools/paint-check.mjs   (needs no browser)
// A material or a pool of the kit that nobody made turns a thing pure white or hides it, and no error is thrown.
// So: every `mats.X` and every pool named in src/ui is made somewhere, and every picture named by the painter is on the sheet.
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../src/ui/', import.meta.url), files = readdirSync(dir).filter(f => f.endsWith('.js')).map(f => [f, readFileSync(new URL(f, dir), 'utf8')]);
const kit = files.find(([f]) => f === '18-model-registry.js')[1], yards = files.find(([f]) => f === '18-village-yards.js')[1], sheet = files.find(([f]) => f === '18-yard-forms.js')[1], bad = [];
const cut = kit.slice(kit.indexOf('const mats = {')), mats = new Set([...cut.slice(0, cut.indexOf('\n  };')).matchAll(/^    (\w+):/gm)].map(m => m[1]));
const pools = new Set([...kit.matchAll(/^    (\w+): (?:\w+\()?mkPool/gm), ...kit.matchAll(/pools\.(\w+) ?= /g), ...yards.matchAll(/pools\.(\w+) ?= ?mkPool/g), ...yards.matchAll(/^  model\('(\w+)'/gm)].map(m => m[1]));
const tiles = new Set([...sheet.matchAll(/\bon\('(\w+)'(?: \+ k)?, /g)].flatMap(m => [m[1], m[1] + '0', m[1] + '1', m[1] + '2', m[1] + '3']));
if (mats.size < 5 || pools.size < 20 || tiles.size < 40) bad.push(`читаю не то: красок ${mats.size}, наборов ${pools.size}, картинок ${tiles.size}`);
for (const [f, text] of files) {
  const at = i => `${f}:${text.slice(0, i).split('\n').length}`;
  for (const m of text.matchAll(/\bmats\??\.(\w+)/g)) if (!mats.has(m[1]) && !new RegExp(`mats\\.${m[1]} = `).test(kit)) bad.push(`${at(m.index)} нет краски ${m[1]}`);
  for (const m of text.matchAll(/\bB\.put\('(\w+)'/g)) if (!pools.has(m[1])) bad.push(`${at(m.index)} нет набора ${m[1]}`);
  if (f === '18-village-yards.js') for (const m of text.matchAll(/\b(?:put|flank)\('(\w+)'|kind = [^;]*?'(\w+)' : '(\w+)'/g)) for (const n of m.slice(1)) if (n && !pools.has(n)) bad.push(`${at(m.index)} нет вещи ${n}`);
  if (/^18-(yard|village|beast|land)-forms|^18-village-yards|^18-hero-yard/.test(f)) for (const m of text.matchAll(/\b(?:p|line)\.(?:quad|loft|rod|box|ball|leaf)\(.*?\);/g)) for (const q of m[0].matchAll(/, '([a-z]+\d?)', (?=0x|p\.vary|\[|w\b|c\b|tone|coat|wool|white|i % )/g)) if (!tiles.has(q[1])) bad.push(`${at(m.index)} нет картинки ${q[1]}`);
}
for (const b of bad) console.log('✗', b);
console.log(bad.length ? `paint-check: ${bad.length} ошибок` : `paint-check: ok (красок ${mats.size}, наборов ${pools.size}, картинок ${tiles.size})`);
process.exit(bad.length ? 1 : 0);
