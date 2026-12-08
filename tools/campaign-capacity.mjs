// КМ0.1: замер движка кампании. Сначала npm run build.
import { createRequire } from 'node:module';
import { cpus, release, totalmem } from 'node:os';

const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const seeds = [5000, 12919, 20838];
const checkpointYears = [40, 80, 120];
const daysPerYear = 360;
const daysPerSample = 30;
const days = checkpointYears.at(-1) * daysPerYear;

function latency(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return { median, p95: sorted[Math.ceil(0.95 * sorted.length) - 1] };
}

function measureIsland(seed) {
  const world = SIM.newWorld(seed, {});
  const snapshots = [], samples = [];
  let stepMs = 0, personDays = 0;

  function advance(until) {
    const start = performance.now();
    while (world.tick < until) {
      personDays += world.agents.length;
      SIM.step(world);
    }
    const elapsed = performance.now() - start;
    stepMs += elapsed;
    return elapsed;
  }

  while (world.tick < days) {
    const month = world.tick / daysPerSample;
    const until = world.tick + daysPerSample;
    // Сдвиг дня замера проходит все фазы месяца и захватывает месячные пересчёты.
    const sampleTick = world.tick + (month * 7) % daysPerSample;
    if (sampleTick > world.tick) advance(sampleTick);

    const prepareStart = performance.now();
    SIM.prepareDay(world);
    const prepareMs = performance.now() - prepareStart;

    const sampleStepMs = advance(sampleTick + 1);
    samples.push({ prepareMs, stepMs: sampleStepMs });
    if (until > world.tick) advance(until);

    const year = world.tick / daysPerYear;
    if (checkpointYears.includes(year)) {
      snapshots.push({ year, bytes: Buffer.byteLength(SIM.serialize(world), 'utf8'),
        adults: world.agents.length, population: SIM.popOf(world) });
      console.error(`Сид ${seed}, год ${year}: ${world.agents.length} взрослых, ${(stepMs / 1000).toFixed(1)} с расчёта`);
    }
  }

  return { seed, stepMs, personDays, snapshots, samples };
}

const start = performance.now();
const islands = seeds.map(measureIsland);
const prefixes = islands.map((_, i) => {
  const selected = islands.slice(0, i + 1);
  const [observed, ...others] = selected;
  const stepMs = selected.reduce((sum, island) => sum + island.stepMs, 0);
  const personDays = selected.reduce((sum, island) => sum + island.personDays, 0);
  return {
    seeds: selected.map(island => island.seed),
    stepMicrosPerPersonDay: 1000 * stepMs / personDays,
    stepDaysPerSecond: 1000 * days / stepMs,
    observedDayMs: latency(observed.samples.map(({ prepareMs }, index) =>
      others.reduce((sum, island) => sum + island.samples[index].stepMs, prepareMs))),
  };
});

console.log(JSON.stringify({
  model: SIM.MODEL.v,
  machine: { cpu: cpus()[0].model, cores: cpus().length, memoryBytes: totalmem(),
    platform: process.platform, arch: process.arch, release: release(), node: process.version },
  daysPerSample,
  elapsedMs: performance.now() - start,
  islands: islands.map(({ samples, ...island }) => ({
    ...island,
    stepMicrosPerPersonDay: 1000 * island.stepMs / island.personDays,
    prepareDayMs: latency(samples.map(sample => sample.prepareMs)),
    prepareDayByPeriodMs: checkpointYears.map(year => {
      const end = year * daysPerYear / daysPerSample;
      const start = end - checkpointYears[0] * daysPerYear / daysPerSample;
      return latency(samples.slice(start, end).map(sample => sample.prepareMs));
    }),
  })),
  prefixes,
}, null, 2));
