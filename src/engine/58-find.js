/* ---------- КМ11.3 Тайны на местности: узнать можно, только придя ---------- */
// The island keeps what happened on it in places: the stones and the mound of the Former, a ford of a battle, a plague pit,
// the stone of a founder, a village gone to ruin, a vein of bog ore. Until now the map named them all at once. Now the
// hero knows a place only when he has been there: at the end of a day he is within FIND_R of it, or his way to another
// village (КМ11.1) passes by. Then he sees what it is and hears what is told of it — and a letter says so. Before that
// the map shows only that something is there. Nothing here throws the dice or touches the world (tools/find-check.mjs).
const FIND_R = 70;              // how close one must come to a place to know it (world units; a cell is 20)
const FIND_KEEP = 80;           // the hero's list of finds, newest kept
const FIND_ORE = { ore: 'Болотная руда: рыжая вода, ржавые кочки. С умением из неё куют железо.', spring: 'Соляной ключ: вода горькая, по краям белая корка. Соль без моря.' };
const OLD_LOOK = {
  ring: 'Кольцо замшелых камней на холме. Кто их поставил, на острове не знает никто.',
  ford: 'Брод, мощёный тёсаным камнем. Так мостить здесь никто не умеет.',
  mound: 'Высокий курган, заросший мхом и вереском. Не ваших предков.',
  spring: 'Родник, заваленный камнями: кто-то нарочно его закрыл. Разбирать — долгая работа.'
};
const FIND_KIND = { old: 'след Прежних', battle: 'место сечи', sea: 'память о море', plague: 'моровое место', hunger: 'голодное место', mound: 'курган', origin: 'камень основателя', grove: 'роща', camp: 'стан', spring: 'родник', ruin: 'брошенное селище', ore: 'руда', salt: 'соляной ключ' };

// everything on the island that can be found, with a key that does not change
function findables(S) {
  const out = [];
  for (const p of S.places || []) out.push({ key: 'p' + p.id, x: p.x, y: p.y, p });
  for (const r of S.ruins || []) out.push({ key: 'r' + r.t + ':' + r.name, x: r.x, y: r.y, r });
  for (const d of S.deposits || []) if (d.source === 'ore' || d.source === 'spring') out.push({ key: 'd' + d.id, x: d.x, y: d.y, d });
  return out;
}
// the hero has come by (x0,y0)–(x1,y1): what he has not known yet becomes his
function findAt(S, a, x0, y0, x1 = x0, y1 = y0, how = 'day') {
  const H = S.hero; if (!H || !a) return 0;
  const F = H.found || (H.found = {}); let n = 0;
  if (how !== 'day') seeAt(S, x0, y0, x1, y1); // КМ11.4: the villages on the way are seen too
  for (const f of findables(S)) {
    if (F[f.key] != null || segDist(f, { x: x0, y: y0 }, { x: x1, y: y1 }) > FIND_R) continue;
    F[f.key] = S.tick; n++;
    const L = H.finds || (H.finds = []); L.push({ key: f.key, t: S.tick, how });
    if (L.length > FIND_KEEP) L.shift();
    const St = H.findN || (H.findN = {}), k = findKind(f); St[k] = (St[k] || 0) + 1; // the hero's own count: a hero who only looks leaves the world as it was (know-check)
    if (f.p && f.p.ev) heroLearn(S, H, f.p.ev, S.tick, 'saw');
  }
  return n;
}
// the end of the hero's day (from heroDay): where he stands now
function findDay(S) {
  const H = S.hero, a = H && S._a.get(H.id);
  if (!a || a.x === undefined) return;
  findAt(S, a, a.x, a.y);
}
function findKind(f) {
  if (f.r) return 'ruin';
  if (f.d) return f.d.source === 'ore' ? 'ore' : 'salt';
  return f.p.old ? 'old' : f.p.kind;
}
// what the place is, in words: its name, what one sees, what is told of it
function findText(S, f) {
  const k = findKind(f), lines = [];
  if (f.r) {
    const A = Object.values(S.arch || {}).find(x => x.name === f.r.name && x.end === f.r.t);
    const n = (f.r.houses || []).length;
    lines.push(`${n ? `${n} ${pl(n, 'двор', 'двора', 'дворов')} в развалинах` : 'Заросшие ямы от изб'}: здесь жила деревня «${f.r.name}»${A ? `, с ${Math.floor(A.founded / 360)}-го года` : ''}. Опустела в ${Math.floor(f.r.t / 360)}-м году.`);
    return { name: `Брошенное селище «${f.r.name}»`, kind: k, word: FIND_KIND[k], lines };
  }
  if (f.d) return { name: f.d.source === 'ore' ? 'Болотная руда' : 'Соляной ключ', kind: k, word: FIND_KIND[k], lines: [FIND_ORE[f.d.source]] };
  const p = f.p;
  if (p.old) {
    lines.push(OLD_LOOK[p.old] || 'Старое место, не ваших рук.');
    for (const g of S.groups) if (!g.dead && g.oldTales && g.oldTales[p.id]) lines.push(`В «${g.name}» говорят: ${OLD_TALE[g.oldTales[p.id].v]}.`);
    if (p.sacred) { const F = (S.faiths || {})[p.sacred]; lines.push(`Святыня${F ? ` веры «${F.name}»` : ''}: сюда ходят на богомолье.`); }
    if (p.defiled) lines.push(`Курган распахан в ${Math.floor(p.defiled / 360)}-м году.`);
    if (p.seal) lines.push(p.seal.st === 'open' ? 'Камни разобраны: родник снова течёт.' : p.seal.st === 'digging' ? 'Кто-то уже разбирает камни.' : '');
  } else {
    const ev = p.ev && eventById(S, p.ev);
    if (ev) lines.push(`Здесь помнят: ${lowerFirst(ev.text)}${ev.t != null ? ` (${Math.floor(ev.t / 360)}-й год)` : ''}.`);
    else if (p.ev && S.hero.mem && S.hero.mem[p.ev]) lines.push(`Здесь помнят: ${lowerFirst(S.hero.mem[p.ev].text)}.`);
    else lines.push(`Названо в ${Math.floor(p.t / 360)}-м году; что здесь было, уже мало кто помнит.`);
    if (p.mon === 'massgrave') lines.push('Здесь лежат мёртвые: земля ещё бугрится.');
    if (p.sacred) { const F = (S.faiths || {})[p.sacred]; lines.push(`Святое место${F ? ` веры «${F.name}»` : ''}.`); }
  }
  return { name: p.name, kind: k, word: FIND_KIND[k] || 'место', lines: lines.filter(Boolean) };
}
// for the page: what the hero has found (newest first), and whether a place is known
function findView(S, n = 20) {
  const H = S.hero, a = H && S._a.get(H.id), away = a ? awayOf(S, a) : '';
  if (!H || !H.finds) return { list: [], total: 0, all: findables(S).length, away };
  const byKey = new Map(findables(S).map(f => [f.key, f]));
  const list = [];
  for (let i = H.finds.length - 1; i >= 0 && list.length < n; i--) {
    const x = H.finds[i], f = byKey.get(x.key); if (!f) continue;
    list.push({ key: x.key, t: x.t, how: x.how, x: f.x, y: f.y, ...findText(S, f) });
  }
  return { list, total: Object.keys(H.found || {}).length, all: byKey.size, away };
}
const placeFound = (S, id) => !S.hero || !!(S.hero.found && S.hero.found['p' + id] != null);
// «Сходить посмотреть»: the hero walks to a spot and back in a day; all he passes within FIND_R becomes his
const LOOK_FAR = 600;           // farther than this there and back is more than a day (world units; ~7 km one way)
// a day's road starts at home: the village's place, or where the hero stands while his people are on the move
const lookFrom = (S, a) => { const g = a.group && S._g.get(a.group); return g && g.home ? g.home : a; };
const kmW = d => String(Math.round(d * METRES_PER_UNIT / 100) / 10).replace('.', ',');
function lookCmd(S, o) {
  const H = S.hero, a = S._a.get(o.by);
  if (!H || !a || a.id !== H.id) return { ok: false, why: 'ходить так может только сам герой' };
  const me = awayOf(S, a); if (me) return { ok: false, why: `вы сами ${me}` };
  if (H.lookT === S.tick) return { ok: false, why: 'за день — одна дорога' };
  const x = clamp(o.x, 0, N * CS - 1), y = clamp(o.y, 0, N * CS - 1), O = lookFrom(S, a), d = Math.hypot(x - O.x, y - O.y);
  if (d > LOOK_FAR) return { ok: false, why: `далеко: ${kmW(d)} км в одну сторону — за день туда и обратно не обернуться` };
  if (!reach(S, O.x, O.y, x, y)) return { ok: false, why: 'туда нет сухого пути' };
  H.lookT = S.tick;
  const before = new Set(Object.keys(H.found || {}));
  findAt(S, a, O.x, O.y, x, y, 'look');
  a.energy = Math.max(0.05, a.energy - MEET_TIRE * 2 * Math.min(1, d / 1000) - 0.02);
  const St = H.findN || (H.findN = {}); St.look = (St.look || 0) + 1;
  const byKey = new Map(findables(S).map(f => [f.key, f])), got = Object.keys(H.found).filter(k => !before.has(k)).map(k => findText(S, byKey.get(k)).name);
  return { ok: true, found: got, km: Math.round(d * METRES_PER_UNIT / 100) / 10 };
}
// for the page: the nearest places the hero has not been to — that something is there, which way and how far; a name
// only if he has heard of what happened there. Veins of ore give no sign: they are found only in passing.
const FIND_DIR = ['к востоку', 'к юго-востоку', 'к югу', 'к юго-западу', 'к западу', 'к северо-западу', 'к северу', 'к северо-востоку'];
function findNear(S, n = 4) {
  const H = S.hero, a = H && !H.dead && S._a.get(H.id);
  if (!a) return [];
  const F = H.found || {}, out = [], O = lookFrom(S, a);
  for (const f of findables(S)) {
    if (F[f.key] != null || f.d) continue;
    const d = Math.hypot(f.x - O.x, f.y - O.y);
    const heard = f.p && f.p.ev && H.ev && H.ev[f.p.ev] ? f.p.name : null;
    out.push({ key: f.key, x: f.x, y: f.y, d, km: Math.round(d * METRES_PER_UNIT / 100) / 10,
      dir: FIND_DIR[(Math.round(Math.atan2(f.y - O.y, f.x - O.x) / (Math.PI / 4)) + 8) % 8], heard, ruin: !!f.r });
  }
  out.sort((x, y) => x.d - y.d || (x.key < y.key ? -1 : 1));
  const away = !!awayOf(S, a);
  return out.slice(0, n).map(({ d, ...x }) => ({ ...x, can: !away && d <= LOOK_FAR && reach(S, O.x, O.y, x.x, x.y) }));
}
