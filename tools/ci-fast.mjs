// Быстрые проверки каждого PR: node tools/ci-fast.mjs [--old=путь-к-sim.cjs]   (сначала npm run build)
// CI used to run the whole `npm test` (~45 checks, several of them minutes long) and `npm run chain` on every push,
// 40–45 minutes a PR. Now a PR runs this list in parallel on all cores: the world without a hero byte for byte
// (world-same-check), the short checks of npm test whole, and two long hero checks (spend, aim) on one island.
// kid-check and life-check need many islands to see enough illnesses and births, so they stay nightly. Nothing is dropped:
// the full `npm test` and `npm run chain` run every night and on the button (.github/workflows/test.yml, job «full»).
// A new check goes into package.json «test» (nightly) and, if it takes under half a minute, into FAST below too.
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
const old = process.argv.find(v => v.startsWith('--old='));
const FAST = [
  // the world without a hero, and the longest hero checks on one island, first: they set the wall time
  `node tools/world-same-check.mjs${old ? ' ' + old : ''}`,
  'node tools/spend-check.mjs --seeds=1',
  'node tools/aim-check.mjs 2 5',
  'node tools/smoke.mjs 1 15',
  // the short checks of npm test, as they are there
  'node tools/yard-layout-check.mjs', 'node tools/moments-check.mjs 2 6', 'node tools/neighbours-check.mjs 3 4', 'node tools/sea-check.mjs 4 2', 'node tools/sail-check.mjs 1 4', 'node tools/tongue-check.mjs 2', 'node tools/three-check.mjs 1',
  'node tools/paint-check.mjs', 'node tools/stroll-check.mjs 3',
  'node tools/day-life-check.mjs', 'node tools/village-rhythm-check.mjs', 'node tools/village-air-check.mjs', 'node tools/season-light-check.mjs', 'node tools/know-check.mjs', 'node tools/own-check.mjs',
  'node tools/hands-check.mjs 12', 'node tools/assent-check.mjs 2 20', 'node tools/deeds-check.mjs 2 5',
  'node tools/habit-check.mjs 2 3', 'node tools/union-check.mjs 6 4', 'node tools/voice-check.mjs 15',
  'node tools/craft-path-check.mjs 2 3', 'node tools/themes-check.mjs 2 5',
  'node tools/gathering-check.mjs 2', 'node tools/place-check.mjs 3 2', 'node tools/truth-check.mjs 4 2',
  'node tools/find-check.mjs 3 2', 'node tools/f7-check.mjs', 'node tools/favor-check.mjs 2',
  'node tools/orders-check.mjs 2 3', 'node tools/propose-check.mjs 4 4', 'node tools/pace-check.mjs 1 5 9', 'node tools/past-check.mjs 3', 'node tools/word-check.mjs', 'node tools/oath-check.mjs', 'node tools/scene-check.mjs', 'node tools/plain-check.mjs', 'node tools/feast-check.mjs', 'node tools/confidence-check.mjs', 'node tools/daylife-check.mjs', 'node tools/chance-check.mjs', 'node tools/business-check.mjs',
  'node tools/alone-check.mjs --seeds=3', 'node tools/lone-check.mjs 4 2', 'node tools/secret-check.mjs 1', 'node tools/title-check.mjs', 'node tools/nick-check.mjs 8 2', 'node tools/mut-check.mjs 7', 'node tools/hungry-check.mjs 2 0', 'node tools/hand-check.mjs 4 3', 'node tools/raise-check.mjs 3', 'node tools/town-check.mjs 3', 'node tools/call-check.mjs 10', 'node tools/rival-check.mjs 2 5', 'node tools/choice-check.mjs',
  'node tools/day-intents-check.mjs', 'node tools/fall-check.mjs', 'node tools/built-check.mjs 4',
  'node tools/council-check.mjs 2 3', 'node tools/stops-check.mjs', 'node tools/winter-check.mjs 24', 'node tools/winter-words-check.mjs', 'node tools/winter-loss-check.mjs', 'node tools/dusk-check.mjs', 'node tools/courting-check.mjs 6 27', 'node tools/nine-check.mjs 5 5', 'node tools/clock-check.mjs', 'node tools/river-fishing-check.mjs',
  'node tools/sea-fishing-check.mjs', 'node tools/campaign-clock-check.mjs', 'node tools/meet-check.mjs 2 3',
  'node tools/playtest-check.mjs', 'node tools/tale-check.mjs 1 4 2 --only=beast,lights', 'node tools/mark-check.mjs 1 4 1',
];
const N = Math.max(2, availableParallelism());
const t0 = Date.now(), fails = [];
let next = 0, done = 0;
await new Promise(end => {
  const run = () => {
    if (next >= FAST.length) { if (done === FAST.length) end(); return; }
    const cmd = FAST[next++], t = Date.now(); let out = '';
    const p = spawn('bash', ['-c', cmd]);
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
    p.on('close', code => {
      done++;
      console.log(`${code === 0 ? 'ok  ' : 'FAIL'} ${String(Math.round((Date.now() - t) / 1000)).padStart(4)}s  ${cmd}`);
      if (code !== 0) fails.push({ cmd, out });
      run();
    });
  };
  for (let k = 0; k < N; k++) run();
});
for (const f of fails) console.log(`\n--- ${f.cmd}\n${f.out.slice(-4000)}`);
console.log(`\nci-fast: ${FAST.length - fails.length}/${FAST.length} ok in ${Math.round((Date.now() - t0) / 1000)}s on ${N} cores`);
process.exit(fails.length ? 1 : 0);
