// КМ9.4 «Власть по укладу»: node tools/assent-check.mjs [островов] [лет]
// Islands 5000 + 7919·i without a hero. Counts the gatherings: how often a veche approves or refuses a raid, a big
// building, buying peace and an alliance, and how often a strong chief went against the majority. Every refusal must
// stand in the chronicle with its reasons («против N из M: …»). Some raids and some buildings must be refused.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 3, YEARS = nums[1] || 30;
const T = {}, ex = {}, chronicle = { n: 0, why: 0 };
let vecheYears = 0, villageYears = 0;
function refusal(e) {
  if (e.type !== 'gov' || !/^Вече «.*» (не пускает|не хочет платить|отвергает союз|не даёт ставить)/.test(e.text)) return;
  chronicle.n++; if (/против \d+ из \d+/i.test(e.why || '')) chronicle.why++;
  const k = /не пускает/.test(e.text) ? 'raid' : /платить/.test(e.text) ? 'pay' : /союз/.test(e.text) ? 'ally' : 'build';
  (ex[k] ||= []).length < 2 && ex[k].push(`${e.text}. ${e.why}`);
}
for (let i = 0; i < ISL; i++) {
  const S = SIM.newWorld(5000 + 7919 * i, {});
  let last = 0;
  for (let t = 0; t < 360 * YEARS; t++) {
    SIM.step(S);
    // the chronicle keeps only its last events: the refusals are read the day they are written
    for (const e of S.events) { if (e.id <= last) break; refusal(e); }
    last = S.events.length ? S.events[0].id : last;
    if (t % 360 === 0) for (const g of S.groups) if (g.home && !g.dead) { villageYears++; if (g.gov === 'assembly') vecheYears++; }
  }
  for (const [k, v] of Object.entries(S.stats.assent || {})) { const a = T[k] || (T[k] = { n: 0, no: 0, against: 0 }); a.n += v.n; a.no += v.no; a.against += v.against; }
}
console.log(`assent: ${ISL} островов × ${YEARS} лет; деревне-лет с вече ${vecheYears} из ${villageYears} (${Math.round(100 * vecheYears / Math.max(1, villageYears))}%)`);
for (const k of Object.keys(T).sort()) { const v = T[k]; console.log(`  ${k}: сходов ${v.n}${/veche/.test(k) ? `, отказ ${v.no} (${Math.round(100 * v.no / Math.max(1, v.n))}%)` : `, против воли большинства ${v.against} (${Math.round(100 * v.against / Math.max(1, v.n))}%)`}`); }
for (const k in ex) for (const l of ex[k]) console.log(`  · ${l}`);
console.log(`  в летописи отказов вече ${chronicle.n}, с причинами ${chronicle.why}`);
assert.equal(chronicle.why, chronicle.n, 'assent: a refusal without its reasons in the chronicle');
if (YEARS >= 30 && ISL >= 6) {
  assert.ok((T.raid_veche?.no || 0) > 0, 'assent: no veche ever refused a raid');
  assert.ok((T.build_veche?.no || 0) > 0, 'assent: no veche ever refused a building');
}
console.log('assent: ok');
