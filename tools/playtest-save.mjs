// ИВ8: the save for the live test of ИВ7 — node tools/playtest-save.mjs [островов=16] [--out=путь] [--from=номер]
// The test needs a parent shortly before his death, with a small child, a guardian he named, and a deed not finished.
// The world is searched, not staged: nothing is set by hand but what a player could do himself.
// 1. Each island (5000 + 7919·i) runs on its own, without a hero, until a parent dies alone (no husband or wife alive)
//    leaving a small child. That is the candidate.
// 2. The island runs again; 150 days before that death (else 130) the candidate becomes the hero, as a player would take
//    him. He names a guardian (the villager who trusts him most, as the family card advises) and answers every question
//    with its default. A save is taken every 15 days.
// 3. When the hero dies, the save of 40–120 days before is the one, if on that day: a small child is alive, the guardian
//    deal holds, and a deed is open (a ряд the hero is party to, or his own deed on the main screen). The first with a ряд
//    is taken (the heir screen then has «Дело матери/отца»); else the first found. It is written as an
//    ordinary save file (WORLD_STORE: format isleborn-save-v1), to be opened by «Загрузить из файла».
// The hero dies in the world as it goes without the player. A player who lives differently may live longer: the file says
// how many days were left and of what he died, so the one who runs the test knows.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 16, YEARS = 40;
const fromArg = process.argv.find(x => x.startsWith('--from=')), FROM = fromArg ? +fromArg.slice(7) : 0;
const outArg = process.argv.find(x => x.startsWith('--out='));
const OUT = resolve(outArg ? outArg.slice(6) : 'docs/playtest/iv7-parent.isleborn.json');

const smallOf = (S, id) => (S.kids || []).filter(k => k.mo === id || k.fa === id);
const alone = (S, a) => !a.spouse || !S._a.has(a.spouse);

// 1. every lone parent of a small child to die, in the world without a hero
function scan(seed) {
  const S = SIM.newWorld(seed, {}), out = [];
  let prev = new Map();
  while (S.tick < YEARS * 360) {
    SIM.step(S);
    const cur = new Map();
    for (const a of S.agents) if (a.group && a.age >= 18) cur.set(a.id, a);
    for (const [id, a] of prev) {
      if (cur.has(id) || S._a.has(id) || S.tick < 360 * 4) continue;
      if (a.wasAlone && a.wasSmall) out.push({ id, name: a.name, t: S.tick });
    }
    for (const a of cur.values()) { a.wasAlone = alone(S, a); a.wasSmall = smallOf(S, a.id).length > 0; }
    prev = cur;
  }
  return out;
}

// 2–3. the same island with him as the hero
function replay(seed, c, lead) {
  const S = SIM.newWorld(seed, {});
  const start = Math.max(360, c.t - lead);
  while (S.tick < start) SIM.step(S);
  const h = S._a.get(c.id);
  if (!h) return { why: 'не дожил до начала' };
  let n = 0;
  const q = (kind, args) => SIM.queueDayIntent(S, { id: 'p' + ++n, day: S.tick, revision: 1, kind, args });
  SIM.setHero(S, h.id); q('decide', { on: true });
  const seen = new Set(), snaps = [];
  let named = null;
  while (S.tick < c.t + 120) {
    const a = !S.hero.dead && S._a.get(S.hero.id);
    if (!a) break;
    if (!named && S.tick % 10 === 0) {
      const g = S._g.get(a.group);
      const o = g && g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.id !== a.spouse && m.age >= 20 && m.age < 60)
        .sort((x, y) => (y.trust[a.id] || 0) - (x.trust[a.id] || 0) || x.id - y.id)[0];
      if (o && smallOf(S, a.id).length && !ward(S, a)) { q('guardian', { by: a.id, to: o.id }); named = o.id; }
    }
    if (named && !ward(S, a) && S.tick % 20 === 0) named = null; // refused: ask the next one later
    for (const x of SIM.heroAsks(S).asks) { if (seen.has(x.id)) continue; seen.add(x.id); q('answer', { ask: x.id, opt: x.def }); }
    // a save with an order of ours still waiting for dawn would show the player an intention he never had: wait a day
    const drafts = (S.dayIntents || []).some(d => d.status === 'draft');
    if (!drafts && (!snaps.length || S.tick - snaps[snaps.length - 1].t >= 15)) { snaps.push({ t: S.tick, w: SIM.serialize(S), why: fit(S, a) }); if (snaps.length > 10) snaps.shift(); }
    SIM.step(S);
  }
  if (!S.hero.dead) return { why: 'герой не умер' };
  const D = S.tick, how = S.hero.will && S.hero.will.why;
  const ok = snaps.filter(s => D - s.t >= 40 && D - s.t <= 120 && s.why.ok).sort((x, y) => (y.t - x.t))[0];
  if (!ok) return { why: `умер (д${D}), но в нужные дни нет всего: ${snaps.filter(s => D - s.t >= 40 && D - s.t <= 120).map(s => `${D - s.t} дн — ${s.why.miss}`).join('; ') || 'нет сохранений'}` };
  return { S, snap: ok, D, how, V: SIM.lineView(S) };
}
const ward = (S, a) => (S.rights || []).find(r => r.what === 'ward' && r.end === undefined && r.of === a.id && S._a.has(r.who));
function fit(S, a) {
  const kids = smallOf(S, a.id), w = ward(S, a);
  const deal = (S.deals || []).find(d => (d.state === 'open' || d.state === 'paying') && (d.from === a.id || d.holder === a.id || d.to === a.id || d.lender === a.id));
  const aim = SIM.heroAim(S, S.hero.aim || null);
  const deed = deal ? 'ряд' : aim && aim.title && !['free', 'road'].includes(aim.key) ? `дело «${aim.title}»` : null;
  const miss = [!kids.length && 'нет малого ребёнка', !alone(S, a) && 'жив супруг', !w && 'нет опекуна', !deed && 'нет открытого дела'].filter(Boolean).join(', ');
  return { ok: !miss, miss, kids: kids.length, guardian: w && w.who, deed };
}

// the first one with a ряд open is taken; else the first found (a deed of his own on the main screen)
let done = null, first = null;
for (let i = FROM; i < FROM + ISL && !done; i++) {
  const seed = 5000 + 7919 * i;
  const cs = scan(seed);
  if (!cs.length) { console.log(`${seed}: одинокий родитель малого ребёнка не умер за ${YEARS} лет`); continue; }
  for (const c of cs) {
    let r = null;
    for (const lead of [150, 130]) {
      r = replay(seed, c, lead);
      if (r.S) break;
      console.log(`${seed}: ${c.name} (умер д${c.t} без героя), героем за ${lead} дн — ${r.why}`);
    }
    if (!r.S) continue;
    console.log(`${seed}: ${c.name} подходит, открыто: ${r.snap.why.deed}`);
    if (r.snap.why.deed === 'ряд') { done = { seed, c, ...r }; break; }
    first = first || { seed, c, ...r };
  }
}
done = done || first;
if (!done) { console.log(`не нашлось: попробуйте --from=${FROM + ISL}`); process.exit(1); }

// the save, as the page writes it (src/ui/02-storage.js buildRecord)
const { seed, snap, D, how, V } = done;
const T = SIM.restore(snap.w), a = T._a.get(T.hero.id), f = fit(T, a);
const left = D - snap.t;
const rec = {
  format: 'isleborn-save-v1', id: 'playtest-iv7', savedAt: Date.now(), seed, tick: T.tick, year: Math.floor(T.tick / 360), minute: 0,
  title: `Проверка ИВ7 · ${a.name} · ${SIM.date(T.tick, T.climate)}`, mode: 'campaign', viewMode: 'days', director: true,
  heroId: a.id, heroName: a.name, w: snap.w, bytes: snap.w.length, fork: null, forkLabel: '',
  playtest: { left, died: how || null, kids: f.kids, guardian: T._a.get(f.guardian)?.name, deed: f.deed, model: SIM.MODEL.v }
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(rec));
console.log(`сохранение: ${OUT} (${Math.round(rec.bytes / 1024)} КБ)`);
console.log(`  остров ${seed}, ${SIM.date(T.tick, T.climate)}: ${a.name}, ${Math.floor(a.age)} лет; малых детей ${f.kids}, опекун ${rec.playtest.guardian}, открыто: ${f.deed}`);
console.log(`  без игрока умрёт через ${left} дней${how ? ` (${how})` : ''}`);
for (const x of V.heirs) console.log(`  после смерти — ${x.small ? `${x.sex === 'f' ? 'дочь' : 'сын'} (малый)` : x.name}: ${['fate', 'deed', 'start'].map(k => x[k] && x[k].text).filter(Boolean).join(' | ')}`);
