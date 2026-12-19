// Мир без героя побайтно как в старой сборке: node tools/world-same-check.mjs [--old=путь-к-sim.cjs] [--seeds=N] [--years=Y]
// The quick gate of every PR (AGENTS.md: a hero-only change must leave the world without a hero byte for byte the same).
// N islands live Y years with no hero in this build and in the old one; the saved worlds must be equal at every year.
// Without --old the old build is origin/main's dist/sim.cjs. If the model version differs, the PR changes world rules on
// purpose: the check says so and passes, and the audit of rule 5 (AGENTS.md) is what judges such a PR.
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const arg = k => { const x = process.argv.find(v => v.startsWith(`--${k}=`)); return x && x.slice(k.length + 3); };
let oldPath = arg('old');
if (!oldPath) {
  oldPath = join(mkdtempSync(join(tmpdir(), 'world-same-')), 'sim-old.cjs');
  writeFileSync(oldPath, execSync('git show origin/main:dist/sim.cjs', { maxBuffer: 1 << 28 }));
}
const OLD = require(resolve(oldPath));
const SEEDS = [5000, 9001, 12919, 20838, 28757, 3141, 4242, 1234].slice(0, +(arg('seeds') || 3));
const YEARS = +(arg('years') || 10);
const v = M => (M.MODEL && M.MODEL.v) || '?';
if (v(OLD) !== v(SIM)) {
  console.log(`world-same: model ${v(OLD)} → ${v(SIM)}, world rules changed on purpose; byte check skipped (judge by the audit)`);
  process.exit(0);
}
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');
let bad = 0;
for (const seed of SEEDS) {
  const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
  let y = 0;
  for (; y < YEARS; y++) {
    for (let d = 0; d < 360; d++) { SIM.step(A); OLD.step(B); }
    if (hash(SIM, A) !== hash(OLD, B)) break;
  }
  if (y < YEARS) { bad++; console.log(`world-same: seed ${seed}: the world without a hero differs from the old build in year ${y + 1}`); }
}
if (bad) { console.log(`world-same FAILED: ${bad} of ${SEEDS.length} worlds differ (model ${v(SIM)}); a world-rule change must raise MODEL.v`); process.exit(1); }
console.log(`world-same ok: ${SEEDS.length} worlds × ${YEARS} years, model ${v(SIM)}, the world without a hero is the same`);
