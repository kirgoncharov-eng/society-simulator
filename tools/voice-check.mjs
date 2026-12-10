// Голос жителя (SIM.voiceOf): every person can say something, the words are clean, and asking changes nothing.
// Usage: node tools/voice-check.mjs [years=25]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const years = +(process.argv[2] || 25);
const topics = {};
for (const seed of [5000, 31337]) {
  const S = SIM.newWorld(seed);
  while (S.tick < years * 360) {
    SIM.step(S);
    if (S.tick % 1800 !== 0) continue;
    const before = SIM.serialize(S);
    for (const a of S.agents) {
      const first = SIM.voiceOf(S, a.id, 0);
      assert.ok(first && first.text, `${a.name} has nothing to say`);
      for (let i = 0; i < first.n; i++) {
        const v = SIM.voiceOf(S, a.id, i);
        assert.ok(!/undefined|NaN|null|\[object|%/.test(v.text + (v.saying || '')), `bad words: ${v.text}`);
        assert.ok(v.why, `no reason for: ${v.text}`);
        topics[v.topic] = (topics[v.topic] || 0) + (i === 0 ? 1 : 0);
      }
    }
    assert.equal(SIM.serialize(S), before, 'asking a person changed the world');
  }
}
console.log('voice: every person speaks, clean words, world unchanged; first topics', JSON.stringify(topics));
