const SIM = (() => {
const SYL = ['ар','вен','ли','мир','та','ро','эл','ка','дан','ис','ор','ну','са','вел','ин','то','ри','ла','мэ','зор','ан','ви','лей','дар','ми','ту','ре','ол','фа','ям','бо','се','ха','ют'];
const T_EG = ['Круг','Община','Братство','Артель','Совет'];
const T_HI = ['Дом','Орден','Престол','Дело','Синдикат'];
// model version: bump on any change that alters how worlds unfold (the page shows it, cached atlases are dropped)
const MODEL = { v: 'm77', date: '2026-12-10', note: 'Большой Мир за морем и знамения: берега Старого Круга решают, кто приплывает; беды толкуют веры' };
const SEASON = ['зима','весна','лето','осень'];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function within(dx, dy, radius) {
  const squared = dx * dx + dy * dy;
  const limit = radius * radius;
  // Only the rounding band at the threshold needs the original calculation.
  const margin = limit * Number.EPSILON * 8;
  return Math.abs(squared - limit) <= margin ? Math.hypot(dx, dy) < radius : squared < limit;
}

const RNG_STEP = 0x6D2B79F5;
function randomAt(t) {
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rnd = S => randomAt(S.rng = (S.rng + RNG_STEP) | 0);
const gauss = S => (rnd(S) + rnd(S) + rnd(S) - 1.5) / 1.5;
const pick = (S, arr) => arr[Math.floor(rnd(S) * arr.length)];
function mkName(S) {
  const s1 = pick(S, SYL); let s2 = pick(S, SYL); if (s2 === s1) s2 = SYL[(SYL.indexOf(s1) + 7) % SYL.length];
  let n = s1 + s2;
  if (rnd(S) < 0.2) n += pick(S, SYL);
  return n[0].toUpperCase() + n.slice(1);
}
const one = n => n % 10 === 1 && n % 100 !== 11;
const cells = d => { const n = Math.max(1, Math.round(d / 20)); return `${n} ${one(n) ? 'клетке' : 'клетках'}`; };
const pl = (n, a, b, c) => one(n) ? a : (n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14)) ? b : c;
const yrs = n => `${n} ${one(n) ? 'год' : (n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14)) ? 'года' : 'лет'}`;
const P0 = v => Math.round(v * 100) + '%';
const avg = (arr, f) => arr.length ? arr.reduce((s, m) => s + f(m), 0) / arr.length : 0;
const sent = parts => { const t = parts.filter(Boolean).join('; '); return t ? t[0].toUpperCase() + t.slice(1) + '.' : ''; };
const key = (a, b) => a < b ? a + '|' + b : b + '|' + a;
const date = (t, climate) => `г.${Math.floor(t / 360)} · ${SEASON[seasonOf(t, climate)]}`;

function index(S) {
  S._a = new Map(S.agents.map(a => [a.id, a]));
  S._g = new Map(S.groups.map(g => [g.id, g]));
  S._agentsById = [];
  S._groupsById = [];
  for (const a of S.agents) S._agentsById[a.id] = a;
  for (const g of S.groups) S._groupsById[g.id] = g;
}
// ex.causes: ids of the events that led to this one (a linked chronicle); returns the event
function log(S, type, text, x, y, hue, ex) {
  S.evId = (S.evId || 0) + 1; S.evc = S.evc || {}; S.evc[type] = (S.evc[type] || 0) + 1;
  const ev = Object.assign({ id: S.evId, t: S.tick, type, text, x, y, hue }, ex || {});
  evClock(S, ev);
  if (MINOR_CHECK.has(type) && minorEvent(S, ev)) ev.minor = true;
  histMark(S, ev);
  S.events.unshift(ev);
  if (S.events.length > 250) S.events.length = 250;
  if (ev.causes) { ev.causes = ev.causes.filter(c => eventById(S, c)); if (!ev.causes.length) delete ev.causes; else for (const c of ev.causes) cite(S, c); } // a cause that is already gone is not referred to
  if (x !== undefined) S.flashes.push({ id: S.flashId++, t: ev.t, minute: ev.minute, type, x, y, hue });
  if (S.flashes.length > 60) S.flashes.splice(0, S.flashes.length - 60);
  return ev;
}


/* ---------- linked chronicle: events that something refers to outlive the 250-entry feed ---------- */
// a quiet event: it gets an id and can be cited, but does not appear in the feed (small, frequent deeds)
function note(S, type, text, x, y, hue, ex) {
  S.evId = (S.evId || 0) + 1;
  const ev = Object.assign({ id: S.evId, t: S.tick, type, text, x, y, hue, quiet: true }, ex || {});
  evClock(S, ev);
  histMark(S, ev);
  (S.evArch || (S.evArch = {}))[ev.id] = ev;
  if (ev.causes) { ev.causes = ev.causes.filter(c => eventById(S, c)); if (!ev.causes.length) delete ev.causes; else for (const c of ev.causes) cite(S, c); } // a cause that is already gone is not referred to
  return ev;
}
function eventById(S, id) {
  if (!id) return null;
  for (const e of S.events) if (e.id === id) return e;
  return (S.evArch && S.evArch[id]) || null;
}
// someone now refers to event id: keep it in the archive even after it falls out of the feed
function cite(S, id) {
  if (!id) return id;
  const A = S.evArch || (S.evArch = {});
  if (!A[id]) { const e = eventById(S, id); if (e) A[id] = e; }
  return id;
}
// once a year: drop archived events nobody refers to any more (people, ties, legends, other events)
function archiveGC(S) {
  const A = S.evArch; if (!A) return;
  const keep = new Set(), refs = b => { for (const x of b || []) if (x[3]) keep.add(x[3]); };
  const goalRefs = G => { for (const x of G || []) { if (x.ev) keep.add(x.ev); if (x.endEv) keep.add(x.endEv); for (const t of x.turns || []) if (t[2]) keep.add(t[2]); } };
  for (const a of S.agents) {
    refs(a.bio);
    for (const m of a.grainMemories || []) if (m.ev) keep.add(m.ev);
    if (a.feud && a.feud.ev && !a.feud.done) keep.add(a.feud.ev);
    for (const id in a.bonds || {}) if (a.bonds[id][5]) keep.add(a.bonds[id][5]);
    goalRefs(a.goals);
  }
  for (const l of S.legends || []) { refs(l.bio); goalRefs(l.goals); }
  for (const id in S.shades || {}) refs(S.shades[id].bio); // the chronicle of the dead, while someone still names them
  for (const id of S.secrets || []) keep.add(id);
  for (const d of S.deals || []) { if (d.ev) keep.add(d.ev); if (d.builtEv) keep.add(d.builtEv); if (d.endEv) keep.add(d.endEv); if (d.partner && d.partner.endEv) keep.add(d.partner.endEv); } // КМ1.1, КМ1.6
  for (const r of S.rights || []) if (r.end === undefined && r.basis) keep.add(r.basis); // КМ1.3: a standing right keeps its basis
  // First production is part of the world's history, even if its village disappears.
  for (const id of Object.values(S.craftFirst || {})) if (id) keep.add(id);
  for (const g of S.groups) {
    for (const k in g.customEv || {}) keep.add(g.customEv[k]);
    for (const c of g.cases || []) if (c[3]) keep.add(c[3]);
    if (g.powerEv) keep.add(g.powerEv);
    for (const h of g.houses) if (h.deathEv) keep.add(h.deathEv);
    for (const id of Object.values(g.craftFirst || {})) if (id) keep.add(id);
    for (const id of Object.values(g.hayEvents || {})) if (id) keep.add(id);
    for (const b of g.builds || []) if (b.craftEvent && b.state !== 'ruin') keep.add(b.craftEvent);
    for (const id of g.hev || []) keep.add(id);
    for (const m of g.mem || []) keep.add(m.ev);
    for (const m of g.memGone || []) keep.add(m.ev);
    for (const y of g.myths || []) { keep.add(y.ev); if (y.born) keep.add(y.born); for (const e of y.merged || []) keep.add(e[0]); }
  }
  for (const e of S.events) for (const c of e.causes || []) keep.add(c);
  for (const p of S.places || []) if (p.ev) keep.add(p.ev);
  // ЛМ4–ЛМ7: the tales of the Former, the signs and the sayings keep what taught them
  for (const g of S.groups) { for (const k in g.oldTales || {}) if (g.oldTales[k].ev) keep.add(g.oldTales[k].ev); for (const x of g.sayings || []) { if (x.ev) keep.add(x.ev); if (x.sev) keep.add(x.sev); } }
  for (const o of S.omens || []) keep.add(o.ev);
  const stack = [...keep];
  while (stack.length) { const e = A[stack.pop()]; for (const c of (e && e.causes) || []) if (!keep.has(c)) { keep.add(c); stack.push(c); } }
  for (const id in A) if (!keep.has(+id)) delete A[id];
  shadesGC(S);
}
/*
 * First-name rules and matching adapted from petrovich-js 0.2.1.
 * Source: https://github.com/petrovich/petrovich-js/tree/41858f9e3073aa593856968d90061d0771f57743
 * Upstream files: petrovich.js, rules.json (firstname).
 * SPDX-License-Identifier: MIT
 *
 * The MIT License (MIT)
 *
 * Copyright (c) 2013 Petrovich
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of
 * this software and associated documentation files (the "Software"), to deal in
 * the Software without restriction, including without limitation the rights to
 * use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
 * the Software, and to permit persons to whom the Software is furnished to do so,
 * subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
 * FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 * COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
 * IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
 * CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const PETROVICH_FIRST_NAME = {
  exceptions: [
    { gender: 'male', test: ["лев"], mods: ["--ьва","--ьву","--ьва","--ьвом","--ьве"] },
    { gender: 'male', test: ["пётр"], mods: ["---етра","---етру","---етра","---етром","---етре"] },
    { gender: 'male', test: ["павел"], mods: ["--ла","--лу","--ла","--лом","--ле"] },
    { gender: 'male', test: ["яша"], mods: ["-и","-е","-у","-ей","-е"] },
    { gender: 'male', test: ["шота"], mods: [".",".",".",".","."] },
    { gender: 'female', test: ["рашель","нинель","николь","габриэль","даниэль"], mods: [".",".",".",".","."] },
  ],
  suffixes: [
    { gender: 'androgynous', test: ["е","ё","и","о","у","ы","э","ю"], mods: [".",".",".",".","."] },
    { gender: 'female', test: ["б","в","г","д","ж","з","й","к","л","м","н","п","р","с","т","ф","х","ц","ч","ш","щ","ъ"], mods: [".",".",".",".","."] },
    { gender: 'female', test: ["ь"], mods: ["-и","-и",".","ю","-и"] },
    { gender: 'male', test: ["ь"], mods: ["-я","-ю","-я","-ем","-е"] },
    { gender: 'androgynous', test: ["га","ка","ха","ча","ща","жа"], mods: ["-и","-е","-у","-ой","-е"] },
    { gender: 'female', test: ["ша"], mods: ["-и","-е","-у","-ей","-е"] },
    { gender: 'androgynous', test: ["а"], mods: ["-ы","-е","-у","-ой","-е"] },
    { gender: 'female', test: ["ия"], mods: ["-и","-и","-ю","-ей","-и"] },
    { gender: 'female', test: ["а"], mods: ["-ы","-е","-у","-ой","-е"] },
    { gender: 'female', test: ["я"], mods: ["-и","-е","-ю","-ей","-е"] },
    { gender: 'male', test: ["ия"], mods: ["-и","-и","-ю","-ей","-и"] },
    { gender: 'male', test: ["я"], mods: ["-и","-е","-ю","-ей","-е"] },
    { gender: 'male', test: ["ей"], mods: ["-я","-ю","-я","-ем","-е"] },
    { gender: 'male', test: ["ий"], mods: ["-я","-ю","-я","-ем","-и"] },
    { gender: 'male', test: ["й"], mods: ["-я","-ю","-я","-ем","-е"] },
    { gender: 'male', test: ["б","в","г","д","ж","з","к","л","м","н","п","р","с","т","ф","х","ц","ч"], mods: ["а","у","а","ом","е"] },
    { gender: 'androgynous', test: ["ния","рия","вия"], mods: ["-и","-и","-ю","-ем","-ем"] },
  ],
};
const NAME_CASES = ['genitive', 'dative', 'accusative', 'instrumental', 'prepositional'];
const nameForms = new Map();

function petrovichFirstRule(gender, lowerName, rules, wholeWord) {
  return rules.find(rule => (rule.gender === 'androgynous' || rule.gender === gender)
    && rule.test.some(sample => wholeWord ? lowerName === sample : lowerName.endsWith(sample)));
}

function petrovichApplyMod(name, mod) {
  for (const char of mod) {
    if (char === '-') name = name.slice(0, -1);
    else if (char !== '.') name += char;
  }
  return name;
}

function nameCase(a, padezh) {
  const name = a.name;
  const index = NAME_CASES.indexOf(padezh);
  if (!name || index < 0 || (a.sex !== 'm' && a.sex !== 'f')) return name;

  const cacheKey = a.sex + ':' + padezh + ':' + name;
  const cached = nameForms.get(cacheKey);
  if (cached !== undefined) return cached;

  const gender = a.sex === 'm' ? 'male' : 'female';
  const { exceptions, suffixes } = PETROVICH_FIRST_NAME;
  const form = name.split('-').map(part => {
    const lower = part.toLowerCase();
    const exception = petrovichFirstRule(gender, lower, exceptions, true);
    if (exception) return petrovichApplyMod(part, exception.mods[index]);
    // Upstream's generic masculine -а rule gives «Сашы» for an unmatched -ша name.
    if (a.sex === 'm' && lower.endsWith('ша')) {
      return petrovichApplyMod(part, ['-и', '-е', '-у', '-ей', '-е'][index]);
    }
    const suffix = petrovichFirstRule(gender, lower, suffixes, false);
    if (suffix) return petrovichApplyMod(part, suffix.mods[index]);
    // The upstream table has no generic masculine rule for these consonants.
    if (a.sex === 'm' && /[шщ]$/.test(lower)) return part + ['а', 'у', 'а', 'ем', 'е'][index];
    return part;
  }).join('-');
  nameForms.set(cacheKey, form);
  return form;
}
/* ---------- plain words for traits and village indicators (Д6) ---------- */
// One dictionary for the chronicle, the person card, the village panel, the audit and the docs. Each trait or indicator
// has a human name, word levels (from low to high; [male, female] where the form differs), what it is and what it changes
// in the world. Texts use these words instead of percentages: «честолюбив», not «амбиции 62%».
const TRAITS = {
  skill: { name: 'Умелость', levels: [['неумел', 'неумела'], 'работник средней руки', ['толков в работе', 'толкова в работе'], 'мастер на все руки'],
    about: 'Насколько ловко человек работает руками.', affects: 'Сколько он делает за день и как скоро станет мастером.' },
  ambition: { name: 'Властолюбие', levels: ['не ищет власти', 'не прочь подняться', ['честолюбив', 'честолюбива'], 'рвётся к власти'],
    about: 'Тяга к власти и первенству.', affects: 'Метит ли в вожди, поднимает ли переворот и раскол, ведёт ли в поход; став вождём, сколько берёт себе.' },
  coop: { name: 'Уживчивость', levels: [['упрям и задирист', 'упряма и задириста'], ['неуступчив', 'неуступчива'], ['уживчив', 'уживчива'], ['миролюбив, всегда договорится', 'миролюбива, всегда договорится']],
    about: 'Готовность уступать и договариваться.', affects: 'Делится ли в голод, прощает ли долги и измену, берёт ли виру вместо мести, терпит ли вече.' },
  norm: { name: 'Чувство справедливости', levels: ['делить надо по заслугам и положению', 'кто больше значит, тому больше', 'делить надо почти поровну', 'всё делить поровну'],
    about: 'Как, по его мнению, надо делить общий урожай.', affects: 'Какой доли он ждёт (меньше — растёт недовольство), за какой свод правил стоит; деревня понемногу перенимает взгляды вождя.' },
  energy: { name: 'Силы', levels: [['изнурён', 'изнурена'], ['устал', 'устала'], 'в силе', 'полон сил'],
    about: 'Здоровье и силы.', affects: 'Сколько он успевает сделать; падают от голода, ран и тяжёлой работы; изнурённый может умереть.' },
  status: { name: 'Вес в деревне', levels: ['его не замечают', 'простой общинник', 'к его слову прислушиваются', 'из первых людей деревни'],
    about: 'Уважение и влияние: накапливается работой, мастерством, должностью и щедростью.', affects: 'Кто становится кандидатом в вожди, кому достаются поля при разделе, какая доля при дележе «по положению».' },
  res: { name: 'Недовольство вождём', levels: ['доволен', 'ворчит', 'недоволен', 'кипит от обиды'],
    about: 'Обида на то, как делят урожай и как правит вождь.', affects: 'Уйдёт ли он от вождя, поддержит ли переворот или раскол, потребует ли вече.' },
  rep: { name: 'Слава', levels: ['дурная слава', 'о нём шепчутся', 'обычная слава', 'добрая слава'],
    about: 'Что о человеке говорят соседи.', affects: 'Голоса на выборах, выбор жениха, изгнание из деревни.' }
};
const VILLAGE = {
  entropy: { name: 'Неурядица', levels: ['дела решаются легко', 'дела решаются туго', 'неурядица: спорят и тянут', 'всё вязнет в спорах'],
    about: 'Как трудно деревне договориться и наладить общую работу. Растёт с числом людей и ступеней власти, с недовольством, партиями и волокитой.', affects: 'Совместная работа даёт меньше и сильнее утомляет; при большой неурядице вождь наводит порядок, деревня записывает свод правил или отпочковывается.' },
  legit: { name: 'Признание власти', levels: ['власть шаткая', 'власть терпят', 'власть признана', 'власть крепка'],
    about: 'Насколько деревня признаёт право вождя править.', affects: 'Устоит ли вождь перед переворотом, восстанут ли данники.' },
  take: { name: 'Доля вождя', levels: ['скромная', 'заметная', 'тяжёлая', 'непосильная'], cut: [0.12, 0.25, 0.4],
    about: 'Какую часть общего урожая вождь берёт себе.', affects: 'Недовольство, слава вождя; в голод — «хлеб голодных».' },
  norm: { name: 'Обычай дележа', levels: ['делят по положению', 'больше тем, кто значит', 'почти поровну', 'всё поровну'],
    about: 'Как в деревне принято делить общий урожай.', affects: 'Кому сколько достаётся; при обычае «по положению» деревня скорее делит поля в собственность.' },
  room: { name: 'Свободная земля', levels: ['тесно', 'земли мало', 'земля есть', 'простор'],
    about: 'Сколько вокруг пригодной незанятой земли.', affects: 'Можно ли уйти от вождя, растёт ли деревня, подчиняют ли побеждённых (уйти некуда — подчиняются).' },
  bureau: { name: 'Волокита', levels: ['нет', 'немного', 'заметная', 'большая'], cut: [3, 10, 25],
    about: 'Накопленная с годами путаница в делах.', affects: 'Добавляет неурядицы; вождь, наводя порядок, её срезает.' }
};
// the level of a value 0..1 (or by the indicator's own cuts); a for the gendered form
function lvlIdx(def, v) { const c = def.cut || [0.25, 0.5, 0.75]; let i = 0; while (i < c.length && v >= c[i]) i++; return i; }
function word(kind, v, a, village) {
  const def = (village ? VILLAGE : TRAITS)[kind]; if (!def) return '';
  let w = def.levels[lvlIdx(def, v)];
  if (Array.isArray(w)) w = a && a.sex === 'f' ? w[1] : w[0];
  return w;
}
// status grows without a cap: squeeze it to 0..1 for the words
const statusLvl = a => a.status / (a.status + 10);
const repLvl = a => ((a.rep || 0) + 1) / 2;
// trust and enmity between people and villages, in words
function trustWord(v) { return v > 0.6 ? 'верят друг другу как себе' : v > 0.3 ? 'крепко доверяют друг другу' : v > 0.1 ? 'доверяют друг другу' : v > -0.1 ? 'присматриваются друг к другу' : 'не доверяют друг другу'; }
function hostWord(h) { return h > 1.2 ? 'лютая вражда' : h > 0.8 ? 'вражда' : h > 0.4 ? 'неприязнь' : 'холодок'; }
// how many steps of power stand between the leader and the rank and file
function stepsWord(depth) { return depth <= 1 ? 'вождь правит сам' : depth === 2 ? 'у вождя есть помощники' : depth === 3 ? 'у помощников вождя свои помощники' : `власть идёт через ${depth} ${pl(depth, 'ступень', 'ступени', 'ступеней')}`; }

/* ---------- character changes with life (Д6; MISSION: «потери и удачи меняют характер и планы») ---------- */
// A turn of fate nudges a trait. When the nudge changes the word for it, the chronicle says so, pointing to the same event.
const TEMPER = {
  betrayed: ['coop', -0.1, 'после предательства'], jealousy: ['coop', -0.06, 'после измены'], exiled: ['coop', -0.08, 'после изгнания'],
  deposed: ['ambition', -0.12, 'после свержения'], lawLost: ['coop', -0.04, 'проиграв на сходе'], revenge: ['coop', -0.05, 'отомстив'],
  leader: ['ambition', 0.08, 'став вождём'], heir: ['ambition', 0.06, 'получив власть по наследству'], coup: ['ambition', 0.06, 'захватив власть'], found: ['ambition', 0.05, 'основав свою деревню'],
  battleW: ['ambition', 0.03, 'после победы'], wergild: ['coop', 0.06, 'взяв виру вместо крови'], reconcile: ['coop', 0.06, 'помирившись'],
  tyranny: ['norm', 0.08, 'после голодной зимы'], fedByLeader: ['norm', 0.05, 'накормленный в голод'], aidReceived: ['norm', 0.04, 'получив зерно в голод'],
  spouseDied: ['ambition', -0.04, 'овдовев']
};
const TEMPER_VERB = {
  coop: [['ожесточается', 'ожесточается'], ['становится уживчивее', 'становится уживчивее']],
  ambition: [['остывает к власти', 'остывает к власти'], ['входит во вкус власти', 'входит во вкус власти']],
  norm: [['начинает думать, что делить надо по заслугам', 'начинает думать, что делить надо по заслугам'], ['начинает думать, что делить надо поровну', 'начинает думать, что делить надо поровну']]
};
function temper(S, a, k, ref) {
  const t = TEMPER[k]; if (!t || !a || a.age < 16) return;
  const [trait, d, when] = t, before = lvlIdx(TRAITS[trait], a[trait]);
  a[trait] = clamp(a[trait] + d, 0, 1);
  if (lvlIdx(TRAITS[trait], a[trait]) === before) return;
  // the chronicle notes a trait at most once in three years: the change itself always happens
  const tt = a.tempT || (a.tempT = {}); if (S.tick - (tt[trait] || -1e9) < 360 * 3) return; tt[trait] = S.tick;
  const lv = lvlIdx(TRAITS[trait], a[trait]);
  // a milder word for a small step down: «становится жёстче: теперь уживчив», «ожесточается: теперь неуступчив»
  const verb = trait === 'coop' && d < 0 && lv >= 2 ? 'становится жёстче' : TEMPER_VERB[trait][d > 0 ? 1 : 0][a.sex === 'f' ? 1 : 0];
  const lead = when.charAt(0).toUpperCase() + when.slice(1) + (when.startsWith('после') ? '' : ',');
  S.stats.tempers = (S.stats.tempers || 0) + 1;
  bio(S, a, 'temper', `${lead} ${verb}: теперь ${word(trait, a[trait], a)}`, ref);
}
// with age the hunger for power cools: once, past fifty-five
function ageTemper(S, a) {
  if (a.age < 55 || a.agedT) return;
  a.agedT = S.tick; const before = lvlIdx(TRAITS.ambition, a.ambition);
  a.ambition = clamp(a.ambition - 0.12, 0, 1);
  if (lvlIdx(TRAITS.ambition, a.ambition) !== before) bio(S, a, 'temper', `С годами остывает к власти: теперь ${word('ambition', a.ambition, a)}`);
}

/* ---------- why a person is unhappy with the leader: the reasons, each with its event where there is one ---------- */
function resWhy(S, a) {
  const g = a.group && S._g.get(a.group), L = g && S._a.get(g.leader), out = [];
  if (!g || !L || L === a) return out;
  if (g.take > 0.18) out.push([`вождь забирает себе ${P0(g.take)} общего урожая`]);
  if (a.norm > 0.6 && g.norm < 0.45) out.push([`здесь делят по положению, а ${fem(a, 'он', 'она')} считает, что делить надо поровну`]);
  else if (a.norm < 0.4 && g.norm > 0.6) out.push([`здесь делят поровну, а ${fem(a, 'он', 'она')} считает, что по заслугам`]);
  if (g.tyr && g.tyr.L === L.id && S.tick - g.tyr.t < 360 * 10) out.push([`в голод ${L.name} не уменьшил${fem(L, '', 'а')} своей доли`, g.tyr.ev]);
  if (g.lord && S._g.get(g.lord)) out.push([`деревня платит дань «${S._g.get(g.lord).name}»`]);
  if (g.lostT && S.tick - g.lostT < 360 * 3) out.push(['деревня недавно проиграла войну', g.lostEv]);
  if (g.home && !a.shel) out.push(['живёт без крыши']);
  if (a.bond) out.push([`в кабале за долги`]);
  if (g.land === 'private' && !g.fields.some(f => f.owner === a.id)) out.push(['своего поля нет, батрачит на чужом']);
  const b = a.bonds && a.bonds[L.id]; if (b && (b[0] === 'enemy' || b[0] === 'rival')) out.push([`с вождём ${b[0] === 'enemy' ? 'вражда' : 'соперничество'}: ${b[3]}`, b[5]]);
  return out.slice(0, 4);
}
function beachSpot(S, avoid) {
  const B = []; for (let c = 0; c < N * N; c++) if (S.ter[c] === 'b') B.push(c);
  let best = null, bv = -1e9;
  for (let t = 0; t < 30 && B.length; t++) { const c = B[Math.floor(rnd(S) * B.length)], x = (c % N) * CS + 10, y = ((c / N) | 0) * CS + 10; let v = rnd(S) * 50; if (avoid) for (const g of S.groups) if (g.home) v += Math.min(200, Math.hypot(g.home.x - x, g.home.y - y)) / 4; if (v > bv) { bv = v; best = { c, x, y }; } }
  return best;
}
function landBoat(S, size, first, home) {
  const b = beachSpot(S, first); if (!b) return;
  home = home || laterHomeland(S); const o = ORIGINS[home.origin];
  if (!size) size = o.size[0] + Math.floor(rnd(S) * (o.size[1] - o.size[0] + 1));
  const ix = S.isle ? S.isle.x : 500, iy = S.isle ? S.isle.y : 500, d = Math.hypot(b.x - ix, b.y - iy) || 1, ux = (b.x - ix) / d, uy = (b.y - iy) / d;
  const band = spawnBand(S, size, b.x - ux * 10, b.y - uy * 10, first ? 12 : 8, o);
  const g = band.length && S._g.get(band[0].group); if (g) { g.treasury = band.length * 9; g.goats = 2 + Math.floor(rnd(S) * 3); }
  for (const a of band) { a.bio = [[S.tick, 'born', first ? 'Среди первых приплывает на остров' : 'Приплывает на остров из-за моря']]; a.drama = 1; }
  const from = { x: b.x + ux * 140, y: b.y + uy * 140 }, to = { x: b.x + ux * 8, y: b.y + uy * 8 };
  S.boats = S.boats || []; S.boats.push({ x0: from.x, y0: from.y, x1: to.x, y1: to.y, t: S.tick, out: false, durationMinutes: boatMinutes(from, to) });
  if (S.boats.length > 30) S.boats.shift();
  S.stats.arrived = (S.stats.arrived || 0) + band.length;
  const firstEver = !S.firstBoat; S.firstBoat = true;
  const bev = log(S, 'boat', `${firstEver ? 'Первая лодка пристаёт к острову' : 'К берегу пристаёт лодка'}: ${band.length} ${pl(band.length, 'человек', 'человека', 'человек')}, ${o.name} с родины ${home.name} ${homeShore(home).loc}`, b.x, b.y, g ? g.hue : 200, { first: firstEver, why: sent([o.story, first ? null : circleWhy(S, home), first ? 'остров пуст: ни домов, ни троп' : `на острове уже ${popOf(S) - band.length} ${pl(popOf(S) - band.length, 'человек', 'человека', 'человек')}`, 'в лодке одна семья или род: родители, дети, братья и сёстры', 'с собой немного зерна на первое время, а дальше — как сложится', !first ? 'новички будут искать свободную землю у воды или проситься к соседям' : '']), who: band.map(a => a.id), gs: g ? [g.id] : [] });
  settleBoat(S, g, band, home, bev);
  makeCamp(S, g, b.x - ux * 10, b.y - uy * 10);
}
function sectorOf(S, x, y) { return ((Math.round((Math.atan2(y - S.isle.y, x - S.isle.x) + Math.PI) / (2 * Math.PI) * 12)) % 12 + 12) % 12; }
function homeEconomy(S, g, mem) {
  const seas = seasonOf(S.tick, S.climate), dry = S.tick < (S.drought || 0);
  if (S.tick % 360 === 30 || g.landing === undefined) { const b = beachNear(S, g.home.x, g.home.y, 170); g.landing = b || null; }
  // The gardens behind the houses are tended by women, children and the old.
  if (seas !== 0) {
    const hh = g.houses.reduce((sum, h) => sum + (h.ruined ? 0 : h.out?.fence && livestockHeads(g) ? 1.15 : 1), 0);
    g.treasury += hh * 0.45 * (dry ? 0.5 : 1);
  }
  if (!g.goats && S.tick - g.founded > 360 && rnd(S) < 0.01) {
    const donor = S.groups.find(o => o !== g && o.goats > 8 && o.home && dist(o.home, g.home) < 300 && (S.hostility[key(o.id, g.id)] || 0) < 0.6);
    if (donor) { donor.goats -= 2; g.goats = 2; }
  }
  livestockMonth(S, g, mem, seas);
}
function seaRegen(S) { for (const sec of S.seaFish || []) sec.amt = Math.min(sec.cap, sec.amt + (sec.cap - sec.amt) * 0.035 + 1.5); }
function seaMonth(S) {
  seaRegen(S);
  while (S.waves && S.waves.length && S.waves[0] <= S.tick) { S.waves.shift(); landBoat(S, 6 + Math.floor(rnd(S) * 5), false); }
  if (S.tick % 360 === 180 && S.tick > 360 * 35 && popOf(S) < 420 && rnd(S) < 0.1 * circleBoats(S)) landBoat(S, 4 + Math.floor(rnd(S) * 4), false);
  // emigration: crowded, hungry or thirsty coastal villages send families away by boat
  if (S.tick % 360 !== 240) return;
  for (const g of S.groups.slice()) {
    if (!g.home || g.dead || g.members.length < 8 || g.wood < 6) continue;
    const hungryF = g.members.filter(id => { const m = S._a.get(id); return m && m.wealth < 0.3; }).length / g.members.length;
    const pressure = (1 - (g.room === undefined ? 1 : g.room)) * 0.6 + (g.thirst ? 0.5 : 0) + hungryF * 0.9 + (g.warsLost > (g.wl1 || 0) ? 0.2 : 0);
    g.wl1 = g.warsLost;
    if (pressure < 0.32 || rnd(S) > 0.35 * pressure) continue;
    const bs = beachNear(S, g.home.x, g.home.y, 260); if (!bs) continue;
    const mem = g.members.map(id => S._a.get(id)).filter(Boolean);
    const head = mem.filter(m => m.spouse && m.role !== 'leader' && m.age > 22 && m.age < 50).sort((a, b) => b.res - a.res)[0]; if (!head) continue;
    const fam = mem.filter(m => m === head || m.id === head.spouse || ((m.mother === head.id || m.father === head.id) && !m.spouse));
    if (fam.length < 2) continue;
    g.wood -= 8;
    const tx = `Уплывает с семьёй за море: в «${g.name}» ${g.thirst ? 'нет воды' : hungryF > 0.3 ? 'голодно' : 'тесно, свободной земли нет'}`;
    for (const m of fam) bio(S, m, 'emigr', tx);
    S.kids = (S.kids || []).filter(k => {
      if (!fam.some(m => m.id === k.mo || m.id === k.fa)) return true;
      if (S.ageAudit && k.t > 0 && k.t <= S.ageAudit.lastBirthTick) S.ageAudit.leftBefore60++;
      return false;
    });
    const d = Math.hypot(bs.x - S.isle.x, bs.y - S.isle.y) || 1;
    const offshore = { x: bs.x + (bs.x - S.isle.x) / d * 160, y: bs.y + (bs.y - S.isle.y) / d * 160 };
    S.boats.push({ x0: bs.x, y0: bs.y, x1: offshore.x, y1: offshore.y, t: S.tick, out: true, durationMinutes: boatMinutes(bs, offshore) });
    S.stats.emigrated = (S.stats.emigrated || 0) + fam.length;
    const departure = log(S, 'emigr', `Семья ${nameCase(head, 'genitive')} уплывает из «${g.name}» искать новую землю`, bs.x, bs.y, g.hue, { first: !S.firstEmigr, why: sent([g.thirst ? 'в деревне нет воды' : hungryF > 0.3 ? `в деревне голодают ${Math.round(hungryF * 100)}%` : 'остров тесен: вокруг деревни не осталось свободной земли', `на лодку ушло дерево, а с острова — ${fam.length} ${pl(fam.length, 'человек', 'человека', 'человек')}`, 'кто уплыл, тот не вернётся: о них больше никто не услышит']), who: fam.map(m => m.id), gs: [g.id] });
    S.firstEmigr = true;
    for (const m of fam) removeAgent(S, m, 'emigr', departure.id);
  }
}
function beachNear(S, x, y, R0) { let best = null, bd = R0; const ci = Math.floor(x / CS), cj = Math.floor(y / CS), r = Math.ceil(R0 / CS); for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const c = j * N + i; if (S.ter[c] !== 'b') continue; const bx = i * CS + 10, by = j * CS + 10, d = Math.hypot(bx - x, by - y); if (d < bd && reach(S, x, y, bx, by)) { bd = d; best = { x: bx, y: by }; } } return best; }
function spawnBand(S, size, bx, by, kidsMax, o) {
  let made = 0; const band = [];
  for (let i = 0; i < size; i++) { const a = spawn(S, 'start'); if (o) a.sex = rnd(S) < o.fem ? 'f' : 'm'; a.x = clamp(bx + gauss(S) * 18, 10, 990); a.y = clamp(by + gauss(S) * 18, 10, 990); band.push(a); made++; }
  for (const a of band) for (const b of band) if (a !== b) a.trust[b.id] = 0.3 + rnd(S) * 0.15;
  const fs = band.filter(a => a.sex === 'f'), ms = band.filter(a => a.sex === 'm');
  for (let i = 0; i < Math.min(fs.length, ms.length); i++) if (rnd(S) < 0.75) { fs[i].spouse = ms[i].id; ms[i].spouse = fs[i].id; fs[i].trust[ms[i].id] = 0.8; ms[i].trust[fs[i].id] = 0.8; }
  if (band.length >= 3) { const L = band.slice().sort((p, q) => (q.ambition * 0.7 + q.skill * 0.3) - (p.ambition * 0.7 + p.skill * 0.3))[0]; const g = createGroup(S, L, band.filter(a => a !== L)); g.treasury = band.length * 7; }
  for (const a of band) if (a.spouse && a.sex === 'f' && rnd(S) < (o ? o.kids : 0.6)) { const n = 1 + Math.floor(rnd(S) * 3); for (let c = 0; c < n; c++) S.kids.push({ t: -Math.floor(rnd(S) * 360 * 12), mo: a.id, fa: a.spouse, lin: linOf(S, S._a.get(a.spouse)), g: null, sex: rnd(S) < 0.5 ? 'f' : 'm', x: a.x, y: a.y }); }
  return band;
}
/* ---------- who came and why (С2): settlers with a homeland, a story, goods, a culture and a memory ---------- */
// Each boat has a homeland and a reason to sail. The reason shapes who is aboard (warriors, families, fishers), what they
// bring (grain, goats, tools, boats), their traits, their culture (К3) and the first memory of the community — the
// crossing (К1), the seed of the first legend (К2). The first boats come from one homeland, or from two or three: then
// the island starts with two or three peoples. Each homeland has its own sound of names.
// setup (newWorld's third argument): { settlers: 'auto' | an ORIGINS key, homelands: 'auto' | 1 | 2 | 3, island: … }
const ORIGINS = {
  refugees: { name: 'беглецы от войны', shore: 'zavodi', lore: { title: 'Уцелевшие с пепелища', text: 'Когда на Старом Берегу сожгли их посад, они ушли ночью на двух тяжёлых ладьях — без скота, почти без зерна, но с топорами, щитами и именами мёртвых на губах. Они ищут не лучшей жизни. Они ищут холм, с которого видно чужие паруса за версту.' }, story: 'бегут от войны за морем', size: [8, 12], fem: 0.4, kids: 0.3, food: 4, goats: 0, tools: 1,
    traits: { ambition: 0.1, coop: -0.1, norm: -0.05, skill: 0 }, xp: { guard: 0.6 }, cult: { pride: 'honor', day: 'fallen' },
    prefs: { shore: 0, fert: 0.8, hill: 1.2, far: 1, near: -0.5 }, memory: { tone: 'loss', w: 1.2, what: 'войну за морем, от которой бежали' } },
  colonists: { name: 'колонисты', shore: 'stolny', lore: { title: 'Ушедшие за волей', text: 'Третью осень подряд княжеские тиуны выгребали их амбары до дна. Тогда несколько семей продали всё лишнее, погрузили в лодки мешки семенного зерна, скот и топоры — и вышли в туман, пока не встал лёд. Их надежда проста: земля, где урожай принадлежит тому, кто её пахал.' }, story: 'ищут новую землю для своих семей', size: [10, 14], fem: 0.5, kids: 0.8, food: 12, goats: 4, tools: 3, animals: { cow: 2, sheep: 3 },
    traits: { ambition: 0, coop: 0.1, norm: 0.05, skill: 0.08 }, xp: { farm: 0.6, build: 0.4 }, cult: { day: 'founding', names: 'ancestors' },
    prefs: { shore: 0.3, fert: 1.6, hill: 0, far: 0, near: 0 }, memory: { tone: 'pride', w: 1, what: 'переход через море на новую землю' } },
  fishers: { name: 'рыбаки, унесённые штормом', shore: 'solyanye', lore: { title: 'Дети бури', text: 'Они выходили на рассвете за рыбой и собирались вернуться к ужину. Три дня чёрный шквал гнал их в открытое море, пока кили не скрежетнули по чужой гальке. Дороги назад сквозь пролив нет — остаётся сушить сети на незнакомом берегу и учиться жить на этой земле.' }, story: 'шторм унёс их лодки от родного берега', size: [6, 9], fem: 0.3, kids: 0.2, food: 5, goats: 0, tools: 1, fboats: 1,
    traits: { ambition: -0.05, coop: 0.05, norm: 0.05, skill: 0 }, xp: { fish: 0.8 }, cult: { burial: 'sea' },
    prefs: { shore: 2, fert: 0.6, hill: 0, far: 0, near: 0.3 }, memory: { tone: 'grief', w: 1, what: 'шторм, что унёс их от родного берега' } },
  exiles: { name: 'изгнанники за веру', shore: 'stolny', lore: { title: 'Хранители старого слова', text: 'На родине их обряд объявили скверной, а святилище предали огню. Им дали один отлив, чтобы собрать детей и священные знаки. Они выходят на пустой берег не как беглецы, а как избранные: здесь, вдали от чужих судей, их слово останется чистым — чего бы это ни стоило.' }, story: 'изгнаны с родины за свою веру', size: [9, 13], fem: 0.5, kids: 0.6, food: 7, goats: 2, tools: 1, animals: { sheep: 3 },
    traits: { ambition: -0.1, coop: 0.2, norm: 0.15, skill: 0 }, xp: { pray: 0.5, farm: 0.3 }, cult: { pride: 'peace', names: 'ancestors' }, faith: true,
    prefs: { shore: 0, fert: 1, hill: 0.4, far: 1.2, near: -0.6 }, memory: { tone: 'pride', w: 1.3, what: 'изгнание за веру и переход через море' } },
  traders: { name: 'торговцы', shore: 'solyanye', lore: { title: 'Потерпевшие у рифов', text: 'Купеческое судно шло с железом, сукном и солью вдоль туманной гряды, но ночной вал разбил борт о прибрежные камни. На берег вынесло обломки, сундуки с инструментом, пару свиней и горстку упрямых людей, привыкших считать выгоду быстрее, чем махать сохой. Даже из крушения они попробуют сделать дело.' }, story: 'торговое судно разбилось у берега', size: [6, 9], fem: 0.35, kids: 0.3, food: 8, goats: 0, tools: 4, cloth: 6, animals: { pig: 2 },
    traits: { ambition: 0.15, coop: 0, norm: -0.1, skill: 0.1 }, xp: { craft: 0.6 }, cult: { names: 'new' },
    prefs: { shore: 1.2, fert: 0.8, hill: 0, far: -0.5, near: 0.8 }, memory: { tone: 'grief', w: 0.9, what: 'гибель торгового судна у берега' } }
};
const ORIGIN_KEYS = Object.keys(ORIGINS);
// ЛМ1: the Old Circle — three shores round the Grey Sea that the boats come from (docs/WORLD_LORE.md §2). Each landing
// story belongs to one shore: refugees flee the burnt towns of the Iron Creeks, colonists and exiles leave the tax and the
// Great Schism of the Royal Shore, fishers and traders are blown or wrecked from the Salt Marches. The shore is read from
// the origin, so it is not stored and the world does not change.
const SHORES = {
  stolny: { name: 'Стольный Берег', side: 'юг', loc: 'на Стольном Берегу', from: 'со Стольного Берега',
    about: 'Старая земля каменных пристаней, книжных жрецов, княжеских тиунов и тяжёлых податей. В годы Смуты здесь вспыхнул Большой Раскол: одних объявили еретиками и выгнали к причалам, других обложили непосильной данью.' },
  zavodi: { name: 'Железные Заводи', side: 'запад', loc: 'на Железных Заводях', from: 'с Железных Заводей',
    about: 'Скалистые заливы, рудники, воинские дружины и суровые роды, для которых честь и кровная месть важнее хлеба. Когда Старый Круг ослаб, западные князья пошли жечь соседние посады.' },
  solyanye: { name: 'Соляные Пределы', side: 'восток', loc: 'в Соляных Пределах', from: 'из Соляных Пределов',
    about: 'Вольные торговые посады, верфи, богатые пастбища и рыбацкие артели. Здесь привыкли договариваться на сходе, считать серебро и ходить в море.' }
};
const homeShore = home => SHORES[(ORIGINS[home && home.origin] || {}).shore] || null;
// a homeland: a name, the sound of its names (a share of the syllables), a culture template
function makeHomeland(S, origin) {
  const k = (S.homelands || (S.homelands = [])).length, h = (S.seed | 0) * 7 + k * 131 + 17;
  const syl = SYL.map((s, i) => i).filter(i => hash01(h + i * 3) < 0.55);
  const nm = SYL[syl[Math.floor(hash01(h + 1) * syl.length) % syl.length]] + SYL[syl[Math.floor(hash01(h + 2) * syl.length) % syl.length]];
  const home = { id: k + 1, name: nm.charAt(0).toUpperCase() + nm.slice(1), origin, syl, cult: null };
  S.homelands.push(home);
  return home;
}
// a name in the sound of a homeland (falls back to all syllables)
function mkNameIn(S, syl) {
  if (!syl || syl.length < 6) return mkName(S);
  const s1 = SYL[syl[Math.floor(rnd(S) * syl.length)]]; let s2 = SYL[syl[Math.floor(rnd(S) * syl.length)]]; if (s2 === s1) s2 = SYL[syl[(syl.indexOf(SYL.indexOf(s1)) + 3) % syl.length]];
  let n = s1 + s2; if (rnd(S) < 0.2) n += SYL[syl[Math.floor(rnd(S) * syl.length)]];
  return n[0].toUpperCase() + n.slice(1);
}
// choose the first boats: their origin stories and homelands
function firstBoats(S, setup) {
  const pick = () => setup && setup.settlers && ORIGINS[setup.settlers] ? setup.settlers : ORIGIN_KEYS[Math.floor(rnd(S) * ORIGIN_KEYS.length)];
  const nh = setup && [1, 2, 3].includes(+setup.homelands) ? +setup.homelands : rnd(S) < 0.4 ? 1 : rnd(S) < 0.7 ? 2 : 3;
  // different homelands come for different reasons (unless the setup fixes the story)
  const homes = [], used = new Set();
  for (let i = 0; i < nh; i++) { let o = pick(); for (let t = 0; t < 6 && used.has(o) && !(setup && ORIGINS[setup.settlers]); t++) o = pick(); used.add(o); homes.push(makeHomeland(S, o)); }
  S.setupUsed = { settlers: setup && setup.settlers || 'auto', homelands: nh };
  const boats = []; for (let k = 0; k < 5; k++) boats.push(homes[k % nh]);
  return boats;
}
// a boat lands: who is aboard, what they bring, their culture and their first memory
function settleBoat(S, g, band, home, ev) {
  const o = ORIGINS[home.origin];
  for (const a of band) {
    a.name = mkNameIn(S, home.syl);
    for (const t in o.traits) a[t] = clamp(a[t] + o.traits[t], t === 'skill' ? 0.15 : 0, 1);
    for (const j in o.xp) if (rnd(S) < 0.6) a.xp[j] = (a.xp[j] || 0) + o.xp[j];
    a.bio[0][2] = `Приплывает на остров: ${o.story}. Родина — ${home.name}, ${homeShore(home).name}`;
    a.homeland = home.id;
  }
  if (!g) return;
  const n = band.length;
  g.treasury = n * o.food; g.goats = o.goats; g.tools = (g.tools || 0) + o.tools * n / 4; if (o.cloth) g.cloth = (g.cloth || 0) + o.cloth; if (o.fboats) g.fboats = (g.fboats || 0) + o.fboats;
  landedLivestock(S, g, band, o.animals, ev);
  g.origin = home.origin; g.homeland = home.id;
  // the homeland's culture: the first boat from it sets the template, the rest share it
  if (!home.cult) { const c = newCulture(S, g); Object.assign(c, o.cult); c.syl = home.syl; for (const k in o.cult) c.from[k] = { how: 'homeland', from: home.name, t: S.tick }; home.cult = c; }
  g.cult = Object.assign({}, home.cult, { from: Object.assign({}, home.cult.from) });
  for (const k of CULT_KEYS) if (!g.cult.from[k] || g.cult.from[k].how === 'own') g.cult.from[k] = { how: 'homeland', from: home.name, t: S.tick };
  // exiles bring their faith; it has no shrine yet
  // every homeland brings its faith (В1); the exiles' is zealous and taught, the others' takes its character from the band
  if (!home.faith) {
    S.faiths = S.faiths || {}; const id = 'f' + (Object.keys(S.faiths).length + 1);
    S.faiths[id] = Object.assign({ name: `${o.faith ? 'вера изгнанников' : 'вера предков'} с родины ${home.name}`, base: 'культ Предков', hue: (g.hue + 180) % 360, founded: S.tick, by: g.id, usury: o.faith ? 'ban' : hash01(home.id * 11) < 0.4 ? 'ban' : 'ok', homeland: home.id },
      o.faith ? { zeal: 'zealous', stance: 'reserved', mode: 'doctrine' } : home.origin === 'refugees' ? Object.assign(faithCharacter(S, g, S._a.get(g.leader)), { stance: hash01(home.id * 3) < 0.6 ? 'hostile' : 'reserved', mode: 'rites' }) : faithCharacter(S, g, S._a.get(g.leader)));
    home.faith = id;
  }
  if (home.faith) villageConvert(S, g, home.faith);
  remember(S, g, { ev: ev.id, kind: 'origin', tone: o.memory.tone, w: o.memory.w, what: o.memory.what, hero: g.leader, how: 'landing', from: home.name, sub: 'crossing' });
  S.stats['origin_' + home.origin] = (S.stats['origin_' + home.origin] || 0) + 1;
}
// a later boat: refugees and traders keep coming, and sometimes kin of the first settlers follow them
function laterHomeland(S) {
  const hs = S.homelands || [];
  if (hs.length && rnd(S) < 0.4) return hs[Math.floor(rnd(S) * hs.length)];
  return makeHomeland(S, circleOrigin(S)); // ЛМ5: the shore in trouble sends its people
}

/* ---------- the camp, the scouts and the choice of a place (С3) ---------- */
// After landing the band camps on the shore. Its most able young people go inland for a few days, look around and come
// back with what they found; then the band chooses. Fishers want the sea, farmers fertile land by water, refugees a hill
// they can hold, a cautious leader neighbours, an ambitious one room. Unskilled scouts misjudge: the error is kept, and if
// the village fails later, the chronicle remembers who praised the place.
const NEUTRAL_PREFS = { shore: 0, fert: 1, hill: 0, far: 0, near: 0 };
function sitePrefs(S, g) { return (g && g.origin && ORIGINS[g.origin] && ORIGINS[g.origin].prefs) || NEUTRAL_PREFS; }
// the worth of a site for this band: the old reckoning (fertile land, forest, water, neighbours, distance) and what these
// people want; returns the parts too, for the chronicle
function siteWorth(S, g, x, y, o) {
  const c = cellAt(x, y), tt = S.ter[c];
  if (tt === 'w' || tt === 'h' || tt === 's' || tt === 'b' || riverDist(S, x, y) < 45 || settlementForestBlocked(S, g, c)) return null;
  let fert = 0, forest = 0, water = 0, coast = 0, hill = 0;
  const ci = c % N, cj = Math.floor(c / N);
  for (let dj = -6; dj <= 6; dj++) for (let di = -6; di <= 6; di++) {
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue;
    const q = S.ter[j * N + i], dd = di * di + dj * dj;
    if (dd <= 25 && q === 'r' && !S.occ[j * N + i]) fert++; if (dd <= 36 && q === 'f') forest++; if (dd <= 9 && q === 'w') water++;
    if (dd <= 16 && (q === 'b' || q === 's')) coast = 1; if (dd <= 9 && q === 'h') hill = 1;
  }
  let near = 1e9; for (const h of S.groups) if (h !== g && h.home) near = Math.min(near, Math.hypot(h.home.x - x, h.home.y - y));
  let wd = riverDist(S, x, y) - 22; for (const sp of S.springs || []) wd = Math.min(wd, Math.hypot(sp.x - x, sp.y - y));
  const P = sitePrefs(S, g), L = g && S._a.get(g.leader);
  const base = (dreadAt(S, x, y, 110) ? -60 : 0) + fert * 1.6 + Math.min(forest, 20) * 0.8 + (water ? 8 : 0) - (near < 170 ? 40 : near < 260 ? 10 : 0) - Math.hypot(x - o.x, y - o.y) / 40 - Math.max(0, wd - 60) / 12;
  const want = (P.fert - 1) * fert * 1.6 + P.shore * 10 * coast + P.hill * 8 * hill + P.far * clamp((near - 260) / 100, 0, 2) * 4 + P.near * (near < 320 ? 6 : 0)
    + (L && L.ambition > 0.6 ? clamp((near - 260) / 100, 0, 2) * 2 : 0) + (L && L.coop > 0.6 && near < 320 ? 2 : 0);
  return { v: base + want, fert, forest, water, near, coast, hill, wd };
}
// the camp on the shore, set when a band lands
function makeCamp(S, g, x, y) { if (g && !g.home) g.camp = { x, y, t: S.tick }; }
// every day: send the scouts, take their reports, choose
function campDay(S) {
  for (const g of S.groups) {
    if (!g.camp || g.home || g.dead) continue;
    const C = g.camp;
    if (!g.scouts && S.tick - C.t >= 1) {
      const mem = g.members.map(id => S._a.get(id)).filter(a => a && a.age >= 16 && a.age < 45 && a.id !== g.leader);
      const scouts = topBy(mem, a => a.skill + 0.5 * a.energy, Math.min(3, Math.max(1, Math.floor(mem.length / 3))));
      // where to look: a few promising directions inland, told apart
      const cand = [];
      for (let t = 0; t < 40 && cand.length < 12; t++) { const x = clamp(C.x + gauss(S) * 280, 40, 960), y = clamp(C.y + gauss(S) * 280, 40, 960), w = siteWorth(S, g, x, y, C); if (w && reach(S, C.x, C.y, x, y)) cand.push({ x, y, v: w.v + gauss(S) * 15 }); }
      cand.sort((a, b) => b.v - a.v);
      const picks = []; for (const p of cand) if (picks.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 120)) picks.push(p);
      g.scouts = []; g.finds = [];
      scouts.forEach((a, i) => { const p = picks[i]; if (!p) return; a.scout = { x: p.x, y: p.y, t0: S.tick, look: 0, back: false }; g.scouts.push(a.id); });
      if (g.scouts.length) { const first = !S.firstScout; S.firstScout = true; (first ? log : note)(S, 'scout', `${first ? 'Первые разведчики на острове: ' : ''}${scouts.filter(a => a.scout).map(a => a.name).join(', ')} уходят от стоянки «${g.name}» искать место для деревни`, C.x, C.y, g.hue, { first, who: scouts.filter(a => a.scout).map(a => a.id), gs: [g.id] }); }
      continue;
    }
    if (!g.scouts) continue;
    for (const id of g.scouts.slice()) {
      const a = S._a.get(id); if (!a || !a.scout) { g.scouts = g.scouts.filter(x => x !== id); continue; }
      const s = a.scout;
      if (!s.back) {
        if (Math.hypot(a.x - s.x, a.y - s.y) < 30 && !s.look) s.look = S.tick + 2;
        if ((s.look && S.tick >= s.look) || S.tick - s.t0 > 12) {
          const w = siteWorth(S, g, s.x, s.y, C) || { v: -99 };
          s.trueV = w.v; s.est = w.v + gauss(S) * (4 + 30 * (1 - a.skill)); s.parts = w; s.back = true; // the less able, the wider the error
        }
      } else if (Math.hypot(a.x - C.x, a.y - C.y) < 30 || S.tick - s.t0 > 25) {
        g.finds.push({ x: s.x, y: s.y, est: s.est, trueV: s.trueV, parts: s.parts, by: a.id, name: a.name, sex: a.sex });
        delete a.scout; g.scouts = g.scouts.filter(x => x !== id);
      }
    }
    if (!g.chosen && g.finds.length && (!g.scouts.length || S.tick - C.t > 30)) chooseSite(S, g);
  }
}
// the band weighs the scouts' reports; the leader's word and the band's wishes decide
function chooseSite(S, g) {
  const best = g.finds.slice().sort((a, b) => b.est - a.est)[0]; if (!best || best.est < -40) return;
  const o = g.origin && ORIGINS[g.origin], P = sitePrefs(S, g), w = best.parts || {};
  const why = [
    `${best.name}${g.finds.length > 1 ? `, ${best.sex === 'f' ? 'одна' : 'один'} из ${['', '', 'двух', 'трёх'][g.finds.length] || g.finds.length} разведчиков,` : ''} хвалит это место`,
    P.shore > 1 && w.coast ? (g.origin === 'fishers' ? 'рядом море: это рыбаки, без моря им не прожить' : 'рядом море и берег для лодок: торговцам нужна дорога по воде') : '',
    P.hill > 1 && w.hill ? 'рядом холм, с которого видно врага: это беглецы от войны' : '',
    P.fert > 1.2 && w.fert > 6 ? `много плодородной земли: колонисты привезли зерно` : '',
    P.far > 0.8 && w.near > 300 ? 'подальше от соседей: им нужен покой' : '',
    P.near > 0.5 && w.near < 320 ? 'поближе к соседям, с кем можно торговать' : ''
  ];
  g.chosen = { x: best.x, y: best.y }; g.chosenWhy = sent(why); g.scoutErr = best.est - best.trueV; g.scoutBy = best.name;
  S.stats.sitesChosen = (S.stats.sitesChosen || 0) + 1; if (g.scoutErr > 8) S.stats.scoutErrors = (S.stats.scoutErrors || 0) + 1;
  if (o) S.stats['site_' + g.origin] = (S.stats['site_' + g.origin] || 0) + 1;
}
// A later boat on an island that already has villages: a small band asks to stay in a village rather than raise its own
// (the way newcomers joined kin and countrymen, Anthony 1990 on migration streams). It goes where its own people,
// homeland or faith already live and where a generous leader takes it in; a big band, or one nobody takes, settles apart.
// Returns true if the band has joined a village.
function boatJoin(S, g) {
  const n = g.members.length;
  if (g.home || !g.origin || S.tick < 360 * 2 || n > 10 || (g.joinTried || 0) > S.tick) return false;
  g.joinTried = S.tick + 90;
  const L = S._a.get(g.leader), faith = L && L.faith;
  let best = null, bv = -1e9;
  for (const o of S.groups) {
    if (o === g || o.dead || !o.home || o.members.length < 6) continue;
    const d = Math.hypot(o.home.x - g.cx, o.home.y - g.cy); if (d > 520 || (o.thirst || 0) > 2) continue;
    if (o.room !== undefined && o.room < 0.25) continue;
    if (o.treasury < o.members.length * 2) continue;
    // exiles for their faith go only to those of their faith
    if (g.origin === 'exiles' && faith && o.faith !== faith) continue;
    const same = o.homeland === g.homeland ? 2 : 0, folk = o.people && L && peopleOfA(S, L) === o.people ? 1 : 0, kinFaith = faith && o.faith === faith ? 0.7 : 0;
    const v = same + folk + kinFaith + Math.min(4, o.treasury / o.members.length) * 0.3 - d / 180 - Math.max(0, o.members.length - 35) * 0.05;
    if (v > bv) { bv = v; best = o; }
  }
  if (!best || !reach(S, g.cx, g.cy, best.home.x, best.home.y)) return false;
  const HL = S._a.get(best.leader); if (!HL) return false;
  // a band of countrymen is taken in gladly; strangers less so; a big band would rather have its own
  const own = best.homeland === g.homeland;
  const p = (own ? 0.75 : 0.35 + 0.35 * HL.coop) * (n <= 7 ? 1 : 0.6) * (g.origin === 'colonists' ? 0.6 : 1);
  if (rnd(S) > p) return false;
  const why = sent([`на острове уже есть деревни, а их всего ${n}`, own ? `в «${best.name}» живут люди с той же родины` : faith && best.faith === faith ? 'там та же вера' : `${HL.name} ${fem(HL, 'готов', 'готова')} принять работников`, 'свою деревню поднимать долго и опасно']);
  const ev = log(S, 'merge', `Пришельцы с лодки (${n} ${pl(n, 'человек', 'человека', 'человек')}) остаются в «${best.name}»`, g.cx, g.cy, best.hue, { why, who: [L && L.id, HL.id].filter(Boolean), gs: [g.id, best.id] }).id;
  for (const m of g.members.map(id => S._a.get(id))) if (m) bio(S, m, 'move', `Просится в «${best.name}» и остаётся там`, ev);
  S.stats.boatJoined = (S.stats.boatJoined || 0) + 1;
  absorb(S, best, g, false);
  return true;
}
function newWorld(seed, params, setup) {
  const S = {
    seed, rng: seed | 0, tick: 0, minute: 0, nextId: 1, flashId: 1, hueI: 0,
    agents: [], groups: [], nodes: [], hostility: {}, alliances: [],
    events: [], flashes: [], drought: 0, kids: [], plague: null, ruins: [], occ: {},
    hist: { pop: [], groups: [], entropy: [], gini: [], big: [], gs: [], solo: [], pf: [], pw: [], ps: [], pt: [] }, arch: {},
    stats: { coups: 0, schisms: 0, conflicts: 0, merges: 0, reforms: 0, founded: 0, trades: 0, wars: 0, battles: 0, conquests: 0, revolts: 0, raids: 0 }, wars: [], truce: {}, warId: 1, price: { food: 1, wood: 1.5, stone: 2.5, tools: 6, iron: 8, ironTools: 10, salt: 3, pots: 1.5 }, routes: {},
    params: Object.assign({ scarcity: 0.5, inflow: 0.5, synergy: 0.5, memory: 0.5, ambition: 0.5, landPriv: 1, assembly: 1, coin: 1, usury: 1 }, params || {}), own: null, borders: {}
  };
  S.startParams = { ...S.params };
  index(S);
  chooseGeography(S, setup);
  S.wind = newWind(S);
  genTerrain(S);
  S.deposits = geology(S);
  forestInit(S);
  navInit(S);
  S.riverFish = riverFishInit(S);
  springsInit(S);
  let tries = 0;
  while (S.nodes.length < 16 && tries++ < 3000) {
    const x = 70 + rnd(S) * 860, y = 70 + rnd(S) * 860, t = S.ter[cellAt(x, y)];
    if (t === 'w' || t === 'h' || t === 's' || t === 'b') continue;
    if (S.nodes.every(n => Math.hypot(n.x - x, n.y - y) > 115)) S.nodes.push({ id: S.nextId++, x, y, amt: 40, cap: 55 + rnd(S) * 40 });
  }
  for (let t = 0; t < 600 && S.nodes.filter(n => n.kind === 'fish').length < 11; t++) {
    const c = Math.floor(rnd(S) * N * N); if (S.ter[c] !== 'b') continue; const x = (c % N) * CS + 10, y = ((c / N) | 0) * CS + 10;
    if (S.nodes.every(n => Math.hypot(n.x - x, n.y - y) > (n.kind === 'fish' ? 110 : 50))) S.nodes.push({ id: S.nextId++, x, y, amt: 50, cap: 60 + rnd(S) * 40, kind: 'fish' });
  }
  // Preserve the usual supply on long narrow coasts where random spots run out early.
  for (const [limit, terrain, kind] of [[16, 'gfrm', null], [11, 'b', 'fish']]) {
    let count = S.nodes.filter(n => kind ? n.kind === kind : !n.kind).length;
    for (; count < limit; count++) {
      let best = 0, site = null;
      for (let c = 0; c < N * N; c++) {
        if (!terrain.includes(S.ter[c])) continue;
        const x = (c % N) * CS + 10, y = ((c / N) | 0) * CS + 10;
        const spacing = Math.min(...S.nodes.map(n => Math.hypot(n.x - x, n.y - y)));
        if (spacing > best) { best = spacing; site = { x, y }; }
      }
      if (!site) break;
      S.nodes.push(kind ? { id: S.nextId++, ...site, amt: 50, cap: 60 + rnd(S) * 40, kind }
        : { id: S.nextId++, ...site, amt: 40, cap: 55 + rnd(S) * 40 });
    }
  }
  const water = S.river ? 'есть река и родники' : 'пресная вода из родников';
  log(S, 'genesis', `${ISLANDS[S.islandType]}. Дикие угодья: ${S.nodes.filter(n => n.kind !== 'fish').length}, рыбные места: ${S.nodes.filter(n => n.kind === 'fish').length}. На острове ${water}.`);
  oldTraces(S); // ЛМ4: the Shadow of the Former
  // the first boats land on the island; more arrive over the first decades
  S.boats = []; S.waves = [];
  // С2: the first boats, each with its homeland and its story (setup chooses them, or chance does)
  S.setup = setup || {};
  for (const home of firstBoats(S, S.setup)) landBoat(S, null, true, home);
  for (let k = 0; k < 8; k++) S.waves.push(Math.floor(360 * (1 + rnd(S) * 34)));
  S.waves.sort((a, b) => a - b);
  return S;
}

function spawn(S, kind, o = {}) {
  const P = S.params;
  const a = {
    id: S.nextId++, name: mkName(S), x: 0, y: 0, age: 18 + rnd(S) * 22, life: 52 + rnd(S) * 28,
    skill: clamp(0.55 + gauss(S) * 0.35, 0.15, 1), ambition: clamp(P.ambition + gauss(S) * 0.4, 0, 1),
    coop: clamp(0.5 + gauss(S) * 0.45, 0, 1), norm: clamp(0.5 + gauss(S) * 0.5, 0, 1),
    energy: 0.7 + rnd(S) * 0.2, wealth: 3, status: 1, group: null, boss: null, role: null,
    trust: {}, res: 0, eff: 0, born: kind, joined: S.tick, tnode: null, xp: {},
    sex: rnd(S) < 0.5 ? 'f' : 'm', spouse: null, mother: null, father: null, rep: 0, ref: 3, patron: null
  };
  if (kind === 'start') { a.x = 60 + rnd(S) * 880; a.y = 60 + rnd(S) * 880; }
  else if (kind === 'child') {
    const p = o.parent, q = o.mother && o.father ? (p === o.mother ? o.father : o.mother) : null, g = o.g || (p ? S._g.get(p.group) : null);
    const mix = k => p ? (q ? (p[k] + q[k]) / 2 : p[k]) : 0.5;
    a.age = 15; a.wealth = 1; a.status = 0.5;
    a.skill = clamp(mix('skill') + gauss(S) * 0.25, 0.15, 1);
    a.ambition = clamp((mix('ambition') + P.ambition) / 2 + gauss(S) * 0.3, 0, 1);
    a.coop = clamp(mix('coop') + gauss(S) * 0.25, 0, 1);
    a.norm = clamp((g ? g.norm : mix('norm')) + gauss(S) * 0.15, 0, 1);
    a.x = (o.x !== undefined ? o.x : p.x) + gauss(S) * 20; a.y = (o.y !== undefined ? o.y : p.y) + gauss(S) * 20;
    a.mother = o.mother ? o.mother.id : null; a.father = o.father ? o.father.id : null; a.parent = p ? p.id : null;
    for (const par of [o.mother, o.father]) if (par) { a.trust[par.id] = 0.6; par.trust[a.id] = 0.5; }
    if (g && g.cult && g.cult.syl) a.name = mkNameIn(S, g.cult.syl); // С2: names in the sound of the homeland
  } else {
    const side = Math.floor(rnd(S) * 4), t = 40 + rnd(S) * 920;
    if (o.side !== undefined) { a.x = o.side === 0 ? 980 : 20; a.y = 300 + rnd(S) * 400; }
    else if (side < 2) { a.x = side ? 990 : 10; a.y = t; } else { a.x = t; a.y = side === 2 ? 10 : 990; }
    if (o.culture) Object.assign(a, o.culture(a));
  }
  // the line: a child takes the father's (the mother's when he is unknown); whoever lands or comes from outside founds one
  a.lin = kind === 'child' ? (o.lin || (o.father && linOf(S, o.father)) || (o.mother && linOf(S, o.mother)) || null) : null;
  if (!a.lin) newLin(S, a);
  S.agents.push(a); S._a.set(a.id, a); S._agentsById[a.id] = a;
  if (kind === 'child') { const g = (o.g && S._g.has(o.g.id) && !o.g.dead) ? o.g : o.parent ? S._g.get(o.parent.group) : null; if (g) { a.trust[g.leader] = (a.trust[g.leader] || 0) + 0.3; join(S, a, g, o.parent && o.parent.group === g.id ? o.parent.id : g.leader); } }
  return a;
}

function join(S, a, g, boss) {
  const pg = a.group;
  if (a.group) leave(S, a, 'move');
  if (pg && pg !== g.id && S.tick > 0) bio(S, a, 'move', `Переходит из «${groupName(S, pg)}» в «${g.name}»`);
  if (!S._g.has(g.id)) return;
  if (g.home && pg !== g.id && !within(a.x - g.home.x, a.y - g.home.y, pg ? 1 : 55)) a.relocation = true;
  a.group = g.id; a.boss = boss && S._a.has(boss) ? boss : g.leader; a.role = 'member';
  a.joined = S.tick; a.res *= 0.3; g.members.push(a.id); herdJoin(g, a);
}

function leave(S, a, why) {
  delete a.relocation;
  delete a.escape;
  a.car = null; a.war = null; a.load = 0; a.haul = false; a.lk = null;
  const g = S._g.get(a.group);
  if (g && g.land === 'private') {
    // Б1: under a sharing custom the fields are split among the grown children, otherwise the eldest takes them
    const hs = fieldHeirs(S, g, a); let i = 0;
    for (const f of g.fields) if (f.owner === a.id) f.owner = hs.length ? hs[i++ % hs.length].id : (g.leader !== a.id ? g.leader : null);
    if (hs.length > 1 && i > 1) yardStats(S).split++;
  }
  herdLeave(g, a); // Б2: the cattle goes with its owner
  a.group = null; a.boss = null; a.role = null;
  if (!g) return;
  g.members = g.members.filter(id => id !== a.id);
  for (const id of g.members) { const m = S._a.get(id); if (m.boss === a.id) m.boss = g.leader; }
  if (g.leader === a.id) succession(S, g, why, a);
  else if (g.members.length < 2) dissolve(S, g);
}

function dissolve(S, g, silent) {
  if (g.dead) return;
  g.dead = true;
  // Л4: a village gone leaves its coppice and orchards to the land
  for (const k of g.coppice || []) S.occ[k.c] = 0; for (const o of g.orchards || []) S.occ[o.c] = 0; g.coppice = null; g.orchards = null;
  if (S.arch && S.arch[g.id]) S.arch[g.id].end = S.tick;
  if (g.home) {
    S.ruins = S.ruins || [];
    S.ruins.push({ name: g.name, t: S.tick, x: g.home.x, y: g.home.y, houses: g.houses.concat([g.workshop, g.granary].filter(Boolean)).map(({ x, y, angle, footprint, entrance, frontage, earth, built, kind }) => ({ x, y, angle, footprint, entrance, frontage, earth, built, ...(kind && kind !== 'workshop' && kind !== 'granary' ? { kind } : {}), rotted: true, ruinT: S.tick, ruin: 'left' }) /* no undefined keys: a reload would reorder them; a house left behind falls in, it is not burnt */), fields: g.fields.map(f => ({ x: f.x, y: f.y, ...(f.strip ? { strip: f.strip } : {}) })), plan: g.plan || null, town: g.town ? JSON.parse(JSON.stringify({ ...g.town, elder: null })) : null, fortifications: g.fortifications });
    if (g.fortifications?.length) S.wallV = (S.wallV || 0) + 1;
    if (S.ruins.length > 14) S.ruins.shift();
    for (const f of g.fields) { delete S.occ[f.c]; abandonForestPlot(S, f.c); }
    for (const h of g.houses) abandonForestPlot(S, cellAt(h.x, h.y));
    if (S.own) for (let c = 0; c < S.own.length; c++) if (S.own[c] === g.id) S.own[c] = 0;
    if (g.site && g.site.c !== undefined) { delete S.occ[g.site.c]; abandonForestPlot(S, g.site.c); }
  }
  const share = g.treasury / Math.max(1, g.members.length);
  for (const id of g.members) { const m = S._a.get(id); if (m) { m.group = null; m.boss = null; m.role = null; m.wealth += share; } }
  g.members = [];
  S.groups = S.groups.filter(x => x !== g); S._g.delete(g.id); S._groupsById[g.id] = undefined;
  S.alliances = S.alliances.filter(al => al.a !== g.id && al.b !== g.id);
  for (const k of Object.keys(S.hostility)) { const [p, q] = k.split('|'); if (+p === g.id || +q === g.id) delete S.hostility[k]; }
  if (!silent && S.tick - g.founded > 360) log(S, 'collapse', `«${g.name}» распадается спустя ${yrs(Math.round((S.tick - g.founded) / 360))}`, g.cx, g.cy, g.hue, { why: 'В деревне осталось меньше двух человек: остальные ушли, умерли или перебежали к соседям.', gs: [g.id] });
}

function createGroup(S, L, others, parent) {
  const eg = L.norm > 0.5;
  const hue = (S.hueI * 137.508 + 15) % 360; S.hueI++;
  const g = {
    id: S.nextId++, name: `${pick(S, eg ? T_EG : T_HI)} ${L.name}`, hue, leader: L.id, founder: L.name, founded: S.tick,
    members: [], treasury: 0, norm: L.norm, take: clamp(0.06 + 0.32 * L.ambition * (1 - 0.6 * L.norm), 0.04, 0.4),
    bureau: 0, entropy: 0, depth: 1, maxDepth: 1, cx: L.x, cy: L.y, target: null, cool: 0, gen: 1, legit: 0.7, pay: 1, avoid: {},
    home: null, houses: [], builds: [], fields: [], wood: 0, site: null, woodCell: null, stone: 0, tools: 0, stoneCell: null, walls: false, lord: null, raided: -1e9, faith: null, dynasty: false, dynName: null, dynGen: 0, code: null, trauma: 0, trades: 0, warsWon: 0, warsLost: 0, reforms: 0, rhist: [], rtype: null, since: S.tick, terr: 0, land: 'common', gov: 'chief', coupCount: 0, bcells: []
  };
  initBuildings(g);
  initCrafts(g);
  S.groups.push(g); S._g.set(g.id, g); S._groupsById[g.id] = g; S.stats.founded++;
  S.arch = S.arch || {};
  S.arch[g.id] = { name: g.name, hue, founded: S.tick, end: null, parent: parent || null, into: null };
  // those who split off take their share of the stores, tools and goats (at most half)
  const P = parent && S._g.get(parent);
  if (P && P.members.length) {
    const fr = Math.min(0.5, (others.length + 1) / P.members.length);
    transferTools(P, g, P.tools * fr);
    transferCraftStocks(P, g, fr);
    for (const k of ['treasury', 'wood', 'stone']) { const v = (P[k] || 0) * fr; P[k] = (P[k] || 0) - v; g[k] = (g[k] || 0) + v; }
    // Б2: people take their own cattle with them (join); of the common herd the new village takes its share
    const pool = P.herdInit ? Math.max(0, P.herdC || 0) : P.goats || 0;
    if (pool > 3) { const k = Math.floor(pool * fr); P.goats -= k; if (P.herdInit) P.herdC -= k; g.goats = (g.goats || 0) + k; }
  }
  const prevG = L.group;
  if (L.group) leave(S, L, 'move');
  L.group = g.id; L.role = 'leader'; L.boss = null; L.joined = S.tick; L.res = 0; g.members.push(L.id); herdJoin(g, L);
  g.foundLin = linOf(S, L); // the first-comers' line: the village's senior line (precedence, Fox & Sather 1996)
  if (S.tick > 0 && others.length >= 2) { L.bioL = g.id; bio(S, L, parent ? 'schism' : 'found', parent ? `Уходит из «${groupName(S, parent)}» и основывает «${g.name}», за ${L.sex === 'f' ? 'ней' : 'ним'} идут ${others.length}` : `Основывает «${g.name}»`); }
  for (const o of others) { if (o.id !== L.id && S._a.has(o.id)) join(S, o, g, L.id); }
  pickTarget(S, g);
  return g;
}

function setLeader(S, g, W) {
  const old = S._a.get(g.leader);
  if (old && old.group === g.id) { old.role = 'member'; old.boss = W.id; }
  g.leader = W.id; W.role = 'leader'; W.boss = null; g.since = S.tick;
  if ((!W.bioL || W.bioL !== g.id) && g.members.length >= 5) { W.bioL = g.id; bio(S, W, 'leader', `Становится вождём «${g.name}»${old && old !== W ? ` вместо ${nameCase(old, 'genitive')}` : ''}`); }
  g.norm = g.norm * 0.6 + W.norm * 0.4;
  for (const id of g.members) { const m = S._a.get(id); if (m.id !== W.id && (m.boss === null || !S._a.has(m.boss))) m.boss = W.id; }
  restructure(S, g);
}

const VERB = { death: 'уходит из жизни', burnout: 'истощается и уходит', move: 'покидает деревню', vanish: 'внезапно исчезает', war: 'погибает в бою' };
function succession(S, g, why, old) {
  if (g.members.length < 2) { dissolve(S, g); return; }
  const mem = g.members.map(id => S._a.get(id));
  if (g.dynasty) {
    // a grown child first, else the eldest of the ruling line (a brother, a nephew): the patrilineal heir of the ethnographies
    const h = linHeir(S, g, old);
    if (h) {
      const W = h.W, child = h.how === 'child'; W.bioL = g.id;
      bio(S, W, 'heir', child ? `По праву рождения наследует власть ${old.sex === 'f' ? 'матери' : 'отца'} ${nameCase(old, 'genitive')} в «${g.name}»` : `Как старший в роду ${g.dynName || clanName(S, linOf(S, W), true)} наследует власть ${nameCase(old, 'genitive')} в «${g.name}»`);
      g.leader = -1; setLeader(S, g, W); g.gen++; g.dynGen++; g.legit = clamp(0.8 - 0.1 * (g.dynGen - 1) + (ancestorMound(S, g, g.dynLin) ? 0.1 : 0) + (mythAncestor(S, g, g.dynLin) ? 0.1 : 0) + (cultLine(S, g, g.dynLin) ? 0.1 : 0), 0.35, 1); // each generation inherits less of the founder's standing g.linN = (g.linN || 1) + 1; g.linId = linOf(S, W);
      const weak = W.skill < 0.45;
      const sev = log(S, 'succession', `${old.name} ${VERB[why] || 'уходит'}. ${child ? 'По праву рождения' : 'По праву рода'} «${g.name}» наследует ${W.name}, ${g.dynGen}-е поколение династии ${g.dynName}`, W.x, W.y, g.hue, { why: sent(['в деревне власть наследуется, поэтому выборов нет', child ? `${W.name} — старший ${fem(W, 'сын', 'дочь')} ${nameCase(old, 'genitive')}` : `своих детей у ${nameCase(old, 'genitive')} в деревне нет, и власть переходит к старшему в роду`, `наследнику ${Math.floor(W.age)} лет`, weak ? `способности средние (навык ${P0(W.skill)}): сильные соперники могут не смириться` : `навык ${P0(W.skill)}`]), who: [W.id, old.id], gs: [g.id] });
      refLast(S, W, 'heir', sev.id); powerEvent(S, g, sev.id);
      return;
    }
  }
  const pw = m => m.status * (0.5 + m.ambition) * (m.job === 'pray' ? priestWeight(S, g) : 1); // В1: the priest's weight by the zeal of the faith
  const cands = mem.filter(m => !unfree(m)).sort((a, b) => pw(b) - pw(a)).slice(0, 3); // Б6: captives and thralls cannot rule
  // the dead leader's heir always stands: his eldest grown child, else the eldest of his line (the big man's son, Sahlins)
  const hc = old && (mem.filter(m => (m.father === old.id || m.mother === old.id) && m.age >= 18).sort((a, b) => b.age - a.age)[0] || mem.filter(m => m !== old && m.age >= 25 && linOf(S, m) === linOf(S, old)).sort((a, b) => b.age - a.age)[0]);
  if (hc && !cands.includes(hc)) cands.push(hc);
  const votes = new Map(cands.map(c => [c.id, 0]));
  const backers = new Map(cands.map(c => [c.id, []]));
  for (const m of mem) {
    let best = cands[0], bv = -9;
    for (const c of cands) { const v = priestVote(S, g, m, c) + (c.id === m.id ? 0.4 : (m.trust[c.id] || 0)) + c.status * 0.01 + 0.25 * (c.rep || 0) + (kin(m, c) ? 0.3 : 0) + linPull(S, m, c) + (linOf(S, c) === g.foundLin ? 0.15 : 0) + (m.patron === c.id ? 0.4 : 0) + (c === hc ? 0.15 + 0.3 * (g.legit || 0.5) : 0) - (tyrantLine(S, g, c) ? 0.25 : 0) + 0.5 * bondW(m, c); if (v > bv) { bv = v; best = c; } }
    votes.set(best.id, votes.get(best.id) + (m.age > 55 ? 1.5 : 1));
    if (m !== best) backers.get(best.id).push(m);
  }
  const ranked = cands.slice().sort((a, b) => votes.get(b.id) - votes.get(a.id));
  const W = ranked[0], share = votes.get(W.id) / mem.length;
  g.leader = -1; setLeader(S, g, W); g.gen++; g.legit = clamp(share, 0.2, 1);
  if (W.job === 'pray') { W.wasPriest = true; g.priestRule = true; } else g.priestRule = false;
  if (g.dynasty) { g.dynasty = false; g.dynName = null; if (g.gov === 'monarch') g.gov = 'chief'; }
  const lead = `${old.name} ${VERB[why] || 'уходит'}`;
  const R = ranked[1];
  if (R && share < 0.5 && R.ambition > 0.5 && mem.length >= 6) {
    const sup = mem.filter(m => m !== W && m !== R && (m.trust[R.id] || 0) + linPull(S, m, R) > (m.trust[W.id] || 0) + linPull(S, m, W));
    if (sup.length >= 4 && rnd(S) < Math.min(1, 0.2 + fissionP(S, g))) {
      const ng = createGroup(S, R, sup, g.id);
      S.hostility[key(g.id, ng.id)] = 0.7; S.stats.schisms++;
      log(S, 'crisis', `${lead}. Кризис преемственности в «${g.name}»: власть берёт ${W.name}, а ${R.name} уводит ${sup.length} ${one(sup.length) ? 'сторонника' : 'сторонников'} в «${ng.name}»`, W.x, W.y, g.hue, { why: sent([`${W.name} получает только ${P0(share)} голосов`, `${R.name} ${word('ambition', R.ambition, R)} и не признаёт итог`, `за ${nameCase(R, 'accusative')} уходят ${sidesTxt(S, sup)}`, `за ${nameCase(W, 'accusative')} остаются ${sidesTxt(S, backers.get(W.id))}`]), who: [W.id, R.id, ...sup.map(m => m.id)], gs: [g.id, ng.id], sides: 1 }); if (!ng.powerEv) powerEvent(S, ng, S.events[0].id);
      return;
    }
  }
  const sev = log(S, 'succession', `${lead}. «${g.name}» возглавляет ${W.name}${g.gen > 2 ? `, ${g.gen}-й вождь со дня основания деревни` : ''}`, W.x, W.y, g.hue, { why: sent([`${W.name} набирает ${P0(share)} голосов`, backers.get(W.id).length ? `за ${fem(W, 'него', 'неё')} ${sidesTxt(S, backers.get(W.id))}` : '', R && backers.get(R.id).length ? `за ${nameCase(R, 'accusative')} — ${sidesTxt(S, backers.get(R.id))}` : '', share > 0.6 ? 'деревня за него почти единодушно' : share < 0.4 ? 'большинство голосовало за других, и недовольство может вырасти' : '']), who: [W.id], gs: [g.id], sides: 1 });
  powerEvent(S, g, sev.id);
  linSuccession(S, g, W, old, sev.id);
  if (R && R !== W) powerLost(S, R, g, W, sev.id);
}

function restructure(S, g) {
  const L = S._a.get(g.leader); if (!L) return;
  const span = 4 + Math.round(L.coop * 3) + (g.cool > S.tick ? 2 : 0);
  const rest = g.members.filter(id => id !== L.id).map(id => S._a.get(id)).sort((a, b) => b.status - a.status);
  for (const m of rest) m.role = 'member';
  let layer = [L], depth = 1, i = 0;
  const load = new Map();
  while (i < rest.length) {
    const chunk = rest.slice(i, i + layer.length * span); i += chunk.length;
    for (const m of chunk) {
      let best = null, bv = -9;
      for (const b of layer) { if ((load.get(b.id) || 0) >= span) continue; const v = m.trust[b.id] || 0; if (v > bv) { bv = v; best = b; } }
      m.boss = best.id; load.set(best.id, (load.get(best.id) || 0) + 1);
    }
    for (const b of layer) if (b !== L && load.get(b.id)) b.role = 'lt';
    layer = chunk; depth++;
  }
  g.depth = depth;
  if (depth > g.maxDepth) {
    g.maxDepth = depth;
    if (depth === 3) log(S, 'milestone', `В «${g.name}» у вождя появляются помощники: ${g.members.length} человек одному уже не управить`, L.x, L.y, g.hue, { why: `Сам ${L.name} может присмотреть лишь за ${span} людьми, поэтому самые влиятельные становятся старшими над остальными. Чем больше ступеней власти, тем труднее деревне договориться.`, who: [L.id], gs: [g.id] });
    if (depth === 4) log(S, 'milestone', `В «${g.name}» власть идёт уже через четыре ступени`, L.x, L.y, g.hue, { why: `Деревня выросла до ${g.members.length} человек. Слово вождя доходит до рядовых через троих старших и по пути искажается.`, who: [L.id], gs: [g.id] });
  }
}

function pickTarget(S, g) {
  let best = null, bv = -1;
  for (const n of S.nodes) {
    const o = g.home || { x: g.cx, y: g.cy };
    let v = (n.amt + 5) / (1 + Math.hypot(n.x - o.x, n.y - o.y) / 110);
    if ((g.avoid[n.id] || 0) > S.tick) v *= 0.15;
    if (!usable(S, cellAt(n.x, n.y), g)) v *= 0.25;
    if (n.id === g.target) v *= 1.8;
    if (!reach(S, o.x, o.y, n.x, n.y)) v *= 0.05;
    v /= 1 + 0.3 * S.groups.filter(o => o !== g && o.target === n.id).length;
    if (v > bv) { bv = v; best = n; }
  }
  g.target = best ? best.id : null;
}

const N = 50, CS = 20;
const ISLANDS = Object.freeze({
  large: 'Большой остров', isthmus: 'Два холма с перешейком', ridge: 'Длинный хребет',
  springs: 'Остров на родниках', wooded: 'Лесистый остров', rocky: 'Каменистый остров',
  marsh: 'Болотистый остров', bays: 'Хребет и две бухты'
});
// The new profile is an explicit start; old seed links keep their geography.
const RANDOM_ISLANDS = Object.keys(ISLANDS).filter(type => type !== 'bays');
const CLIMATES = Object.freeze({
  temperate: 'Обычный климат', north: 'Северный климат', south: 'Сухой южный климат'
});
const cellAt = (x, y) => clamp(y / CS | 0, 0, N - 1) * N + clamp(x / CS | 0, 0, N - 1);

function seasonOf(t, climate) {
  const day = t % 360;
  if (climate === 'north') {
    if (day < 114 || day >= 348) return 0;
    return day < 181 ? 1 : day < 260 ? 2 : 3;
  }
  return Math.floor(day / 90);
}

function chooseGeography(S, setup) {
  // Draw both defaults even when the user supplies both settings.
  const geography = { rng: (S.seed ^ 0x47cd83f1) | 0 };
  const island = pick(geography, RANDOM_ISLANDS);
  const climate = pick(geography, Object.keys(CLIMATES));
  S.islandType = Object.hasOwn(ISLANDS, setup?.island) ? setup.island : island;
  S.climate = Object.hasOwn(CLIMATES, setup?.climate) ? setup.climate : climate;
}

function genTerrain(S) {
  const grid = () => Array.from({ length: 64 }, () => rnd(S));
  const E1 = grid(), E2 = grid(), M1 = grid();
  const sm = t => t * t * (3 - 2 * t);
  const vn = (A, u, v, f) => {
    const gx = u * f, gy = v * f, ix = Math.floor(gx), iy = Math.floor(gy);
    const fx = sm(gx - ix), fy = sm(gy - iy);
    const at = (i, j) => A[(j % 8) * 8 + (i % 8)];
    const a = at(ix, iy), b = at(ix + 1, iy), c = at(ix, iy + 1), d = at(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const phase = [rnd(S) * 6.28, rnd(S) * 6.28, rnd(S) * 6.28];
  const amplitude = [24 + rnd(S) * 27, 15 + rnd(S) * 18, 9 + rnd(S) * 12];
  const cx = 500 + gauss(S) * 15, cy = 500 + gauss(S) * 15;
  const angle = rnd(S) * Math.PI, cos = Math.cos(angle), sin = Math.sin(angle);
  const type = S.islandType;
  S.isle = { x: cx, y: cy };

  function coast(x, y) {
    if (Math.min(x, y, 1000 - x, 1000 - y) < 40) return -100;
    const dx = x - cx, dy = y - cy, a = Math.atan2(dy, dx);
    const u = dx * cos + dy * sin, v = dy * cos - dx * sin;
    if (type === 'bays') {
      return twoBayShore(dx, dy) + (vn(E2, x / 1000, y / 1000, 7) - 0.5) * 40
        + Math.sin(5 * a + phase[1]) * 9;
    }
    let land, neck = -Infinity;
    if (type === 'isthmus') {
      const left = 238 * (1 - Math.hypot((u + 206) / 238, v / 256));
      const right = 238 * (1 - Math.hypot((u - 206) / 238, v / 226));
      neck = Math.min(45 - Math.abs(v), 135 - Math.abs(u));
      land = Math.max(left, right);
    } else if (type === 'ridge') {
      land = 290 * (1 - Math.hypot(u / 444, v / 286));
    } else {
      land = 428 - Math.hypot(dx, dy);
    }
    // Broad headlands and bays break the shared oval; the isthmus keeps its low neck.
    const headland = Math.cos(a - phase[1]), bay = Math.cos(a - phase[2]);
    const lobes = (type === 'isthmus' ? 0.3 : 1) *
      (64 * Math.max(0, headland) ** 8 - 81 * Math.max(0, bay) ** 9 + 8);
    const coastNoise = amplitude[0] * Math.sin(2 * a + phase[0]) * (type === 'isthmus' ? 0.35 : 1)
      + amplitude[1] * Math.sin(3 * a + phase[1]) + amplitude[2] * Math.sin(5 * a + phase[2])
      + (vn(E2, x / 1000, y / 1000, 6) - 0.5) * 34;
    return Math.max(land + lobes + coastNoise, neck);
  }

  const pts = type === 'springs' ? null : [];
  let source = cy - (type === 'bays' ? 169 : 110) - rnd(S) * 55;
  if (pts) {
    const valley = type === 'bays' ? y => cx + twoBayRiver(y - cy, phase[0]) : null;
    let x = valley ? valley(source) : cx + gauss(S) * 45, dx = 0, started = false, ended = false;
    // A bay can reach inland beside the isthmus. Start the stream away from the shoreline.
    const inlandStart = (xx, y) => [0, 20, 40, 60, 80, 100].every(d => coast(xx, y + d) >= 30);
    if (!valley && !inlandStart(x, source)) {
      let best = Infinity, bestX = x, bestY = source;
      for (let y = Math.ceil(source / CS) * CS; y < cy + 80; y += CS) {
        for (let xx = 80; xx <= 920; xx += CS) {
          const distance = Math.hypot(xx - x, y - source);
          if (distance >= best || !inlandStart(xx, y)) continue;
          best = distance; bestX = xx; bestY = y;
        }
      }
      x = bestX; source = bestY;
    }
    for (let y = -20; y <= 1020; y += CS) {
      if (ended || y < source) { pts.push([-10000, y]); continue; }
      if (valley) {
        // Keep the first continuous reach on land if this seed cuts deeper into the coast.
        if (!started && coast(valley(y), y) < 20) { pts.push([-10000, y]); continue; }
        x = valley(y);
      } else {
        dx = clamp(dx * 0.78 + gauss(S) * 14, -10, 10);
        if (y < source + 80 && coast(x + dx, y + CS) < 20) dx = 0;
        x += dx;
      }
      pts.push([Math.round(x), y]);
      started = true;
      ended = coast(valley ? valley(y + CS) : x, y + CS) < 0;
    }
  }
  S.river = pts;
  S.riverSrc = pts ? source : null;

  const tiles = [], wood = [], relief = [];
  const hillLevel = type === 'rocky' ? 0.59 : 0.66;
  const forestLevel = type === 'wooded' ? 0.45 : type === 'rocky' ? 0.61 : 0.57;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * CS + CS / 2, y = j * CS + CS / 2, u = i / N, v = j / N;
    const inland = coast(x, y), mo = vn(M1, u, v, 4);
    const along = (x - cx) * cos + (y - cy) * sin;
    const across = (y - cy) * cos - (x - cx) * sin;
    const ridge = type === 'ridge' ? 0.16 * Math.exp(-((across / 105) ** 2))
      : type === 'isthmus' ? 0.13 * Math.exp(-(((Math.abs(along) - 206) / 125) ** 2) - (across / 137) ** 2) : 0;
    const el = type === 'bays' ? twoBayRelief(x - cx, y - cy, inland, vn(E1, u, v, 7))
      : vn(E1, u, v, 3) * 0.6 + vn(E2, u, v, 7) * 0.32
        + clamp(inland / 430, 0, 1) * 0.14 + ridge;
    const rx = pts?.[Math.round((y + CS) / CS)]?.[0] ?? -10000;
    const dr = Math.abs(x - rx);
    let tile = 'g';
    if (inland < 0) tile = 's';
    else if (dr < 15) tile = 'w';
    else if (el > hillLevel && dr > 50) tile = 'h';
    else if (type === 'marsh' && el < 0.55 && mo > 0.51) tile = 'm';
    else if (mo > forestLevel && dr > 45) tile = 'f';
    else if ((dr < 110 && el < 0.62) || el < 0.38) tile = 'r';
    relief.push(Math.round(el * 1000));
    tiles.push(tile);
    wood.push(tile === 'f' ? 60 : 0);
  }
  // Mouths and shallow coastal cells keep distinct terrain codes for boats and navigation.
  for (let c = 0; c < tiles.length; c++) {
    if (tiles[c] === 's' || tiles[c] === 'w') continue;
    if ([c - 1, c + 1, c - N, c + N].some(d => tiles[d] === 's')) {
      tiles[c] = 'b';
      wood[c] = 0;
    }
  }
  S.ter = tiles.join('');
  S.wood = wood;
  S.relief = relief;
}
/* ---------- feature geography: two southern bays, one watershed ---------- */

function twoBayShore(x, y) {
  const land = 390 * (1 - Math.hypot((x + 12) / 447, (y + 32) / 420));
  const westBay = Math.hypot((x + 204) / 1.04, (y - 303) / 1.11) - 145;
  const eastBay = Math.hypot((x - 195) / 1.15, (y - 290) / 1.06) - 132;
  return Math.min(land, westBay, eastBay);
}

function twoBayRiver(y, phase) {
  return 158 + Math.sin(y * 0.012 + phase) * 24 + Math.sin(y * 0.021) * 5;
}

function twoBayRelief(x, y, inland, texture) {
  const spine = x - (14 - y * 0.19 + Math.sin(y / 89) * 20);
  const ridge = Math.exp(-((spine / 102) ** 2));
  const north = Math.exp(-(((y + 170) / 132) ** 2));
  const south = Math.exp(-(((y - 101) / 126) ** 2));
  const pass = 1 - 0.72 * Math.exp(-(((y + 28) / 58) ** 2));
  const coast = clamp(inland / 155, 0, 1);
  const foothills = Math.exp(-((spine / 224) ** 2)) * 0.11;
  return 0.27 + coast * (0.08 + foothills + 0.50 * ridge * Math.max(north, south) * pass)
    + (texture - 0.5) * (0.08 + 0.05 * coast);
}
/* ---------- navigation: relief, river, fords, bridges, roads ---------- */
function navInit(S) {
  S.ford = {}; S.bridge = {}; S.wear = new Array(N * N).fill(0); S.road = new Array(N * N).fill(0); S.navV = 1; S.roadV = 0; S.frozen = false;
  trailsInit(S);
  for (const [lo, hi] of [[0.12, 0.3], [0.42, 0.58], [0.7, 0.88]]) {
    let best = -1, bw = 99;
    for (let t = 0; t < 12; t++) { const j = Math.floor((lo + (hi - lo) * rnd(S)) * N); let w = 0; for (let i = 0; i < N; i++) if (S.ter[j * N + i] === 'w') w++; if (w > 0 && w < bw) { bw = w; best = j; } }
    if (best >= 0) for (let i = 0; i < N; i++) if (S.ter[best * N + i] === 'w') S.ford[best * N + i] = 1;
  }
  // Short streams can fall between the three usual sampling bands.
  if (S.river && !Object.keys(S.ford).length) {
    const banks = /[bgfhrm]w{1,2}[bgfhrm]/g;
    for (let j = 0; j < N; j++) {
      const row = S.ter.slice(j * N, (j + 1) * N);
      const crossing = [...row.matchAll(banks)][0];
      if (!crossing) continue;
      for (let i = 1; i < crossing[0].length - 1; i++) S.ford[j * N + crossing.index + i] = 1;
      break;
    }
  }
}
function passCost(S, c) {
  const t = S.ter[c];
  if (t === 's') return 0;
  if (t === 'w') {
    if (S.bridge[c]) return 0.9;
    const passage = S.riverPassage || riverPassage(S.tick, S.climate, S.frozen);
    if (!S.ford[c] || passage === 'thinIce' || passage === 'flood') return 0;
    return passage === 'ice' ? 8 : 9;
  }
  let k = t === 'h' ? 3 : t === 'f' ? 1.8 : t === 'b' ? 1.2 : t === 'm' ? 1.65 : 1;
  const r = S.trailGuides[c]?.[2] || 0;
  k *= 1 - r;
  return k;
}
function riverPassage(tick, climate, frozen) {
  const day = tick % 360;
  if (frozen) {
    const thin = climate === 'north' ? day >= 352 || day < 4 || day >= 94 : day < 20 || day >= 70;
    return thin ? 'thinIce' : 'ice';
  }
  return day >= 90 && day < 150 ? 'flood' : 'ford';
}
function navigationCosts(S) {
  if (S._costs && S._costsVersion === S.navV) return S._costs;
  const costs = S._costs || (S._costs = new Float64Array(N * N));
  for (let c = 0; c < costs.length; c++) {
    costs[c] = passCost(S, c);
  }
  S._costsVersion = S.navV;
  return costs;
}
const WALK_DX = [-1, 0, 1, -1, 1, -1, 0, 1];
const WALK_DY = [-1, -1, -1, 0, 0, 1, 1, 1];
const WALK_OFFSET = WALK_DX.map((dx, i) => WALK_DY[i] * N + dx);

function walkingEdges(S, c, costs, walls, edges) {
  const cx = c % N, cy = (c / N) | 0, tiles = S.ter, relief = S.relief;
  const wet = tiles[c] === 'w', base = c * WALK_OFFSET.length;
  for (let i = 0; i < WALK_OFFSET.length; i++) {
    const slot = base + i, dx = WALK_DX[i], dy = WALK_DY[i];
    const nx = cx + dx, ny = cy + dy, nc = c + WALK_OFFSET[i];
    edges.cost[slot] = 0;
    if (nx < 0 || ny < 0 || nx >= N || ny >= N || !costs[nc]) continue;
    const nextWet = tiles[nc] === 'w';
    // a diagonal step does not cut the corner of an unfrozen river cell, a bridge's included: the walked line (walkingChord)
    // would clip the water there, and the route would break where the grid had let it through (Ф4)
    if (dx && dy && (!costs[c + dx] || !costs[nc - dx] ||
        (wet || nextWet) && (!S.frozen || S.bridge[c] || S.bridge[nc]) ||
        !S.frozen && (tiles[c + dx] === 'w' || tiles[nc - dx] === 'w'))) continue;
    // a river is crossed along a row only (a ford, a bridge deck): unfrozen water is not stepped into or out of from above
    // or below, as the walked line does not allow it either
    if (dy && !S.frozen && (wet || nextWet)) continue;
    if (walls[c] || walls[nc]) {
      const from = cellCenter(c), to = cellCenter(nc);
      if (wallBetween(walls, from, to) && !bestGate(S, from, to, costs, walls)) continue;
    }
    const length = dx && dy ? Math.SQRT2 : 1;
    const rise = relief && !wet && !nextWet ? (relief[nc] - relief[c]) / (45 * length) : 0;
    edges.cost[slot] = (costs[nc] + rise * rise) * length;
  }
  edges.ready[c] = 1;
}

const gridX = Uint8Array.from({ length: N * N }, (_, c) => c % N);
const gridY = Uint8Array.from({ length: N * N }, (_, c) => (c / N) | 0);
const walkHeuristic = Float64Array.from(gridX, (x, c) => {
  const y = gridY[c];
  return (Math.max(x, y) + 0.414 * Math.min(x, y)) * 0.5;
});
const SEARCH_LIMIT = 6000;

function aStar(S, c0, c1) {
  if (c0 === c1) return [c0];
  const costs = navigationCosts(S), walls = wallCells(S);
  if (!costs[c1]) return null;
  const NN = N * N;
  const edges = S._walkEdges || (S._walkEdges = {
    ready: new Uint8Array(NN), cost: new Float64Array(NN * WALK_OFFSET.length)
  });
  if (edges.nav !== S.navV || edges.wall !== S.wallV) {
    edges.ready.fill(0);
    edges.nav = S.navV;
    edges.wall = S.wallV;
  }
  const gS = S._gS || (S._gS = new Float64Array(NN)), from = S._from || (S._from = new Int32Array(NN)), seen = S._seen || (S._seen = new Int32Array(NN));
  S._stamp = (S._stamp || 0) + 1; const stamp = S._stamp;
  const tx = gridX[c1], ty = gridY[c1];
  const h = c => walkHeuristic[Math.abs(gridY[c] - ty) * N + Math.abs(gridX[c] - tx)];
  const heap = S._pathHeap || (S._pathHeap = new Int16Array(SEARCH_LIMIT * WALK_OFFSET.length + 1));
  const hf = S._pathPriorities || (S._pathPriorities = new Float64Array(heap.length));
  let size = 0;
  const push = (cell, priority) => {
    let i = size++;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (hf[parent] <= priority) break;
      heap[i] = heap[parent];
      hf[i] = hf[parent];
      i = parent;
    }
    heap[i] = cell;
    hf[i] = priority;
  };
  const pop = () => {
    const top = heap[0];
    const last = heap[--size], priority = hf[size];
    if (!size) return top;
    let i = 0;
    for (let child = 2 * i + 1; child < size; child = 2 * i + 1) {
      const right = child + 1;
      if (right < size && hf[right] < hf[child]) child = right;
      if (hf[child] >= priority) break;
      heap[i] = heap[child];
      hf[i] = hf[child];
      i = child;
    }
    heap[i] = last;
    hf[i] = priority;
    return top;
  };
  seen[c0] = stamp; gS[c0] = 0; from[c0] = -1; push(c0, h(c0));
  const closed = S._closed || (S._closed = new Int32Array(NN));
  let it = 0;
  while (size && it++ < SEARCH_LIMIT) {
    const c = pop(); if (closed[c] === stamp) continue; closed[c] = stamp;
    if (c === c1) { const out = []; for (let q = c; q !== -1; q = from[q]) out.push(q); return out.reverse(); }
    if (!edges.ready[c]) walkingEdges(S, c, costs, walls, edges);
    const base = c * WALK_OFFSET.length, cost = gS[c];
    for (let i = 0; i < WALK_OFFSET.length; i++) {
      const edge = edges.cost[base + i];
      if (!edge) continue;
      const nc = c + WALK_OFFSET[i], ng = cost + edge;
      if (seen[nc] !== stamp || ng < gS[nc]) {
        seen[nc] = stamp;
        gS[nc] = ng;
        from[nc] = c;
        push(nc, ng + h(nc));
      }
    }
  }
  return null;
}
function getPath(S, c0, c1) {
  if (!S._pc || S._pcv !== S.navV || S._pcWall !== S.wallV) {
    S._pc = new Map(); S._pcv = S.navV; S._pcWall = S.wallV;
  }
  const k = c0 * 2500 + c1;
  const cached = S._pc.get(k);
  if (cached !== undefined) return cached;
  const C = comps(S); if (!C[c1] || (C[c0] && C[c0] !== C[c1])) { S._pc.set(k, null); return null; }
  const p = aStar(S, c0, c1);
  if (S._pc.size > 6000) S._pc.clear();
  S._pc.set(k, p);
  return p;
}
function comps(S) {
  const key = S.navV + '|' + (S.frozen ? 1 : 0);
  if (S._comp && S._compK === key) return S._comp;
  const costs = navigationCosts(S);
  const C = S._comp || (S._comp = new Int32Array(N * N));
  C.fill(0);
  let id = 0;
  const stack = [];
  const visit = c => {
    if (!C[c] && costs[c]) { C[c] = id; stack.push(c); }
  };
  for (let c = 0; c < N * N; c++) {
    if (C[c] || !costs[c]) continue;
    id++;
    visit(c);
    while (stack.length) {
      const next = stack.pop(), x = next % N;
      if (x < N - 1) visit(next + 1);
      if (x > 0) visit(next - 1);
      if (next < N * (N - 1)) visit(next + N);
      if (next >= N) visit(next - N);
    }
  }
  S._compK = key;
  return C;
}
function reach(S, x0, y0, x1, y1) { const C = comps(S), a = C[cellAt(x0, y0)], b = C[cellAt(x1, y1)]; return !!a && a === b; }
function blocked(S, x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 9);
  for (let i = 1; i <= n; i++) { const c = cellAt(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n), t = S.ter[c]; if (t === 'h' || t === 's' || (t === 'w' && !S.bridge[c])) return true; }
  return false;
}
function drown(S, { a, crossing, loaded, atNight, activity, minute }) {
  if (!S._a.has(a.id)) return;
  const g = a.group && S._g.get(a.group);
  if (g) g.drowned = (g.drowned || 0) + 1;
  S.stats.drowned = (S.stats.drowned || 0) + 1;
  if (!S._beerDeaths?.has(a)) {
    const deaths = S.stats.riverDeaths ||= {};
    const key = [crossing, Number(loaded), Number(atNight), activity].join('/');
    deaths[key] = (deaths[key] || 0) + 1;
  }
  const first = !S.firstDrown, yr = Math.floor(S.tick / 360);
  if (first || (S.drownLog || 0) < yr - 3) {
    S.firstDrown = true; S.drownLog = yr;
    const ice = crossing === 'ice' || crossing === 'thinIce';
    const reason = ice ? 'лёд на переправе проломился' : crossing === 'flood' ? 'разлившаяся река сбила с ног' : 'на броде снесло течением';
    log(S, 'drown', `${a.name}${g ? ` из «${g.name}»` : ''} тонет, переходя реку ${ice ? 'по льду' : 'вброд'}`, a.x, a.y, g ? g.hue : 200,
      { first, minute, why: sent([reason, loaded ? 'тяжёлая ноша мешала выбраться' : '', g && !g.bridgeAt ? 'деревня задумается о мосте, если люди будут часто ходить на тот берег' : '']),
        who: [a.id], gs: g ? [g.id] : [] });
  }
  removeAgent(S, a, 'drown');
}
function toLand(S, a) {
  const c0 = cellAt(a.x, a.y); if (passCost(S, c0) && S.ter[c0] !== 'w') return;
  const ci = c0 % N, cj = (c0 / N) | 0;
  for (let r = 1; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = ci + dx, y = cj + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue;
    const q = y * N + x, t = S.ter[q]; if (t === 's' || t === 'w' || t === 'h') continue;
    a.x = x * CS + 10 + gauss(S) * 3; a.y = y * CS + 10 + gauss(S) * 3; return;
  }
}
function bridgeSpot(S, g) {
  const K = BUILD_KINDS.bridge, spans = [];
  for (let j = 0; j < N; j++) {
    const ws = []; for (let i = 0; i < N; i++) if (S.ter[j * N + i] === 'w') ws.push(j * N + i);
    if (!ws.length || ws.some(c => S.bridge[c])) continue;
    if (S.groups.some(o => o !== g && o.site?.kind === 'bridge' && o.site.cells.some(c => ws.includes(c)))) continue;
    const y = j * CS + 10, x = (ws[0] % N) * CS + 10, d = Math.hypot(x - g.home.x, y - g.home.y);
    if (d > 320) continue;
    let near = false; for (const c in S.bridge) if (Math.abs(((+c / N) | 0) - j) < 6) near = true;
    if (near) continue;
    const lo = ws[0] - 1, hi = ws[ws.length - 1] + 1;
    if (Math.floor(lo / N) !== j || Math.floor(hi / N) !== j || hi - lo !== ws.length + 1) continue;
    const bank = c => ({ x: (c % N) * CS + CS / 2, y });
    const approaches = [bank(lo), bank(hi)];
    if (approaches.some(p => !siteLand(S, p.x, p.y))) continue;
    if (![lo, hi].every(c => [c - N, c + N, c === lo ? c - 1 : c + 1].some(q =>
      q >= 0 && q < N * N && siteLand(S, (q % N) * CS + CS / 2, Math.floor(q / N) * CS + CS / 2)
    ))) continue;
    const here = g.home.x < x ? approaches[0] : approaches[1];
    if (!reach(S, g.home.x, g.home.y, here.x, here.y)) continue;
    const traffic = Math.min(S.wear[lo], S.wear[hi], 450) / 12;
    const ford = ws.some(c => S.ford[c]) ? 60 : 0;
    const v = -ws.length * 60 - d / 4 + (S.road[lo] + S.road[hi]) * 20 + ford + traffic;
    spans.push({ v, site: { kind: 'bridge', cells: ws, approaches, ...here, angle: 0, footprint: { width: dist(...approaches), depth: K.fp[1] }, prog: 0, need: K.need + ws.length * K.spanWork, wood: K.wood + ws.length * K.spanWood } });
  }
  // Ф4: the best span whose deck and banks are free; a span that would run into a house on the bank is passed over for
  // the next one up or down the river, not tried again and again while the village keeps wading
  spans.sort((a, b) => b.v - a.v);
  let taken = null;
  for (const { site } of spans) if (siteClear(S, g, site, taken ||= fpTaken(S))) return site;
  return null;
}
function planOf(S, g) {
  if (g.plan) { if (!g.plan.street) g.plan.street = streetFor(S, g); return g.plan; }
  let ang;
  if (riverDist(S, g.home.x, g.home.y) < 220) ang = Math.PI / 2 + gauss(S) * 0.25;
  else { const fc = nearestForest(S, g.home, g); ang = fc !== null ? Math.atan2(Math.floor(fc / N) * CS + 10 - g.home.y, (fc % N) * CS + 10 - g.home.x) : rnd(S) * Math.PI; }
  const approach = streetApproach(S, g);
  if (approach) ang = Math.atan2(approach.y - g.home.y, approach.x - g.home.x);
  g.plan = { ux: Math.cos(ang), uy: Math.sin(ang), k: 0, toward: approach?.toward };
  g.plan.street = streetFor(S, g);
  return g.plan;
}
function plotPos(g, k) {
  const street = g.plan.street;
  const side = k % 2 ? -1 : 1, row = (k >> 1) % 2 ? -1 : 1, slot = (k >> 2) + 1;
  const variation = ((g.id * 17 + k * 31) % 11) - 5;
  const frontage = alongStreet(g, row * (slot * 18 - 7) + variation);
  if (distanceToSegment(frontage, street.a, street.b) > 1) return null;
  const setback = 13 + ((g.id + k * 3) % 6);
  const angle = Math.atan2(g.plan.uy, g.plan.ux);
  const at = alongStreet(g, row * (slot * 18 - 7) + variation, side * setback);
  const entrance = { x: at.x + side * g.plan.uy * 5, y: at.y - side * g.plan.ux * 5 };
  return { ...at, angle, entrance, frontage };
}
function plotOk(S, g, p, radius = 6, highGround = false) {
  if (riverDist(S, p.x, p.y) < 24 || !streetClear(g, p, radius)) return false;
  for (const [dx, dy] of [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const x = p.x + dx * radius, y = p.y + dy * radius;
    if (!siteLand(S, x, y, highGround) || S.occ[cellAt(x, y)]) return false;
  }
  if (!reach(S, g.home.x, g.home.y, p.x, p.y)) return false;
  for (const h of g.houses) if (dist(h, p) < radius + 5) return false;
  for (const b of g.builds) if (pointBuilding(b) && b.state !== 'ruin' && dist(b, p) < radius + 8) return false;
  if (g.cemetery && dist(g.cemetery, p) < radius + 14) return false;
  return !g.fortifications?.some(w => w.segments.some(({ a, b }) => distanceToSegment(p, a, b) < radius + 2));
}

function riverDist(S, x, y) { const r = S.river; if (!r) return 1e9; const k = clamp(Math.round((y + 20) / 20), 0, r.length - 1); return Math.abs(x - r[k][0]); }
function dryRing(S, cx, cy, a0, r) {
  for (let t = 0; t < 12; t++) { const a = a0 + t * 0.52, x = clamp(cx + Math.cos(a) * r, 10, 990), y = clamp(cy + Math.sin(a) * r, 10, 990); if (riverDist(S, x, y) > 24 && S.ter[cellAt(x, y)] !== 's') return { x, y }; }
  return { x: clamp(cx + Math.cos(a0) * r, 10, 990), y: clamp(cy + Math.sin(a0) * r, 10, 990) };
}
function usable(S, c, g) { const o = S.own && S.own[c]; return !o || !g || o === g.id || allied(S, o, g.id) || g.lord === o || !!(g.cutRight && g.cutRight.o === o && g.cutRight.until > S.tick); } // Л3: a bought right to cut
// Geometry is stable for a search origin. Check the live stocks, rights and
// routes in distance order, with the original cell order breaking ties.
const forestSearches = new WeakMap();
const searchCellX = Array.from({ length: N * N }, (_, c) => (c % N) * CS + 10);
const searchCellY = Array.from({ length: N * N }, (_, c) => Math.floor(c / N) * CS + 10);
function nearestForest(S, p, g, fuel = false) {
  let search = forestSearches.get(p);
  if (!search || search.x !== p.x || search.y !== p.y) {
    const cells = [], distances = new Float64Array(N * N);
    for (let c = 0; c < S.wood.length; c++) {
      const distance = (searchCellX[c] - p.x) ** 2 + (searchCellY[c] - p.y) ** 2;
      if (distance < 420 ** 2) {
        cells.push(c);
        distances[c] = distance;
      }
    }
    cells.sort((a, b) => distances[a] - distances[b] || a - b);
    search = { x: p.x, y: p.y, cells };
    forestSearches.set(p, search);
  }
  for (const c of search.cells) {
    if (forestAvailable(S, c, fuel) <= 0.25) continue;
    if (S.occ[c] || !usable(S, c, g) || forestClosed(S, c, g) ||
        (g && !reach(S, p.x, p.y, searchCellX[c], searchCellY[c]))) continue;
    return c;
  }
  return null;
}
/* Active-walker traces. Length, width and location are in world coordinates.
   Ground is authoritative; the graph and legacy tiles are monthly views. */
const TRAIL_STEP = CS / 5, TRAIL_N = N * 5, TRAIL_SIZE = TRAIL_N ** 2;
const PATH_WEAR = 105, TRACK_WEAR = 320, ROAD_WEAR = 790, OLD_TRACE = 110, MAX_WEAR = 1900;
const TRAIL_PURPOSE = ['other', 'field', 'wood', 'neighbor', 'holy', 'landing', 'water', 'stone', 'building', 'pasture', 'foraging', 'guard'];

function trailsInit(S) {
  S.trailGround = {
    wear: new Uint16Array(TRAIL_SIZE), cut: new Uint16Array(TRAIL_SIZE),
    first: new Uint32Array(TRAIL_SIZE), last: new Uint32Array(TRAIL_SIZE),
    use: new Uint32Array(TRAIL_SIZE), support: new Uint16Array(TRAIL_SIZE),
    transit: new Uint32Array(TRAIL_SIZE), transitSupport: new Uint16Array(TRAIL_SIZE),
    line: new Uint32Array(TRAIL_SIZE)
  };
  S._trailActive = [];
  S.trails = [];
  S.trailV = 0;
  S.nextTrailId = 1;
  S.trailGuides = new Array(N * N).fill(null);
}

function packTrailGround(ground) {
  const { wear, cut, first, last, use, support, transit, transitSupport, line } = ground, packed = [];
  for (let i = 0; i < wear.length; i++) {
    if (wear[i] || cut[i] || line[i]) packed.push(i, wear[i], cut[i], first[i], last[i], use[i], support[i], transit[i], transitSupport[i], line[i]);
  }
  return packed;
}

function unpackTrailGround(packed, S) {
  const temp = {};
  trailsInit(temp);
  const g = temp.trailGround;
  S._trailActive = [];
  for (let i = 0; i < packed.length; i += 10) {
    const p = packed[i];
    if (packed[i + 1] || packed[i + 2]) S._trailActive.push(p);
    g.wear[p] = packed[i + 1]; g.cut[p] = packed[i + 2]; g.first[p] = packed[i + 3]; g.last[p] = packed[i + 4];
    g.use[p] = packed[i + 5]; g.support[p] = packed[i + 6];
    g.transit[p] = packed[i + 7]; g.transitSupport[p] = packed[i + 8]; g.line[p] = packed[i + 9];
  }
  return g;
}

const fineTile = Uint16Array.from({ length: TRAIL_SIZE }, (_, p) =>
  ((p / TRAIL_N | 0) / 5 | 0) * N + ((p % TRAIL_N) / 5 | 0));


function trailPurpose(a, trip) {
  if (trip === 'pilgrim' || a.job === 'pray') return 4;
  if (trip === 'caravan' || trip === 'war' || trip === 'relocation') return 3;
  if (a.haul || a.job === 'build') return 8;
  switch (a.job) {
    case 'farm': return 1;
    case 'wood': return 2;
    case 'fish': return 5;
    case 'water': return 6;
    case 'stone': return 7;
    case 'herd': case 'hay': return 9;
    case 'gather': return 10;
    case 'guard': return 11;
    default: return 0;
  }
}

function measureWalk(S, points) {
  const distances = [0], crossings = [], backCrossings = [];
  let length = 0, wet = false;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], size = moveDistance(b.x - a.x, b.y - a.y);
    if (S.river && size) visitLine(a, b, CS, N, (c, at, end, corner) => {
      if (corner) return;
      const current = S.ter[c] === 'w' && !S.bridge[c];
      if (current !== wet) {
        (current ? crossings : backCrossings).push(length + at * size);
        wet = current;
      }
    });
    length += size;
    distances.push(length);
  }
  if (wet) backCrossings.push(length);
  backCrossings.reverse();
  for (let i = 0; i < backCrossings.length; i++) backCrossings[i] = length - backCrossings[i];
  return { points, distances, length, crossings, backCrossings };
}

function walkFootprint(S, route) {
  if (route._footprint) return route._footprint;
  const { points, distances } = route, pixels = [], starts = [], ends = [], steps = [];
  for (let i = 1; i < points.length; i++) {
    const length = distances[i - 1], size = distances[i] - length;
    if (!size) continue;
    visitLine(points[i - 1], points[i], TRAIL_STEP, TRAIL_N, (p, at, end, corner) => {
      if (corner) return;
      if (S.river) {
        const c = fineTile[p];
        if (S.ter[c] === 'w' && !S.ford[c] && !S.bridge[c]) return;
      }
      const previous = pixels.length - 1;
      if (pixels[previous] === p) ends[previous] = length + end * size;
      else { pixels.push(p); starts.push(length + at * size); ends.push(length + end * size); }
    });
  }
  for (let i = 0; i < pixels.length; i++) steps.push(Math.max(1, Math.round((ends[i] - starts[i]) / 2)));
  return route._footprint = { pixels, starts, ends, steps };
}

function leaveTracks(S, a, route, length, reverse, effort, purpose, passes = 1) {
  const { pixels, starts, ends, steps } = walkFootprint(S, route);
  const { wear, last, cut, first, use, support, transit: transitUse, transitSupport } = S.trailGround;
  const tick = S.tick, active = S._trailActive;
  const lo = reverse ? route.length - length : 0, hi = reverse ? route.length : length;
  const full = length >= route.length;
  const survey = (tick + a.id) % 7 === 0, key = (a.group || 0) * 16 + purpose + 1;
  const transit = purpose === 3 || purpose === 4 && a.pilgrim;
  for (let i = reverse ? pixels.length - 1 : 0; i >= 0 && i < pixels.length; i += reverse ? -1 : 1) {
    if (!full && (starts[i] >= hi || ends[i] <= lo)) break;
    const p = pixels[i];
    // A corner carries less wear than the traversed width of a pixel.
    const amount = full ? steps[i] * effort : Math.max(1, Math.round((Math.min(hi, ends[i]) - Math.max(lo, starts[i])) * effort / 2));
    if (!wear[p] && !cut[p]) active.push(p);
    wear[p] = Math.min(MAX_WEAR, wear[p] + amount * passes);
    if (!first[p]) first[p] = tick;
    last[p] = tick;
    if (transit) {
      const votes = transitSupport[p];
      if (!votes || transitUse[p] === key) {
        transitUse[p] = key;
        transitSupport[p] = Math.min(2000, votes + 12);
      } else transitSupport[p] = Math.max(0, votes - 12);
    }
    if (!survey) continue;
    if (use[p] === key) support[p] = Math.min(2000, support[p] + passes);
    else if (support[p]) support[p]--;
    else { use[p] = key; support[p] = 1; }
  }
}

function trailGuides(S) {
  const guides = new Array(N * N).fill(null), { wear } = S.trailGround;
  const rank = new Uint16Array(N * N);
  const add = (x, y, favor, score) => {
    const c = cellAt(x, y);
    if (rank[c] >= score || S.ter[c] === 'w' || S.ter[c] === 's') return;
    rank[c] = score;
    guides[c] = [x, y, favor];
  };
  for (const g of S.groups) {
    if (g.landing) add(g.landing.x, g.landing.y, 0.14, 1);
    const layout = g.geometry;
    if (!layout) continue;
    if (layout.common) add(layout.common.x, layout.common.y, 0.2, 2);
    for (const path of layout.paths) for (let i = 1; i < path.points.length; i++) {
      const a = path.points[i - 1], b = path.points[i], steps = Math.max(1, Math.ceil(dist(a, b) / 8));
      // Ж4: inside a village laid out by plan the street leads, not the ground worn across the yards
      for (let j = 0; j <= steps; j++) add(a.x + (b.x - a.x) * j / steps, a.y + (b.y - a.y) * j / steps, layout.town ? 0.45 : 0.18, layout.town ? 4000 : 2);
    }
  }
  for (const p of S._trailActive) {
    const w = wear[p];
    const favor = w >= ROAD_WEAR ? 0.48 : w >= TRACK_WEAR ? 0.35 : w >= PATH_WEAR ? 0.24 : 0;
    if (!favor) continue;
    const { x, y } = trailPoint(p);
    add(x, y, favor, w);
  }
  if (guides.some((g, c) => g?.[0] !== S.trailGuides[c]?.[0] || g?.[1] !== S.trailGuides[c]?.[1] || g?.[2] !== S.trailGuides[c]?.[2])) {
    S.trailGuides = guides;
    S.navV++;
  }
}

function trailView(S) { return { version: S.trailV, trails: S.trails }; }

const TRAIL_DIRECTIONS = [-TRAIL_N, 1 - TRAIL_N, 1, 1 + TRAIL_N, TRAIL_N, TRAIL_N - 1, -1, -TRAIL_N - 1];
const trailPoint = p => ({ x: (p % TRAIL_N + 0.5) * TRAIL_STEP, y: ((p / TRAIL_N | 0) + 0.5) * TRAIL_STEP });

function trailNeighbors(ink, p, pruneCorners) {
  const bits = ink[p - TRAIL_N] | (ink[p + 1 - TRAIL_N] << 1) | (ink[p + 1] << 2) |
    (ink[p + 1 + TRAIL_N] << 3) | (ink[p + TRAIL_N] << 4) | (ink[p - 1 + TRAIL_N] << 5) |
    (ink[p - 1] << 6) | (ink[p - 1 - TRAIL_N] << 7);
  return bits;
}
const TRAIL_CORNERS = Uint8Array.from({ length: 256 }, (_, mask) => {
  for (let d = 1; d < 8; d += 2) {
    if ((mask & (1 << (d - 1))) || (mask & (1 << ((d + 1) % 8)))) mask &= ~(1 << d);
  }
  return mask;
});
const TRAIL_DEGREE = Uint8Array.from({ length: 256 }, (_, n) => n.toString(2).replace(/0/g, '').length);

// Parallel deletion keeps junctions and connections between limbs of the same trail.
const TRAIL_THIN = [0, 1].map(pass => Uint8Array.from(TRAIL_DEGREE, (count, neighbors) => {
  if (count < 2 || count > 6 || TRAIL_DEGREE[neighbors & ~((neighbors << 1) | (neighbors >> 7))] !== 1) return 0;
  const a = pass ? 0b01000101 : 0b00010101, b = pass ? 0b01010001 : 0b01010100;
  return (neighbors & a) !== a && (neighbors & b) !== b ? 1 : 0;
}));
function trailSkeleton(ink, drawn) {
  const erase = [];
  let changed;
  do {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      erase.length = 0;
      for (const p of drawn) {
        if (ink[p] && TRAIL_THIN[pass][trailNeighbors(ink, p)]) erase.push(p);
      }
      for (const p of erase) ink[p] = 0;
      changed ||= erase.length > 0;
    }
  } while (changed);
}

function traceTrails(S, ink, drawn) {
  trailSkeleton(ink, drawn);
  const adjacency = new Uint8Array(TRAIL_SIZE), degree = new Uint8Array(TRAIL_SIZE), chains = [];
  for (const p of drawn) if (ink[p]) {
    adjacency[p] = TRAIL_CORNERS[trailNeighbors(ink, p)];
    degree[p] = TRAIL_DEGREE[adjacency[p]];
  }
  const trace = start => {
    while (adjacency[start]) {
      const chain = [start];
      let p = start;
      do {
        const d = 31 - Math.clz32(adjacency[p] & -adjacency[p]);
        const next = p + TRAIL_DIRECTIONS[d];
        chain.push(next);
        adjacency[p] &= ~(1 << d);
        adjacency[next] &= ~(1 << ((d + 4) & 7));
        p = next;
      } while (p !== start && degree[p] === 2 && adjacency[p]);
      if (chain.length >= 5 || degree[start] > 2 && degree[p] > 2) chains.push(chain);
    }
  };
  for (const p of drawn) if (degree[p] !== 2) trace(p);
  for (const p of drawn) if (adjacency[p]) trace(p);
  return chains;
}

function trailDrawing(S, pixels) {
  const raw = pixels.map(trailPoint), walls = wallCells(S);
  const clear = (a, b) => visitLine(a, b, CS, N, c =>
    S.ter[c] !== 's' && (S.ter[c] !== 'w' || S.ford[c] || S.bridge[c])) && dryWallLine(walls, a, b);
  for (let i = 1; i < raw.length; i++) if (!clear(raw[i - 1], raw[i])) return null;
  const curved = [raw[0]];
  for (let i = 1; i < raw.length - 1; i++) {
    const a = raw[i - 1], b = raw[i], c = raw[i + 1];
    const p = { x: (a.x + b.x * 2 + c.x) / 4, y: (a.y + b.y * 2 + c.y) / 4 };
    curved.push(clear(curved[i - 1], p) && clear(p, c) ? p : b);
  }
  curved.push(raw[raw.length - 1]);
  // Keep the exact common endpoint at each fork. Reduce only within that edge.
  const result = [];
  const simplify = (lo, hi) => {
    if (hi === lo + 1) { result.push(curved[lo]); return; }
    let far = 0, split = (lo + hi) >> 1;
    for (let i = lo + 1; i < hi; i++) {
      const d = distanceToSegment(curved[i], curved[lo], curved[hi]);
      if (d > far) { far = d; split = i; }
    }
    if (far <= 1.65 && clear(curved[lo], curved[hi])) result.push(curved[lo]);
    else { simplify(lo, split); simplify(split, hi); }
  };
  simplify(0, curved.length - 1);
  result.push(curved[curved.length - 1]);
  return result;
}

function dominantTrailUse(counts) {
  return [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 3);
}

function monthlyTrailGraph(S, chains) {
  const ground = S.trailGround, previous = ground.line;
  const lines = [], reused = new Set(), current = new Uint32Array(TRAIL_SIZE);
  // Longest surviving section inherits the previous identifier after a split.
  chains.sort((a, b) => b.length - a.length || a[0] - b[0]);
  for (const chain of chains) {
    const pts = trailDrawing(S, chain);
    if (!pts) continue;
    let wear = 0, cut = 0, born = S.tick, lastUsed = 0;
    const former = new Map(), villages = new Map(), purposes = new Map(), passages = new Map();
    for (const p of chain) {
      wear += ground.wear[p]; cut += ground.cut[p];
      born = Math.min(born, ground.first[p]);
      lastUsed = Math.max(lastUsed, ground.last[p]);
      if (previous[p] && !reused.has(previous[p])) former.set(previous[p], (former.get(previous[p]) || 0) + 1);
      const transit = ground.transitSupport[p];
      const traveler = ground.transit[p];
      if (transit) passages.set(traveler, (passages.get(traveler) || 0) + transit);
      const vote = ground.support[p];
      if (!vote) continue;
      const code = ground.use[p] - 1, group = code / 16 | 0, why = code % 16;
      if (group) villages.set(group, (villages.get(group) || 0) + vote);
      purposes.set(why, (purposes.get(why) || 0) + vote);
    }
    let id = null, count = 1;
    for (const [candidate, votes] of former) if (votes > count) { id = candidate; count = votes; }
    if (id === null) id = S.nextTrailId++;
    reused.add(id);
    for (const p of chain) current[p] = id;
    wear = Math.round(wear / chain.length);
    cut = Math.round(cut / chain.length);
    const level = wear >= ROAD_WEAR ? 'road' : wear >= TRACK_WEAR ? 'track' : 'path';
    const trace = wear < PATH_WEAR;
    lines.push({
      id, pts, level, width: trace ? 1.2 : level === 'road' ? 5 : level === 'track' ? 3 : 1.8,
      wear, cut, born, lastUsed, trace,
      villages: dominantTrailUse(villages).map(([id, use]) => ({ id, use })),
      purposes: dominantTrailUse(purposes).map(([purpose, use]) => ({ kind: TRAIL_PURPOSE[purpose], use })),
      transit: dominantTrailUse(passages).map(([code, use]) => ({
        village: (code - 1) / 16 | 0, kind: TRAIL_PURPOSE[(code - 1) % 16], use
      }))
    });
  }
  ground.line = current;
  return lines;
}

function projectTrails(S, lines) {
  const road = new Array(N * N).fill(0), wear = new Array(N * N).fill(0);
  for (const trail of lines) {
    if (trail.trace) continue;
    const level = trail.level === 'road' ? 2 : 1;
    for (let i = 1; i < trail.pts.length; i++) visitLine(trail.pts[i - 1], trail.pts[i], CS, N, (c, a, b, corner) => {
      if (corner || S.ter[c] === 'w' && !S.bridge[c]) return;
      road[c] = Math.max(road[c], level);
      wear[c] = Math.max(wear[c], trail.wear * 0.6);
    });
  }
  if (road.some((v, c) => v !== S.road[c])) S.roadV++;
  S.road = road;
  S.wear = wear;
}

// Ж4: the ground where no trail is drawn: the yards and streets of a village laid out by plan (its streets are drawn
// as streets) and the contour of every standing building
function trailMask(S) {
  const mask = new Uint8Array(TRAIL_SIZE), half = TRAIL_STEP / 2, out = [];
  const fill = (minX, minY, maxX, maxY, inside, keep = false) => {
    for (let j = Math.max(0, Math.floor(minY / TRAIL_STEP)); j <= Math.min(TRAIL_N - 1, Math.floor(maxY / TRAIL_STEP)); j++)
      for (let i = Math.max(0, Math.floor(minX / TRAIL_STEP)); i <= Math.min(TRAIL_N - 1, Math.floor(maxX / TRAIL_STEP)); i++)
        if (inside({ x: i * TRAIL_STEP + half, y: j * TRAIL_STEP + half })) { mask[j * TRAIL_N + i] = 1; if (keep) out.push(j * TRAIL_N + i); }
  };
  const towns = S._townPix || (S._townPix = new Map());
  for (const g of S.groups) {
    if (!g.home || g.dead) continue;
    const T = g.town;
    if (T && T.streets.length) {
      // the yards and streets of a village change only when its plan does
      let c = towns.get(g.id);
      if (!c || c.T !== T || c.v !== T.v) {
        out.length = 0;
        const corners = [];
        for (const s of T.streets) for (const t of [-s.lo, s.hi]) for (const a of [-1, 1]) corners.push(townAt(T, s.k, t, a * TOWN.gap / 2));
        fill(Math.min(...corners.map(p => p.x)) - T.sq, Math.min(...corners.map(p => p.y)) - T.sq, Math.max(...corners.map(p => p.x)) + T.sq, Math.max(...corners.map(p => p.y)) + T.sq, p => townReserved(g, p), true);
        towns.set(g.id, c = { T, v: T.v, pixels: Int32Array.from(out) });
      } else for (const p of c.pixels) mask[p] = 1;
    }
    // a contour and two steps round it: a trail drawn past a corner does not cut it
    const rects = [];
    for (const h of g.houses) if (!h.ruined) rects.push(...houseContours(h, 2));
    for (const b of g.builds) if (b.state !== 'ruin' && b.kind !== 'bridge' && b.kind !== 'palisade') rects.push(...buildContours(b, 2));
    // a house or a building going up: the trail of last month does not run on through it when it is done
    const st = g.site;
    if (st && Number.isFinite(st.x) && BUILD_KINDS[st.kind] && !['bridge', 'palisade', 'field', 'clear', 'upkeep'].includes(st.kind)) rects.push(...buildContours(st, 2));
    for (const R of rects) fill(R.minX, R.minY, R.maxX, R.maxY, p => {
      const dx = p.x - R.x, dy = p.y - R.y;
      return Math.abs(dx * R.u0 + dy * R.u1) <= R.w && Math.abs(-dx * R.u1 + dy * R.u0) <= R.d;
    });
  }
  return mask;
}

// does a drawn trail run through this contour now (the trails are redrawn monthly: a building raised at once must keep
// off the line already there)
function trailUnder(S, R) {
  for (const trail of S.trails || []) {
    if (trail.trace) continue;
    const pts = trail.pts;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (Math.max(a.x, b.x) < R.minX || Math.min(a.x, b.x) > R.maxX || Math.max(a.y, b.y) < R.minY || Math.min(a.y, b.y) > R.maxY) continue;
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
      for (let j = 0; j <= n; j++) {
        const dx = a.x + (b.x - a.x) * j / n - R.x, dy = a.y + (b.y - a.y) * j / n - R.y;
        if (Math.abs(dx * R.u0 + dy * R.u1) <= R.w && Math.abs(-dx * R.u1 + dy * R.u0) <= R.d) return true;
      }
    }
  }
  return false;
}

function trailsMonth(S) {
  const g = S.trailGround, ink = new Uint8Array(TRAIL_SIZE), drawn = [], active = S._trailActive, mask = trailMask(S);
  let n = 0;
  active.sort((a, b) => a - b);
  for (const p of active) {
    const c = fineTile[p], t = S.ter[c];
    const wet = t === 'b' || t === 'm' || t === 'w' || t === 'r';
    if (g.wear[p] >= ROAD_WEAR && S.tick - g.last[p] < 30) g.cut[p] = Math.min(880, g.cut[p] + 12);
    else g.cut[p] = Math.max(0, g.cut[p] - (wet ? 4 : 6));
    g.wear[p] = Math.floor(g.wear[p] * (wet ? 0.92 : 0.88));
    g.support[p] = Math.floor(g.support[p] * 0.91);
    if (g.transitSupport[p]) g.transitSupport[p] = Math.floor(g.transitSupport[p] * 0.97);
    if (!g.cut[p] && !g.wear[p]) { g.first[p] = 0; g.last[p] = 0; g.support[p] = 0; g.use[p] = 0; g.transitSupport[p] = 0; g.transit[p] = 0; continue; }
    active[n++] = p;
    if ((g.wear[p] >= PATH_WEAR || g.cut[p] >= OLD_TRACE) && t !== 's' &&
        (t !== 'w' || S.bridge[c] || S.ford[c]) && !mask[p]) { ink[p] = 1; drawn.push(p); }
  }
  active.length = n;
  const lines = monthlyTrailGraph(S, traceTrails(S, ink, drawn));
  if (lines.length || S.trails.length) {
    S.trailV++;
    S.trails = lines;
    projectTrails(S, lines);
  }
  if (S.tick % 90 === 0) trailGuides(S);
}
/* Land routing. The coarse search supplies a corridor. Chords are checked against
   every crossed tile and costed before they replace a section of that corridor. */
function visitLine(a, b, size, row, visit) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const stepX = Math.sign(dx), stepY = Math.sign(dy);
  let x = Math.floor(a.x / size), y = Math.floor(a.y / size);
  const jumpX = dx ? size / Math.abs(dx) : Infinity, jumpY = dy ? size / Math.abs(dy) : Infinity;
  let tx = dx ? ((x + (dx > 0 ? 1 : 0)) * size - a.x) / dx : Infinity;
  let ty = dy ? ((y + (dy > 0 ? 1 : 0)) * size - a.y) / dy : Infinity;
  let at = 0;
  for (;;) {
    const next = Math.min(1, tx, ty), c = y * row + x;
    if (next > at && visit(c, at, next, false) === false) return false;
    if (next >= 1) return true;
    if (Math.abs(tx - ty) < 1e-10) {
      if (visit(c + stepX, next, next, true) === false || visit(c + stepY * row, next, next, true) === false) return false;
      x += stepX; y += stepY; tx += jumpX; ty += jumpY;
    } else if (tx < ty) {
      x += stepX; tx += jumpX;
    } else {
      y += stepY; ty += jumpY;
    }
    at = next;
  }
}

function streamNodes(S) {
  if (S._streamNodes?.key === S.navV) return S._streamNodes;
  const bridge = [], ford = [];
  for (const plan of S.bridgePlans || []) {
    if (plan.state === 'ruin' || !plan.approaches || !plan.cells.every(c => S.bridge[c])) continue;
    for (const c of plan.cells) bridge[c] = plan.approaches;
  }
  for (const key in S.ford) {
    const c = +key, y = cellCenter(c).y;
    ford[c] = y;
  }
  return S._streamNodes = { key: S.navV, bridge, ford };
}

function dryWallLine(walls, a, b) {
  return !walls.length || visitLine(a, b, CS, N, c => !walls[c]?.some(({ a: u, b: v }) =>
    lineCrossing(a, b, u, v) !== null || lineCrossing(b, a, u, v) !== null));
}

function walkingChord(S, a, b, costs, walls, styled = false) {
  const dx = b.x - a.x, dy = b.y - a.y, length = moveDistance(dx, dy);
  if (!length) return 0;
  const guides = S.trailGuides, relief = S.relief;
  const ux = dx / length, uy = dy / length;
  const wet = streamNodes(S);
  let sum = 0, wetCell = null;
  const ok = visitLine(a, b, CS, N, (c, from, to, corner) => {
    if (!costs[c]) return false;
    if (walls[c]?.some(({ a: u, b: v }) => lineCrossing(a, b, u, v) !== null || lineCrossing(b, a, u, v) !== null)) return false;
    if (corner) return true;
    let cost = costs[c];
    if (S.ter[c] === 'w') {
      const bridge = wet.bridge[c], ford = wet.ford[c];
      if (wetCell !== null && wetCell !== c && !S.frozen && (c / N | 0) !== (wetCell / N | 0)) return false;
      const low = a.y + dy * from, high = a.y + dy * to;
      if (bridge) {
        if (Math.max(Math.abs(low - bridge[0].y), Math.abs(high - bridge[0].y)) > 4.5) return false;
      } else if (ford != null && !S.frozen && Math.max(Math.abs(low - ford), Math.abs(high - ford)) > 6.5) return false;
      wetCell = c;
    } else {
      wetCell = null;
      if (relief) {
        const gx = (relief[c + 1] - relief[c - 1]) || 0, gy = (relief[c + N] - relief[c - N]) || 0;
        const grade = (gx * ux + gy * uy) / 90;
        cost += grade * grade;
      }
      const guide = guides[c];
      if (styled && guide) {
        const middle = (from + to) / 2;
        const offX = a.x + dx * middle - guide[0], offY = a.y + dy * middle - guide[1];
        const off = Math.sqrt(offX * offX + offY * offY) / 13;
        cost += cost * guide[2] * Math.min(1, off);
      }
    }
    sum += cost * (to - from);
    return true;
  });
  return ok ? length * sum : Infinity;
}

function bestGate(S, a, b, costs, walls) {
  let best = null, cost = Infinity;
  const gates = gateNodes(S);
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  for (const gate of gates) {
    if (!within(gate.x - mx, gate.y - my, 48)) continue;
    const through = walkingChord(S, a, gate, costs, walls) + walkingChord(S, gate, b, costs, walls);
    if (through < cost) { best = gate; cost = through; }
  }
  return best;
}

function gateNodes(S) {
  if (S._gateNodes && S._gateVersion === S.wallV) return S._gateNodes;
  S._gateVersion = S.wallV;
  return S._gateNodes = S.groups.flatMap(g => (g.fortifications || []).flatMap(f => f.gates || []));
}

function quickWalk(S, start, end, c0, c1, costs, walls) {
  if (c0 === c1 && S.ter[c0] !== 'w' && !walls[c0]) return true;
  if (Math.abs(start.x - end.x) > 38 || Math.abs(start.y - end.y) > 38) return false;
  const guides = S.trailGuides;
  return visitLine(start, end, CS, N, c => costs[c] && !walls[c] && !guides[c] && S.ter[c] !== 'w' && S.ter[c] !== 'h');
}

// A corridor's centre and guide points recur in many journeys. Cache
// their chord costs from the same version of the terrain, walls and trails.
function corridorChords(S) {
  let cache = S._corridorChords;
  if (!cache || cache.nav !== S.navV || cache.wall !== S.wallV) {
    cache = S._corridorChords = { nav: S.navV, wall: S.wallV, costs: new Map() };
  }
  return cache.costs;
}

function walkPoints(S, start, end) {
  const from = townAtPoint(S, start), to = townAtPoint(S, end);
  if (from || to) { const r = townWalk(S, start, end, from, to); if (r) return r; } // Ж4: by the streets of the village
  return walkGrid(S, start, end);
}
function walkGrid(S, start, end) {
  const c0 = cellAt(start.x, start.y), c1 = cellAt(end.x, end.y);
  const costs = navigationCosts(S), walls = wallCells(S);
  if (!costs[c0] || !costs[c1]) return null;
  if (quickWalk(S, start, end, c0, c1, costs, walls)) return [start, end];
  const cells = getPath(S, c0, c1);
  if (!cells) return null;

  const raw = [start], codes = [-1], cache = corridorChords(S);
  const add = (point, code = -1) => { raw.push(point); codes.push(code); };
  const costOf = (from, to, a, b, styled = false) => {
    if (a < 0 || b < 0) return walkingChord(S, from, to, costs, walls, styled);
    const key = (a * N * N * 2 + b) * 2 + Number(styled);
    let cost = cache.get(key);
    if (cost !== undefined) return cost;
    cost = walkingChord(S, from, to, costs, walls, styled);
    if (cache.size >= 16384) cache.clear();
    cache.set(key, cost);
    return cost;
  };
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i], guide = S.trailGuides[c], wet = S.ter[c] === 'w';
    if ((i === 0 || i === cells.length - 1) && !guide && !wet) continue;
    const center = cellCenter(c), guided = !!guide && !wet;
    const p = guided ? { x: guide[0], y: guide[1] } : center;
    const last = raw[raw.length - 1], lastCode = codes[codes.length - 1];
    const midCode = c * 2, pointCode = midCode + Number(guided);
    if (!Number.isFinite(costOf(last, p, lastCode, pointCode))) {
      if (!guided || !Number.isFinite(costOf(last, center, lastCode, midCode))) {
        const previousCell = cells[i - 1], previous = i > 0 ? cellCenter(previousCell) : null;
        if (previous && Number.isFinite(costOf(last, previous, lastCode, previousCell * 2)) &&
            Number.isFinite(costOf(previous, center, previousCell * 2, midCode))) add(previous, previousCell * 2);
        else {
          const gate = bestGate(S, last, center, costs, walls);
          if (!gate) return centreRoute(S, start, end, cells, costs, walls);
          add(gate);
        }
      }
      add(center, midCode);
    } else add(p, pointCode);
  }
  const last = raw[raw.length - 1];
  if (!Number.isFinite(walkingChord(S, last, end, costs, walls))) {
    const center = cellCenter(c1);
    if (Number.isFinite(costOf(last, center, codes[codes.length - 1], c1 * 2)) &&
        Number.isFinite(walkingChord(S, center, end, costs, walls))) add(center, c1 * 2);
    else {
      const gate = bestGate(S, last, end, costs, walls);
      if (!gate) return centreRoute(S, start, end, cells, costs, walls);
      add(gate);
    }
  }
  add(end);
  if (raw.length === 2) return raw;
  const cumulative = [0];
  for (let i = 1; i < raw.length; i++) {
    cumulative.push(cumulative[i - 1] + costOf(raw[i - 1], raw[i], codes[i - 1], codes[i], true));
  }
  const points = [start];
  for (let i = 0; i < raw.length - 1;) {
    let next = i + 1;
    for (let j = Math.min(i + 8, raw.length - 1); j > i + 1; j--) {
      const cut = costOf(raw[i], raw[j], codes[i], codes[j], true);
      if (cut <= (cumulative[j] - cumulative[i]) * 1.025) { next = j; break; }
    }
    points.push(raw[next]);
    i = next;
  }
  return points;
}


// A trail's guide point can lie on the far side of a wall's end from the next step: the smoothed line then finds no way
// on, though the grid path goes round the end. Such a walk keeps to the centres of the path's cells, as the grid did (Ф4).
// Ф7: where two cell centres are parted by a wall the grid let through at a gate, the walk goes by that gate.
function centreRoute(S, start, end, cells, costs, walls) {
  const points = [start, ...cells.map(cellCenter), end], out = [start];
  for (let i = 1; i < points.length; i++) {
    const a = out[out.length - 1], b = points[i];
    if (!Number.isFinite(walkingChord(S, a, b, costs, walls))) {
      const gate = bestGate(S, a, b, costs, walls);
      if (!gate) return null;
      out.push(gate);
    }
    out.push(b);
  }
  return out;
}

// Permanent building access uses the same routing with fords closed.
// This copy owns its navigation caches; checking it leaves the world alone.
// With `wall` ({ g, segments }) the copy has one more wall of village g: what a new wall would cut off.
function dryApproaches(S, wall = null) {
  const land = Object.fromEntries(Object.entries(S).filter(([key]) => !key.startsWith('_')));
  // walls not standing yet (a chosen line, a neighbour's palisade still building): one, or a list
  const extra = wall ? [].concat(wall).filter(w => w.segments?.length) : [];
  if (extra.length) land.groups = S.groups.map(o => !extra.some(w => w.g === o) ? o :
    Object.create(o, { fortifications: { value: (o.fortifications || []).concat(extra.filter(w => w.g === o).map(w => ({ segments: w.segments }))) } }));
  land.riverPassage = 'flood';
  land.frozen = false;
  const dry = c => !!land.ter[c] && land.ter[c] !== 's' && (land.ter[c] !== 'w' || !!land.bridge[c]);
  return (start, end) => {
    if (!dry(cellAt(start.x, start.y)) || !dry(cellAt(end.x, end.y))) return false;
    const points = walkPoints(land, start, end);
    return !!points && points.slice(1).every((point, i) => visitLine(points[i], point, CS, N, dry));
  };
}

// Placements in a day's construction search share a dry copy and its path caches.
const siteApproaches = new WeakMap();
// does the ordinary walk from a to b wade a river (a ford or the ice): a field there costs a crossing every working day
function fordOnWay(S, a, b) {
  if (!S.river) return false;
  const points = walkPoints(S, a, b); if (!points) return false;
  let wet = false;
  for (let i = 1; i < points.length && !wet; i++) visitLine(points[i - 1], points[i], CS, N, (c, at, end, corner) => {
    if (!corner && S.ter[c] === 'w' && !S.bridge[c]) wet = true;
  });
  return wet;
}
function siteApproach(S) {
  const prior = siteApproaches.get(S);
  if (prior?.tick === S.tick && prior.nav === S.navV && prior.wall === S.wallV) return prior.dry;
  const dry = dryApproaches(S);
  siteApproaches.set(S, { tick: S.tick, nav: S.navV, wall: S.wallV, dry });
  return dry;
}
function settle(S, g) {
  const L = S._a.get(g.leader), o = { x: g.cx, y: g.cy };
  let best = null, bv = -1e9, info = null;
  for (const r of S.ruins || []) {
    if (S.tick - r.t > 360 * 40 || !r.houses.length || Math.hypot(r.x - o.x, r.y - o.y) > 380) continue;
    if (S.groups.some(h => h !== g && h.home && Math.hypot(h.home.x - r.x, h.home.y - r.y) < 130)) continue;
    if (!reach(S, o.x, o.y, r.x, r.y)) continue;
    if (dreadAt(S, r.x, r.y, 120)) { S.stats.dreadAvoided = (S.stats.dreadAvoided || 0) + 1; continue; }
    const v = 18 + r.houses.length * 5 + r.fields.length * 2 - Math.hypot(r.x - o.x, r.y - o.y) / 40;
    if (v > bv) { bv = v; best = r; }
  }
  if (best && rnd(S) < 0.85) {
    const r = best; S.ruins = S.ruins.filter(x => x !== r);
    g.home = { x: r.x, y: r.y }; g.cx = r.x; g.cy = r.y;
    g.houses = r.houses.slice(0, 16).map(h => ({ ...h, ruined: true }));
    for (const f of r.fields) {
      const c = cellAt(f.x, f.y);
      if (S.occ[c] || (S.own && S.own[c])) continue;
      const strip = f.strip || fieldStrip(S, c, f, planAngle(g.home, f));
      if (!fieldFits(S, g, f, strip)) continue;
      S.occ[c] = g.id;
      g.fields.push({ x: f.x, y: f.y, c, fert: S.ter[c] === 'r' ? 0.9 : 0.55, angle: strip.angle, strip });
    }
    if (r.plan) g.plan = Object.assign({}, r.plan);
    if (r.town && r.town.o.x === r.x && r.town.o.y === r.y) { g.town = r.town; townElder(S, g, true); } // Ж4: the old streets and lots
    if (r.fortifications?.length) {
      for (const wall of r.fortifications) g.builds.push(buildingRecord(g, 'palisade', { ...wall, owner: { type: 'community', id: g.id } }, wall.built));
      refreshBuildViews(g);
      S.wallV = (S.wallV || 0) + 1;
    }
    claim(S, g, 20, 20); pickTarget(S, g);
    S.settledOnce = true;
    log(S, 'settle', `«${g.name}» занимает заброшенную деревню «${r.name}» и чинит дома`, r.x, r.y, g.hue, { why: sent([`деревня пустует ${yrs(Math.max(1, Math.round((S.tick - r.t) / 360)))}`, `там стоят ${g.houses.length} ${pl(g.houses.length, 'дом', 'дома', 'домов')} без крыш${g.fields.length ? ` и ${g.fields.length} ${pl(g.fields.length, 'заросшее поле', 'заросших поля', 'заросших полей')}` : ''}`, 'починить старый дом вдвое быстрее, чем построить новый', 'место уже проверено: здесь когда-то жили']), gs: [g.id] }); if (!g.powerEv) powerEvent(S, g, S.events[0].id);
    return;
  }
  best = null; bv = -1e9;
  // С3: a band that scouted settles where it chose; otherwise it looks around itself, by its own wishes
  if (g.chosen) { const w = siteWorth(S, g, g.chosen.x, g.chosen.y, o); if (w) { best = { x: g.chosen.x, y: g.chosen.y }; info = w; } }
  if (!best) for (let t = 0; t < 140; t++) {
    const x = clamp(o.x + gauss(S) * 260, 40, 960), y = clamp(o.y + gauss(S) * 260, 40, 960);
    const w = siteWorth(S, g, x, y, o); if (!w) continue;
    if (w.v > bv) { bv = w.v; best = { x, y }; info = w; }
  }
  if (!best || !reach(S, o.x, o.y, best.x, best.y)) return;
  g.home = best; g.cx = best.x; g.cy = best.y; planOf(S, g); g.camp = null;
  if (g.origin && info) { const ss = S.stats.siteBy || (S.stats.siteBy = {}), x = ss[g.origin] || (ss[g.origin] = [0, 0, 0]); x[0]++; x[1] += info.coast ? 1 : 0; x[2] += info.fert || 0; } // С3: where each kind of settlers settled
  originStone(S, g);
  claim(S, g, 20, 20);
  pickTarget(S, g);
  const first = !S.settledOnce; S.settledOnce = true;
  const founded = log(S, 'settle', first ? `Первое поселение в мире: «${g.name}» перестаёт кочевать${info.water ? ' и оседает у реки' : ''}` : `«${g.name}» основывает поселение${info.water ? ' у реки' : ''}`, best.x, best.y, g.hue, { first, why: sent([g.chosenWhy || '', info.fert ? `рядом ${info.fert} клеток плодородной земли под поля` : 'плодородной земли мало, придётся жить собирательством', info.forest ? `лес в шаге: ${info.forest} клеток на брёвна` : 'леса рядом нет, брёвна носить издалека', info.water ? 'вода под боком' : '', g.plan.toward ? `первая улица идёт к ${g.plan.toward}` : '', info.near < 1e8 ? `ближайшие соседи в ${cells(info.near)}` : 'соседей поблизости нет']), who: [L.id], gs: [g.id] });
  if (!g.powerEv) powerEvent(S, g, founded.id);
  clearSettlementForest(S, g, [cellAt(best.x, best.y)], 'деревню', best, founded.id);
}
function houseSpot(S, g) {
  // plotChoice has already considered the plots of the current layout; when none of them is free (Ф4: a plot that would
  // run into a standing house is not free), the family builds on the nearest free ground around the village
  if (g.planType || g.town) return placeBy(S, g, 'house');
  const plan = planOf(S, g);
  for (let t = 0; t < 32; t++) {
    const p = plotPos(g, plan.k);
    plan.k = (plan.k + 1) % 32;
    if (p && plotOk(S, g, p) && lineOnLand(S, p.entrance, p.frontage) && fpClear(S, [fpRect(p.x, p.y, 10, 10, p.angle ?? 0, FP_GAP)])
      && !houseForestBlocked(S, g, p)
      && !g.fortifications?.some(w => w.segments.some(({ a, b }) => lineCrossing(p.entrance, p.frontage, a, b) !== null))) {
      return { kind: 'house', ...p, prog: 0, need: BUILD_KINDS.house.need };
    }
  }
  return placeBy(S, g, 'house');
}
// The furrows follow the contour across the fall line. On flat land they follow the village plan.
function fieldStrip(S, c, p, direction, yard, plan) {
  const i = c % N, j = Math.floor(c / N), h = S.relief;
  const dx = h[j * N + Math.min(N - 1, i + 1)] - h[j * N + Math.max(0, i - 1)];
  const dy = h[Math.min(N - 1, j + 1) * N + i] - h[Math.max(0, j - 1) * N + i];
  const contour = Math.atan2(dy, dx) + Math.PI / 2;
  const slope = clamp((Math.hypot(dx, dy) - 5) / 24, 0, 1);
  // A furrow has an axis, so opposite compass directions are equivalent.
  const turn = Math.atan2(Math.sin(2 * (contour - direction)), Math.cos(2 * (contour - direction))) / 2;
  const angle = direction + turn * slope, ux = Math.cos(angle), uy = Math.sin(angle);
  const seed = (S.seed + c * 131) | 0;
  const width = 7 + 3 * hash01(seed), length = 19 + 4 * hash01(seed + 17);
  const scale = Math.min(1, (CS - 2) / Math.max(length * Math.abs(ux) + width * Math.abs(uy),
    length * Math.abs(uy) + width * Math.abs(ux)));
  const taper = 0.44 + 0.46 * hash01(seed + 51), skew = hash01(seed + 83) - 0.5;
  const sides = [[-0.5, -0.46], [0.04, -0.5], [0.5, skew * 0.3 - taper * 0.34],
    [0.44 + skew * 0.1, skew * 0.3 + taper * 0.48], [-0.13, 0.48], [-0.48, 0.42]];
  const points = sides.map(([a, b]) => ({ x: p.x + scale * (a * length * ux - b * width * uy),
    y: p.y + scale * (a * length * uy + b * width * ux) }));
  return { angle, width: width * scale, length: length * scale, points,
    ...(yard === undefined ? {} : { yard }), ...(plan ? { plan } : {}) };
}

function fieldFits(S, g, p, strip) {
  return fpClear(S, [fieldContour(p, strip, FP_GAP)], { taken: fpTakenCached(S) })
    && siteApproach(S)(g.home, p);
}

function fieldSpot(S, g) {
  const layout = villageLayout(S, g);
  const hc = cellAt(g.home.x, g.home.y), ci = hc % N, cj = Math.floor(hc / N);
  let best = null, bv = -1e9;
  for (let dj = -8; dj <= 8; dj++) for (let di = -8; di <= 8; di++) {
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue;
    const c = j * N + i, t = S.ter[c]; if ((t !== 'r' && t !== 'g') || S.forest[c] >= FOREST.stumps || S.occ[c] || (S.own && S.own[c] && S.own[c] !== g.id)) continue;
    const x = i * CS + 10, y = j * CS + 10, d = Math.hypot(x - g.home.x, y - g.home.y);
    if (riverDist(S, x, y) < 28 || onMonument(S, x, y) || dreadAt(S, x, y, 40)) continue;
    const p = { x, y };
    if (d > 186 || !streetClear(g, p, 10) || townKeepsOut(S, p)) continue; // Ж4
    const strip = fieldPlan(g, layout, p);
    if (!strip) continue;
    const sx = Math.cos(strip.angle), sy = Math.sin(strip.angle);
    let adj = 0;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (i + ox < 0 || i + ox >= N || j + oy < 0 || j + oy >= N || S.occ[c + ox + oy * N] !== g.id) continue;
      adj += 0.12 + 0.45 * Math.abs(ox * sx + oy * sy);
    }
    const fert = t === 'r' ? 1 : 0.6;
    let v = fert * 2 - d / 110 + adj + strip.fit - (S.road[c] ? 1 : 0);
    if (v <= bv) continue;
    if (fordOnWay(S, g.home, p) && (v -= 1.5) <= bv) continue; // Ж4: the ploughmen would wade the river each day
    const shape = fieldStrip(S, c, p, strip.angle, strip.yard, layout.type);
    if (fieldFits(S, g, p, shape)) { bv = v; best = { kind: 'field', x, y, c, fert, prog: 0, need: 40, strip: shape }; }
  }
  if (best) { forestLand(S, best.c, FOREST.open); S.occ[best.c] = g.id; if (S.own) S.own[best.c] = g.id; best.owner = g.land === 'private' ? g.leader : null; }
  return best;
}
function finishSite(S, g) {
  const st = g.site; g.site = null;
  if (st.started !== undefined) durNote(S, 'build_' + st.kind, S.tick - st.started);
  if (st.kind === 'upkeep') { finishUpkeep(S, g, st); return; }
  if (YARD_WORKS.has(st.kind)) { yardFinish(S, g, st); return; }
  if (st.kind === 'clear') { clearFinish(S, g, st); return; } // Л2
  if (MILL_WORKS.has(st.kind)) { millFinish(S, g, st); return; } // Б3б
  if (FORT_WORKS.has(st.kind)) { fortFinish(S, g, st); return; } // Б6
  if (MEET_WORKS.has(st.kind)) { meetFinish(S, g, st); return; } // Б5
  if (CRAFT_WORKS.has(st.kind)) { finishCraftSite(S, g, st); return; } // Б4а
  if (HERD_WORKS.has(st.kind)) { finishHerdSite(S, g, st); return; } // Б2б
  if (HOLY_WORKS.has(st.kind)) { holyFinish(S, g, st); return; } // Б7
  if (st.kind === 'house') {
    g.houses.push({ ...placedSite(st), built: S.tick, ...(st.plotPlan ? { plotPlan: st.plotPlan } : {}), ...(st.earth ? { earth: true } : {}), ...(st.lot ? { lot: st.lot } : {}) });
    if (st.lot) townHold(S, g, g.houses[g.houses.length - 1]); // Ж4
    yardFinish(S, g, st);
    if (st.wattles) {
      g.wattleHomes = (g.wattleHomes || 0) + 1;
      S.stats.wattleHomes = (S.stats.wattleHomes || 0) + 1;
      if (g.wattleHomes === 1) note(S, 'house', `В «${g.name}» ставят мазанку из хвороста и земли`, st.x, st.y, g.hue, {
        why: 'Брёвен для сруба не хватило. Часть хвороста оставили на плетёный каркас, стены обмазали землёй.',
        gs: [g.id], who: st.forH ? [st.forH] : undefined, causes: g.forestCut ? [g.forestCut] : undefined
      });
    }
    const k = g.houses.length;
    if (k === 5 || k === 10 || k === 15) log(S, 'milestone', `Поселение «${g.name}» разрастается до ${k} домов`, g.home.x, g.home.y, g.hue, { why: `В деревне ${g.members.length} человек, под крышей могут зимовать ${k * 4}. ${st.wattles ? 'Последний дом сплели из хвороста и обмазали землёй.' : `Для последнего дома строители принесли ${st.materials?.wood ?? 6} заготовок дерева и отработали на площадке.`}`, gs: [g.id] });
  } else if (st.kind === 'workshop') {
    addBuilding(S, g, st);
    const first = !S.firstWorkshop; S.firstWorkshop = true;
    log(S, 'tech', first ? `Первая мастерская в мире: «${g.name}» начинает делать орудия` : `«${g.name}» строит мастерскую`, st.x, st.y, g.hue, { first, why: `Камень с холмов и брёвна из леса превращаются в орудия. С орудием любая работа идёт на половину быстрее, но орудия изнашиваются, и камень с деревом нужны постоянно. Холмы у «${g.name}» в ${cells(g.stoneDist)} от поселения.`, gs: [g.id] });
  } else if (st.kind === 'palisade') {
    addBuilding(S, g, st, st.layout);
    S.wallV = (S.wallV || 0) + 1;
    const ring = st.layout.ring, gn = st.layout.gates.length;
    log(S, 'tech', ring ? `«${g.name}» обносит дворы частоколом` : `«${g.name}» заканчивает участок частокола`, st.x, st.y, g.hue, {
      why: sent(ring ? [`боятся «${st.layout.threatName}»`, `${st.layout.posts} кольев из ${st.wood} заготовок дерева`, `ворота в ${gn} ${pl(gn, 'месте', 'местах', 'местах')}: там, где улица и дороги выходят в поле`, 'теперь в деревню входят только через ворота']
        : [`ограда прикрывает жилые дворы со стороны «${st.layout.threatName}»`, `${st.layout.posts} кольев из ${st.wood} заготовок дерева`, st.layout.gates.length ? 'на улице оставили проезд' : 'тропы остались открыты']),
      gs: [g.id],
    });
  } else if (st.kind === 'shrine') {
    const shrine = addBuilding(S, g, st);
    S.faiths = S.faiths || {};
    const partner = S.groups.find(o => o !== g && o.faith && o.home && (S.routes[key(o.id, g.id)] || (S.hostility[key(o.id, g.id)] || 0) < 0.2 && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 300));
    const why0 = sent([g.famY !== undefined ? 'голодные зимы' : '', g.warsLost ? 'проигранные битвы' : '', 'люди ищут смысл в бедах', 'святилище утешает: обиды копятся на треть медленнее, а власть вождя кажется законнее', 'жрец кормится подношениями']);
    if (!g.faith && partner && rnd(S) < 0.6) {
      villageConvert(S, g, partner.faith); const fn = S.faiths[g.faith];
      log(S, 'faith', `«${g.name}» ставит святилище и принимает ${faithCase(fn, 'acc')} от соседей из «${partner.name}»`, st.x, st.y, fn.hue, { why: why0, gs: [g.id, partner.id] });
    } else if (!g.faith) {
      const nearRiver = riverDist(S, g.home.x, g.home.y) < 120, h = nearestHill(S, g.home), fc = nearestForest(S, g.home);
      const kind = nearRiver ? 'культ Реки' : h.d < 150 ? 'культ Горы' : fc !== null && Math.hypot((fc % N) * CS - g.home.x, Math.floor(fc / N) * CS - g.home.y) < 80 ? 'культ Леса' : (g.warsWon > g.warsLost ? 'культ Огня' : 'культ Предков');
      const same = Object.values(S.faiths).filter(f => f.base === kind).length;
      const id = 'f' + (Object.keys(S.faiths).length + 1);
      S.faiths[id] = { name: same ? `${kind} (${['северный', 'новый', 'южный', 'истинный', 'старый'][same % 5]})` : kind, base: kind, hue: (g.hue + 180) % 360, founded: S.tick, by: g.id, usury: rnd(S) < 0.4 ? 'ban' : 'ok' };
      giveCharacter(S, S.faiths[id], g); villageConvert(S, g, id);
      const first = !S.firstFaith; S.firstFaith = true;
      log(S, 'faith', first ? `Первая вера в мире: в «${g.name}» рождается ${S.faiths[id].name}` : `В «${g.name}» рождается ${S.faiths[id].name}`, st.x, st.y, S.faiths[id].hue, { first, why: why0 + ` Чему поклоняться, подсказывает место: ${nearRiver ? 'река рядом кормит и топит' : h.d < 150 ? 'над деревней нависают холмы' : 'деревню окружает лес'}.`, gs: [g.id] });
    }
    else { const f = S.faiths[g.faith]; holyStats(S).shrines++; note(S, 'faith', `«${g.name}» ставит своё святилище`, st.x, st.y, f ? f.hue : g.hue, { why: f ? `деревня держится ${faithCase(f, 'gen')} и выросла: молиться ходить больше некуда` : 'деревне нужно своё святое место', gs: [g.id] }); } // Б7
    if (g.faith) shrine.owner = { type: 'faith', id: g.faith };
  } else if (st.kind === 'bridge') {
    for (const c of st.cells) S.bridge[c] = g.id; S.navV++; g.bridgeAt = S.tick;
    (S.bridgePlans ||= []).push(addBuilding(S, g, st, { cells: st.cells, approaches: st.approaches }));
    const first = !S.firstBridge; S.firstBridge = true;
    const crossings = Math.max(g.cross || 0, g.cross12 || 0);
    log(S, 'bridge', first ? `Первый мост в мире: «${g.name}» перекидывает мост через реку` : `«${g.name}» строит мост через реку`, st.x, st.y, g.hue, { first, why: sent([`за год жители ${crossings} ${pl(crossings, 'раз', 'раза', 'раз')} переходили реку вброд или по льду`, g.drowned ? `${g.drowned} ${pl(g.drowned, 'человек утонул', 'человека утонули', 'человек утонули')}` : 'брод опасен, особенно в половодье', 'мост — это брёвна и недели работы, зато по нему ходят без риска и вдвое быстрее', 'теперь по мосту пойдут и чужие: торговцы и войска']), gs: [g.id] });
  } else if (st.kind === 'pier') {
    addBuilding(S, g, st, { water: st.water });
    S.stats.seaPiers = (S.stats.seaPiers || 0) + 1;
    log(S, 'tech', `«${g.name}» ставит пристань`, st.x, st.y, g.hue,
      { why: 'Лодки больше не нужно каждый раз стаскивать с песка. Здесь садятся в лодки и выгружают рыбу.', gs: [g.id] });
  } else if (st.kind === 'fboat') {
    const boats = realFishingBoats(g);
    g.fboats = (g.fboats || 0) + 1;
    realFishingBoats(g);
    boats.at(-1).built = S.tick;
    S.stats.seaBoatsBuilt = (S.stats.seaBoatsBuilt || 0) + 1;
    if (!S.firstFboat) { S.firstFboat = true; log(S, 'tech', `Первая рыбацкая лодка: «${g.name}» выходит в море`, st.x, st.y, g.hue, { first: true, why: 'Рыба у берега быстро кончается, а в море её больше. На лодке двое рыбаков ловят за день столько, сколько с берега за неделю. Но море опасно: в шторм лодки не возвращаются.', gs: [g.id] }); }
  } else if (st.kind === 'well') {
    const ok = rnd(S) < wellOk(S, st.x, st.y);
    if (ok) addBuilding(S, g, st, { t: S.tick, depth: wellOk(S, st.x, st.y) > 0.9 ? 1 : 0.5, dry: false });
    const first = ok && !S.firstWell; if (ok) S.firstWell = true;
    log(S, 'well', ok ? (first ? `Первый колодец в мире: «${g.name}» копает свой колодец` : `«${g.name}» копает колодец`) : `«${g.name}» копает колодец, но до воды не докапывается`, st.x, st.y, g.hue, { first, why: sent([`до воды ${Math.round(g.wd || 0)} шагов: каждый день ${g.wNeed || 0} ${pl(g.wNeed || 0, 'человек', 'человека', 'человек')} только носят воду`, ok ? 'теперь вода прямо в деревне, и руки освобождаются для полей' : 'здесь глубоко до воды: в низине у реки копать легче', ok && wellOk(S, st.x, st.y) < 0.9 ? 'колодец неглубокий и в засуху может пересохнуть' : '']), gs: [g.id] });
  } else if (st.kind === 'repair') {
    const hh = g.houses[st.idx]; if (hh) { hh.ruined = false; yardRepaired(S, hh, g); }
  } else if (st.kind === 'granary') {
    addBuilding(S, g, st);
    const first = !S.firstGranary; S.firstGranary = true;
    log(S, 'tech', first ? `Первый амбар в мире: «${g.name}» учится хранить урожай` : `«${g.name}» строит амбар`, st.x, st.y, g.hue, { why: `Без амбара запасы гниют: полтора процента в месяц. В амбаре — в пять раз медленнее, и урожай доживает до весны. В «${g.name}» скопилось ${Math.round(g.treasury)} еды.`, gs: [g.id] });
  } else g.fields.push({ x: st.x, y: st.y, c: st.c, fert: st.fert, ...(st.strip ? { angle: st.strip.angle, strip: st.strip } : {}) });
}
function nearestHill(S, p, g) {
  let best = null, bd = 1e9;
  for (let c = 0; c < S.ter.length; c++) { if (S.ter[c] !== 'h' || !usable(S, c, g)) continue; const d = Math.hypot((c % N) * CS + 10 - p.x, Math.floor(c / N) * CS + 10 - p.y); if (d < bd) { bd = d; best = c; } }
  return bd < 360 ? { c: best, d: bd } : { c: null, d: bd };
}
function placedSite({ x, y, angle, footprint, entrance, frontage, id, started, materials, approvedBy }) {
  return { x, y, angle, footprint, entrance, frontage, id, started, materials, approvedBy };
}
const CARGO_JOB = { food: 'farm', wood: 'wood', fuel: 'wood', stone: 'stone', clay: 'digClay', ore: 'digOre', charWood: 'burnCharcoal', hay: 'hay' };
const HAUL = 2.5, CAP = { food: 4, wood: 3, fuel: 4, stone: 2, clay: 2, ore: 3, charWood: 4, hay: 4 };
function load(m, k, v) { if (m.lk && m.lk !== k && m.load > 0) return; m.lk = k; m.load = (m.load || 0) + v; if (m.load >= CAP[k]) m.haul = true; }
function storeOf(g, k) { return k === 'food' && g.granary ? g.granary : k === 'stone' && g.workshop ? g.workshop : k === 'charWood' ? craftBuilding(g, 'charcoal') || g.home : k === 'hay' ? hayStore(g) : g.home; }
function deliver(S) {
  const winter = seasonOf(S.tick, S.climate) === 0;
  for (const a of S.agents) {
    if (!a.load) continue;
    const g = a.group && S._groupsById[a.group];
    if (!g || !g.home) { a.load = 0; a.haul = false; a.lk = null; continue; }
    const st = a.haul && storeOf(g, a.lk);
    if (st && within(a.x - st.x, a.y - st.y, 16)) {
      addStock(g, a.lk, a.load);
      if (a.lk === 'hay') hayDelivered(S, g, a, a.load);
      a.load = 0; a.haul = false; a.lk = null;
    }
    else if (!a.haul && winter && a.lk === 'food' && a.job !== 'gather') a.haul = true;
    else if (!a.haul && a.job === 'wood' && (a.lk === 'wood' || a.lk === 'fuel') &&
      (a.lk !== (a.firewood ? 'fuel' : 'wood') || (a.lk === 'fuel' ? g.fuelCell : g.woodCell) == null)) a.haul = true;
    else if (!a.haul && (a.lk === 'clay' || a.lk === 'ore' || a.lk === 'charWood') && !craftTarget(S, g, CARGO_JOB[a.lk])) a.haul = true;
    else if (!a.haul && a.lk === 'hay' && !hayTarget(S, g, a)) a.haul = true;
    else if (!a.haul && a.job !== (a.lk === 'food' && a.job === 'gather' ? 'gather' : CARGO_JOB[a.lk])) a.haul = true;
  }
}
/* ---------- Settlement geometry shared by the simulation and both map views ---------- */
function siteLand(S, x, y, highGround = false) {
  if (x < 12 || x > 988 || y < 12 || y > 988) return false;
  const t = S.ter[cellAt(x, y)];
  return t !== 's' && t !== 'w' && (highGround || t !== 'h');
}
function lineOnLand(S, a, b) {
  if (!siteLand(S, a.x, a.y) || !siteLand(S, b.x, b.y)) return false;
  const marks = [0, 1];
  for (const axis of ['x', 'y']) {
    const low = Math.min(a[axis], b[axis]), high = Math.max(a[axis], b[axis]);
    for (let p = (Math.floor(low / CS) + 1) * CS; p < high; p += CS) marks.push((p - a[axis]) / (b[axis] - a[axis]));
  }
  marks.sort((u, v) => u - v);
  for (let i = 1; i < marks.length; i++) {
    const t = (marks[i - 1] + marks[i]) / 2;
    if (!siteLand(S, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
  }
  return true;
}
function alongStreet(g, along, across = 0) {
  const { ux, uy } = g.plan;
  return { x: g.home.x + along * ux - across * uy, y: g.home.y + along * uy + across * ux };
}
function streetFor(S, g) {
  const ends = [-1, 1].map(direction => {
    let last = 0;
    for (let n = 4; n <= 144; n += 4) {
      const p = alongStreet(g, n * direction);
      if (!lineOnLand(S, alongStreet(g, last * direction), p)) break;
      last = n;
    }
    return alongStreet(g, last * direction);
  });
  return { a: ends[0], b: ends[1], width: 6 };
}
function streetApproach(S, g) {
  const h = cellAt(g.home.x, g.home.y), ci = h % N, cj = Math.floor(h / N);
  let point = null, best = 0;
  for (let j = Math.max(0, cj - 7); j <= Math.min(N - 1, cj + 7); j++) {
    for (let i = Math.max(0, ci - 7); i <= Math.min(N - 1, ci + 7); i++) {
      const c = j * N + i, road = S.road[c], wear = S.wear[c];
      if (!road && wear < 80) continue;
      const x = i * CS + CS / 2, y = j * CS + CS / 2, d = Math.hypot(x - g.home.x, y - g.home.y);
      if (d < 28 || d > 144 || !siteLand(S, x, y)) continue;
      const score = (1 + 2 * road + Math.min(wear, 520) / 150) / (1 + d / 50);
      if (score <= best || !reach(S, g.home.x, g.home.y, x, y)) continue;
      best = score;
      point = { x, y };
    }
  }
  const destination = point || waterSrc(S, g);
  if (!destination) return null;
  const path = getPath(S, h, cellAt(destination.x, destination.y));
  if (!path || path.length < 2) return null;
  const first = path[Math.min(2, path.length - 1)];
  return {
    x: (first % N) * CS + CS / 2, y: Math.floor(first / N) * CS + CS / 2,
    toward: point ? 'тропе' : 'воде',
  };
}
function distanceToSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const u = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - dx * u, p.y - a.y - dy * u);
}
function streetClear(g, p, width) {
  if (g.geometry?.type === (g.planType || 'street') && g.geometry.since === (g.planSince || 0)) return !nearPlanPath(g.geometry, p, width);
  const street = g.plan?.street;
  return !street || distanceToSegment(p, street.a, street.b) >= street.width / 2 + width;
}
function lineCrossing(a, b, c, d) {
  const x = b.x - a.x, y = b.y - a.y, u = d.x - c.x, v = d.y - c.y;
  const den = x * v - y * u;
  if (Math.abs(den) < 1e-8) return null;
  const dx = c.x - a.x, dy = c.y - a.y;
  const t = (dx * v - dy * u) / den, q = (dx * y - dy * x) / den;
  return t > 0 && t < 1.000001 && q >= 0 && q <= 1 ? t : null;
}

// Ф7: a palisade is a closed ring round the village's dwellings, not a stretch of wall facing the enemy. It runs a few
// steps outside the yards, closes on the sea where the village stands on the shore (the sea is the one barrier no one
// walks round; a river is forded or crossed on the ice, so the ring does not end on it), and opens in gates where the
// street and the roads cross it. Where the ring would cut through a yard, a field or a building of the village, these
// are taken in. A village that has not the timber or the hands for its whole core rings a smaller one, or waits.
const RING_MARGIN = 6, RING_GATE = 9, RING_STEP = 3;
function rectCorners(r) {
  const ax = r.w * r.u0, ay = r.w * r.u1, bx = -r.d * r.u1, by = r.d * r.u0;
  return [{ x: r.x + ax + bx, y: r.y + ay + by }, { x: r.x + ax - bx, y: r.y + ay - by }, { x: r.x - ax - bx, y: r.y - ay - by }, { x: r.x - ax + bx, y: r.y - ay + by }];
}
// the convex hull of points (Andrew's monotone chain), counter-clockwise
function hull(points) {
  const P = points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  if (P.length < 3) return P;
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [], upper = [];
  for (const p of P) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
function insidePoly(poly, p) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
// the ring round a set of contours: their hull, pushed out by the margin
function ringOutline(rects) {
  const pts = [];
  for (const r of rects) for (const c of rectCorners(r)) for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4; pts.push({ x: c.x + Math.cos(a) * RING_MARGIN, y: c.y + Math.sin(a) * RING_MARGIN });
  }
  // a short side is folded into its neighbours: the posts follow a few long lines
  const H = hull(pts), out = [];
  for (const p of H) if (!out.length || dist(out[out.length - 1], p) >= 5) out.push(p);
  if (out.length > 2 && dist(out[0], out[out.length - 1]) < 5) out.pop();
  return out;
}
// the walk round a closed outline, every RING_STEP: where it is, which side of the outline and how far along
function ringSamples(poly) {
  const out = [];
  let along = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], len = dist(a, b), n = Math.max(1, Math.ceil(len / RING_STEP));
    for (let k = 0; k < n; k++) out.push({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n, side: i, s: along + len * k / n });
    along += len;
  }
  return { samples: out, length: along };
}
// the posts of the ring: the outline without its gates and without what lies on the sea
function ringSegments(poly, cuts) {
  const segments = [];
  let along = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], len = dist(a, b);
    let parts = [[along, along + len]];
    for (const [c0, c1] of cuts) parts = parts.flatMap(([u, v]) => c1 <= u || c0 >= v ? [[u, v]] : [[u, Math.max(u, c0)], [Math.min(v, c1), v]].filter(([x, y]) => y - x > 0.5));
    for (const [u, v] of parts) {
      const at = t => ({ x: a.x + (b.x - a.x) * (t - along) / len, y: a.y + (b.y - a.y) * (t - along) / len });
      segments.push({ a: at(u), b: at(v) });
    }
    along += len;
  }
  return segments;
}
function wallSite(S, g) {
  const existing = g.fortifications || [], K = BUILD_KINDS.palisade;
  if (existing.some(w => w.ring)) { delete g.wallWood; return null; } // the ring stands
  if (existing.length && S.tick - existing[existing.length - 1].built < 360) return null;
  const foes = S.groups.filter(o => o !== g && o.home && !allied(S, g.id, o.id) && dist(g.home, o.home) < 460)
    .map(o => ({ o, threat: S.wars.some(w => w.att === o.id && w.def === g.id) ? 2 : S.hostility[key(g.id, o.id)] || 0 }))
    .filter(({ threat }) => threat > 0.6)
    .sort((a, b) => b.threat - a.threat || dist(g.home, a.o.home) - dist(g.home, b.o.home));
  if (!foes.length) return null;
  const foe = foes[0].o;
  // the village's own ground: what the ring keeps outside its posts, or takes in
  const mine = [];
  for (const h of g.houses) if (!h.ruined) { mine.push({ at: h, rects: [...houseContours(h), ...(h.angle !== undefined ? [houseYard(h)] : [])] }); }
  for (const b of g.builds) if (b.state !== 'ruin' && pointBuilding(b)) { const r = buildContours(b); if (r.length) mine.push({ at: b, rects: r }); }
  for (const f of g.fields) mine.push({ at: f, rects: [fieldContour(f)], field: true });
  const others = S.groups.filter(o => o !== g && o.home && !o.dead && dist(o.home, g.home) < 300);
  const theirs = others.flatMap(o => [...o.houses.filter(h => !h.ruined).flatMap(h => houseContours(h)), ...o.builds.filter(b => b.state !== 'ruin').flatMap(b => buildContours(b)), ...o.fields.map(f => fieldContour(f))]);
  const pending = S.groups.filter(o => o !== g && o.home && !o.dead && o.site?.kind === 'palisade' && o.site.layout?.segments?.length &&
    dist(o.home, g.home) < 200).map(o => ({ g: o, segments: o.site.layout.segments }));
  let dry = null, taken = null, reached = null, cheapest = null;
  const n = g.members.length;
  // the dwellings first; the smaller cores are tried when the larger cannot be had
  for (const R of [80, 60, 45, 32]) {
    const core = new Set(mine.filter(m => !m.field && m.at.x !== undefined && dist(m.at, g.home) < R));
    // the ring is for the dwellings: at least half the living yards are in it, or this ring is not worth raising
    const homes = mine.filter(m => g.houses.includes(m.at)).length;
    if (!homes || [...core].filter(m => g.houses.includes(m.at)).length * 2 < homes) continue;
    let poly = null, ok = false;
    for (let round = 0; round < 5; round++) {
      poly = ringOutline([fpRect(g.home.x, g.home.y, 8, 8), ...[...core].flatMap(m => m.rects)]);
      if (poly.length < 3) break;
      // what the ring now cuts: taken in, or the ring is given up
      const segs = poly.map((p, i) => fpSegment(p, poly[(i + 1) % poly.length], 2, FP_GAP));
      const cut = mine.filter(m => !core.has(m) && m.rects.some(r => segs.some(q => fpOverlap(q, r))));
      if (!cut.length) { ok = true; break; }
      for (const m of cut) core.add(m);
    }
    if (!ok || poly.length < 3) continue;
    const { samples, length } = ringSamples(poly);
    if (length > 900) continue;
    // the ring keeps to the village's own land and off the river; on the sea it is not built
    let wet = false, foreign = false;
    const cuts = [];
    for (const p of samples) {
      const c = cellAt(p.x, p.y), t = S.ter[c];
      if (!t || (t === 'w' && !S.bridge[c])) { wet = true; break; }
      if (t === 's') { cuts.push([p.s - RING_STEP / 2, p.s + RING_STEP / 2]); continue; }
      if (!usable(S, c, g)) { foreign = true; break; }
    }
    if (wet || foreign) continue;
    if (others.some(o => insidePoly(poly, o.home)) || theirs.some(r => poly.some((p, i) => fpOverlap(fpSegment(p, poly[(i + 1) % poly.length], 2, FP_GAP), r)))) continue;
    if (g.cemetery && poly.some((p, i) => distanceToSegment(g.cemetery, p, poly[(i + 1) % poly.length]) < 8)) continue;
    // the gates: where the street of the village and the roads and tracks cross the ring; every road gets its gate
    const street = planOf(S, g).street, ways = [];
    const along = (side, p) => { let s0 = 0; for (let i = 0; i < side; i++) s0 += dist(poly[i], poly[(i + 1) % poly.length]); return s0 + dist(poly[side], p); };
    const meet = (a, b, w) => { for (let i = 0; i < poly.length; i++) { const u = poly[i], v = poly[(i + 1) % poly.length], t = lineCrossing(u, v, a, b); if (t !== null) { const p = { x: u.x + (v.x - u.x) * t, y: u.y + (v.y - u.y) * t }; ways.push({ p: { ...p, side: i, s: along(i, p) }, w }); } } };
    if (street) meet(street.a, street.b, 4);
    if (g.geometry?.paths) for (const path of g.geometry.paths) for (let i = 1; i < path.points.length; i++) meet(path.points[i - 1], path.points[i], 3);
    for (const t of S.trails || []) if (!t.trace && (t.level === 'road' || t.level === 'track')) for (let i = 1; i < t.pts.length; i++) meet(t.pts[i - 1], t.pts[i], t.level === 'road' ? 2 : 1);
    const gates = [];
    for (const { p, w } of ways.sort((a, b) => b.w - a.w || a.p.s - b.p.s)) {
      if (S.ter[cellAt(p.x, p.y)] === 's') continue;
      if (gates.some(q => Math.min(Math.abs(q.s - p.s), length - Math.abs(q.s - p.s)) < 16)) continue;
      if (cuts.some(([c0, c1]) => p.s > c0 - RING_GATE && p.s < c1 + RING_GATE)) continue;
      if (w < 2 && gates.length >= 4) continue; // a track gets a gate while there are few; a road always does
      gates.push(p);
    }
    // no road crosses it: one gate on the side of the fields, or of the home's nearest open ground
    if (!gates.length) {
      const toward = g.fields.length ? g.fields.reduce((m, f) => dist(f, g.home) < dist(m, g.home) ? f : m) : foe.home;
      const p = samples.filter(q => S.ter[cellAt(q.x, q.y)] !== 's').sort((a, b) => dist(a, toward) - dist(b, toward))[0];
      if (p) gates.push(p);
    }
    if (!gates.length) continue;
    const gateCuts = gates.map(q => [q.s - RING_GATE / 2, q.s + RING_GATE / 2]);
    const gateAt = q => { const i = q.side, a = poly[i], b = poly[(i + 1) % poly.length]; return { x: q.x, y: q.y, width: RING_GATE, angle: Math.atan2(b.y - a.y, b.x - a.x) }; };
    // a cut that runs over the start of the outline goes on at its end, and the other way round
    const wrap = [...cuts, ...gateCuts].flatMap(([c0, c1]) => c0 < 0 ? [[0, c1], [length + c0, length]] : c1 > length ? [[c0, length], [0, c1 - length]] : [[c0, c1]]);
    const segments = ringSegments(poly, wrap.sort((a, b) => a[0] - b[0])).filter(q => dist(q.a, q.b) > 1);
    if (!segments.length) continue;
    const posts = segments.reduce((m, q) => m + Math.ceil(dist(q.a, q.b) / 1.55), 0);
    const wood = Math.ceil(posts / K.postsPerWood) + gates.length * K.gateWood, need = K.need + posts * K.postWork;
    // the timber is there and the hands can raise it within a season; else a smaller ring, or later
    if (wood > g.wood || need > n * 18) { if (!cheapest || wood < cheapest) cheapest = wood; continue; }
    const gateList = gates.map(gateAt), first = gateList[0];
    const work = { x: first.x + (g.home.x - first.x) / dist(first, g.home) * 4, y: first.y + (g.home.y - first.y) / dist(first, g.home) * 4 };
    const entrance = { x: first.x, y: first.y };
    if (!usable(S, cellAt(work.x, work.y), g) || !reach(S, g.home.x, g.home.y, work.x, work.y)) continue;
    if (!(dry ||= dryApproaches(S, pending))(g.home, entrance)) continue; // Ф4: the works are reached without a ford
    const layout = { segments, gates: gateList, ring: true, outline: poly, posts, height: 11, threatId: foe.id, threatName: foe.name };
    const site = { kind: 'palisade', ...work, entrance, angle: gateList[0].angle, footprint: { width: length, depth: K.fp[1] }, prog: 0, need, wood, layout };
    if (!siteClear(S, g, site, taken ||= fpTaken(S))) continue; // Ф4: the posts keep off every building and yard
    // Ф4/Ф7: every building, yard and field of the village and of its neighbours that is reached now is reached through
    // the gates once the ring stands, and the neighbours' homes too: the roads go on through the gates
    reached ||= [...others.flatMap(o => o.houses.filter(h => !h.ruined).map(h => ({ home: o.home, way: [h.entrance || h] }))),
      ...g.houses.filter(h => !h.ruined).map(h => ({ home: g.home, way: [h.entrance || h] })),
      ...g.fields.map(f => ({ home: g.home, way: [f] })),
      ...g.builds.filter(b => b.state !== 'ruin' && pointBuilding(b)).map(b => ({ home: g.home, way: [b.entrance || b] })),
      ...others.map(o => ({ home: g.home, way: [o.home] }))].filter(({ home, way }) => way.some(q => dry(home, q)));
    const walled = dryApproaches(S, pending.concat([{ g, segments }]));
    if (!reached.every(({ home, way }) => way.some(q => walled(home, q)))) continue;
    delete g.wallWood;
    return site;
  }
  if (cheapest) g.wallWood = cheapest; else delete g.wallWood; // the timber a ring would want: the village gathers it (jobs)
  return null;
}

function wallCover(g, from) {
  if (!from || !g.home) return false;
  // Ф7: a closed ring covers the village from every side, its gates shut; a single stretch only from the side it faces
  return g.fortifications?.some(wall => wall.ring || wall.segments.some(({ a, b }) => lineCrossing(g.home, from, a, b) !== null));
}

function wallCells(S) {
  if (S._wallCells && S._wallV === S.wallV) return S._wallCells;
  const cells = [];
  for (const g of S.groups) for (const wall of g.fortifications || []) for (const segment of wall.segments) {
    const { a, b } = segment;
    const x0 = (cellAt(Math.min(a.x, b.x) - 6, 0) % N), x1 = (cellAt(Math.max(a.x, b.x) + 6, 0) % N);
    const y0 = (cellAt(0, Math.min(a.y, b.y) - 6) / N) | 0, y1 = (cellAt(0, Math.max(a.y, b.y) + 6) / N) | 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) (cells[y * N + x] ||= []).push(segment);
  }
  S._wallV = S.wallV;
  return S._wallCells = cells;
}
/* ---------- Village plan geometry (Б8б) ---------- */
function planPoint(p, a, r) {
  return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
}

function planAngle(from, to) { return Math.atan2(to.y - from.y, to.x - from.x); }

function planFrontage(p, outward, setback = 14) {
  return { ...planPoint(p, outward, setback), angle: outward + Math.PI / 2,
    entrance: planPoint(p, outward, setback - 5), frontage: p };
}

function localPlanPath(S, g, a, b) {
  if (!lineOnLand(S, a, b)) return false;
  const walls = wallCells(S);
  let last = a;
  const steps = Math.max(1, Math.ceil(dist(a, b) / 5));
  for (let i = 0; i <= steps; i++) {
    const x = a.x + (b.x - a.x) * i / steps, y = a.y + (b.y - a.y) * i / steps;
    const p = { x, y };
    if (S.occ[cellAt(x, y)] || wallBetween(walls, last, p) || g.cemetery && within(x - g.cemetery.x, y - g.cemetery.y, 13)) return false;
    last = p;
  }
  return true;
}

function clippedLane(S, g, start, angle, length) {
  let end = start;
  for (let n = 5; n <= length; n += 5) {
    const p = planPoint(start, angle, n);
    if (!localPlanPath(S, g, end, p) || g.houses.some(h => !h.ruined && distanceToSegment(h, end, p) < 8)) break;
    end = p;
  }
  return end;
}

function shorePlan(S, g, landing) {
  // Derive a shore normal from the nearest sea cell, then survey parallel stations inland.
  const c = cellAt(landing.x, landing.y), ix = c % N, iy = Math.floor(c / N);
  let sea = null, best = 1e9;
  for (let j = Math.max(0, iy - 4); j <= Math.min(N - 1, iy + 4); j++) for (let i = Math.max(0, ix - 4); i <= Math.min(N - 1, ix + 4); i++) {
    const k = j * N + i;
    if (S.ter[k] !== 's') continue;
    const p = cellCenter(k), d = dist(p, landing);
    if (d < best) { best = d; sea = p; }
  }
  const inland = planAngle(sea || landing, sea ? landing : g.home), tangent = inland + Math.PI / 2;
  const row = [];
  for (let k = -8; k <= 8; k++) {
    const station = planPoint(landing, tangent, k * 18);
    let previous = null;
    for (let d = -65; d <= 50; d += 3) {
      const p = planPoint(station, inland, d), t = S.ter[cellAt(p.x, p.y)];
      if (previous === 's' && (t === 'b' || t === 'g' || t === 'r' || t === 'f')) {
        const front = planPoint(p, inland, 8);
        if (siteLand(S, front.x, front.y)) row.push({ ...front, station: k });
        break;
      }
      previous = t;
    }
  }
  const paths = [];
  for (let i = 1; i < row.length; i++) {
    const a = row[i - 1], b = row[i];
    if (b.station === a.station + 1 && dist(a, b) <= 34 && localPlanPath(S, g, a, b)) paths.push({ kind: 'shore', width: 4, points: [a, b] });
  }
  return { row, paths, inland };
}

function villageLayout(S, g) {
  if (townable(g)) return townLayout(S, g); // Ж4: the elder's streets and lots
  const plan = planOf(S, g), type = g.planType || 'street', since = g.planSince || 0;
  const previous = g.geometry;
  const priorLane = previous?.type === type && previous.since === since && previous.phase;
  const phase = type === 'street' && (priorLane || g.houses.length >= 8 || g.members.length >= 28) ? 1 : 0;
  const landing = type === 'shore' ? g.landing || beachNear(S, g.home.x, g.home.y, 170) : null;
  if (previous?.type === type && previous.since === since && previous.phase === phase &&
      previous.landing?.x === landing?.x && previous.landing?.y === landing?.y) return previous;

  const angle = Math.atan2(plan.uy, plan.ux);
  const well = type === 'cluster' && g.well && dist(g.home, g.well) <= 28 ? g.well : g.home;
  const center = { x: well.x, y: well.y };
  const layout = { type, since, phase, center, angle, landing, paths: [], common: null, row: [] };
  if (type === 'street') {
    const { a, b, width } = plan.street;
    layout.paths.push({ kind: 'street', points: [a, b], width });
    if (phase) {
      const perpendicular = angle + Math.PI / 2;
      const ends = [clippedLane(S, g, center, perpendicular + Math.PI, 85), clippedLane(S, g, center, perpendicular, 85)];
      if (dist(...ends) >= 25) layout.paths.push({ kind: 'lane', points: ends, width: 4 });
    }
  } else if (type === 'shore' && landing) {
    Object.assign(layout, shorePlan(S, g, landing));
  } else if (type === 'ring') {
    layout.common = { ...center, radius: 23, kind: 'pen' };
    for (const a of [angle, angle + Math.PI]) {
      const end = clippedLane(S, g, center, a, 60);
      if (dist(center, end) < 42) continue;
      layout.paths.push({ kind: 'exit', points: [center, end], width: 5 });
    }
  } else if (type === 'cluster') {
    layout.common = { ...center, radius: 13, kind: 'green' };
    for (let i = 0; i < 4; i++) {
      const a = angle + Math.PI * i / 2;
      const bend = clippedLane(S, g, center, a, 26);
      if (dist(bend, center) < 15) continue;
      const turn = (hash01(g.id * 41 + i) - 0.5) * 0.75;
      const end = clippedLane(S, g, bend, a + turn, 35);
      layout.paths.push({ kind: 'lane', points: [center, bend, end], width: 4 });
    }
  }
  return g.geometry = layout;
}

function nearPlanPath(layout, p, width) {
  for (const path of layout.paths) for (let i = 1; i < path.points.length; i++) {
    if (distanceToSegment(p, path.points[i - 1], path.points[i]) < width + path.width / 2) return true;
  }
  return false;
}

function radialPlots(g, layout) {
  const { type, center, angle } = layout, plots = [];
  const tiers = type === 'ring' ? [[44, 15], [51, 15], [70, 19]]
    : type === 'cluster' ? [[27, 8], [48, 14], [67, 18]] : [[37, 6], [66, 9], [96, 12], [128, 14]];
  for (let tier = 0; tier < tiers.length; tier++) {
    const [radius, count] = tiers[tier];
    for (let i = 0; i < count; i++) {
      const seed = g.id * 131 + tier * 47 + i;
      const bend = type === 'ring' ? 0 : (hash01(seed) - 0.5) * 0.35;
      const a = angle + 2 * Math.PI * (i + 0.45 * (tier % 2)) / count + bend;
      const r = radius + (type === 'ring' ? 0 : (hash01(seed + 592) - 0.5) * 9);
      if (type === 'ring' && layout.paths.some(path => Math.cos(a - planAngle(center, path.points[1])) > 0.967)) continue;
      const setback = type === 'ring' || type === 'cluster' ? 11 : 9;
      plots.push(planFrontage(planPoint(center, a, r - setback), a, setback));
    }
  }
  return plots;
}

function plotCandidates(S, g) {
  if (!g?.home) return [];
  if (townable(g)) return townCandidates(S, g).filter(p => localPlanPath(S, g, p.entrance, p.frontage)); // Ж4
  const layout = villageLayout(S, g), sites = [];
  if (layout.type === 'street') {
    for (let i = 0; i < 32; i++) { const site = plotPos(g, i); if (site) sites.push(site); }
    const lane = layout.paths.find(p => p.kind === 'lane');
    if (lane) {
      const [a, b] = lane.points, axis = planAngle(a, b);
      for (let d = 10; d < dist(a, b) - 5; d += 18) {
        const front = planPoint(a, axis, d);
        for (const side of [-1, 1]) sites.push(planFrontage(front, axis + side * Math.PI / 2, 13));
      }
    }
  } else if (layout.type === 'shore') {
    for (const front of layout.row) sites.push(planFrontage(front, layout.inland, 14));
  } else {
    sites.push(...radialPlots(g, layout));
  }
  const live = layout.type === 'hamlets' ? livingHouses(g) : [], taken = fpTakenCached(S), [hw, hd] = BUILD_KINDS.house.fp;
  return sites.filter(p => {
    if (!fpClear(S, [fpRect(p.x, p.y, hw, hd, p.angle ?? 0, FP_GAP)], { taken })) return false; // Ф4: a cottage's contour fits
    if (layout.common && dist(layout.common, p) < layout.common.radius + 7) return false;
    if (live.some(h => dist(h, p) < 22)) return false;
    return plotOk(S, g, p) && !houseForestBlocked(S, g, p) && localPlanPath(S, g, p.entrance, p.frontage);
  });
}

function planGeometry(S, g) {
  const geo = g?.town && g.town.o.x === g.home?.x && g.town.o.y === g.home?.y ? (g.geometry?.town === g.town.v && g.geometry.type === (g.planType || 'street') ? g.geometry : townGeometry(g)) : g?.geometry; // Ж4
  if (!geo) return null;
  const { type, since, common, row, paths } = geo;
  const approaches = [];
  for (const h of livingHouses(g)) {
    if (!h.entrance || !h.frontage) continue;
    const points = localPlanPath(S, g, h.frontage, h.entrance) ? [h.frontage, h.entrance] : [];
    if (h.plotPlan === 'hamlets' && points.length && localPlanPath(S, g, g.home, h.frontage)) {
      points.unshift(g.home);
    }
    if (points.length) approaches.push({ kind: 'yard', width: 2, house: h.id, points });
  }
  return { type, since, common, row, paths: paths.concat(approaches) };
}

function fieldPlan(g, layout, p) {
  const { type, angle, center } = layout;
  const d = dist(p, center);
  if (type === 'hamlets') {
    let yard = null, near = Infinity;
    for (const h of g.houses) {
      if (h.ruined) continue;
      const distance = dist(h, p);
      if (distance < near) { near = distance; yard = h; }
    }
    if (yard && (near < 21 || near > 85) || !yard && d < 45) return null;
    return { angle: planAngle(yard || center, p), yard: yard?.id, fit: yard ? Math.max(0, 0.65 - Math.abs(near - 36) / 80) : 0 };
  }
  if (type === 'street') {
    const x = p.x - center.x, y = p.y - center.y;
    const along = x * Math.cos(angle) + y * Math.sin(angle), side = y * Math.cos(angle) - x * Math.sin(angle);
    if (d < 48 || Math.abs(side) < 29 && Math.abs(along) < 122) return null;
    return { angle: Math.abs(along) < 122 ? angle + Math.PI / 2 : angle, fit: 0 };
  }
  if (type === 'shore' && layout.row.length) {
    const a = layout.inland, nearest = layout.row.reduce((best, q) => dist(q, p) < dist(best, p) ? q : best);
    const inland = (p.x - nearest.x) * Math.cos(a) + (p.y - nearest.y) * Math.sin(a);
    return inland < 31 ? null : { angle: a, fit: 0 };
  }
  const edge = type === 'ring' ? 61 : 48;
  return d < edge ? null : { angle: planAngle(center, p), fit: 0 };
}
/* ---------- Ж4 (Claude): the village by its elder's plan ---------- */
// A village that kept growing by "the best free place for the next house" looked scattered: every house had its own
// distance from the street and its own turn, the trodden ways ran between and under the houses. A real village of the
// period was laid out by its community: a street with yards of one width along it (the toft-and-croft rows of English
// and the Straßendorf and Angerdorf plans of German villages, Roberts 1996; Hamerow 2002), a green or a square by the
// well, and when one street was full a second one behind and parallel to it, yards back to back. Who keeps the plan is
// a person: the chief or an elder he names, the assembly where the assembly rules, a reeve under a prince. He decides
// where the next street goes and which plot a family gets; his character shows in the plan.
//
// Geometry: the streets run along one axis (u) through the square in the middle of the village (o = g.home). Street k
// lies k * gap across the axis; a lane across the axis through the square joins them. A street holds lots of one width
// on both sides; a house stands on its lot facing the street, its front on one line with its neighbours', its yard
// behind it. Lots are laid when a street is opened or lengthened and kept: they are data, the same on every page.
const TOWN = {
  lot: 16,        // the width of a lot along the street: the widest house (12) and a step on either side
  half: 3,        // half the width of a street
  setback: 3,     // from the edge of the street to the front of a house
  gap: 84,        // between two parallel streets: two rows of yards back to back, 39 deep each
  lane: 4,        // the width of the lane across the streets
  open: 3,        // how many lots each half of a new street holds on either side
  max: 112,       // and how far a street may be lengthened
  more: 32        // a street is lengthened by two lots on each end
};
const ELDER_WORD = { chief: 'староста', monarch: 'тиун', assembly: 'сход' };
function townStats(S) { return S.stats.town || (S.stats.town = { towns: 0, streets: 0, longer: 0, lots: 0, off: 0, commons: 0, commonsOff: 0, elders: 0 }); }
function townable(g) { return !!g.home && (!!g.town || g.planType !== 'hamlets'); }

// the axis of the streets: along the shore where the village lives by the sea, else the way the first street runs
function townAxis(S, g) {
  const plan = planOf(S, g);
  let a = Math.atan2(plan.uy, plan.ux);
  if (g.planType === 'shore' && g.landing && dist(g.landing, g.home) < 140) a = Math.atan2(g.landing.y - g.home.y, g.landing.x - g.home.x) + Math.PI / 2;
  return a;
}
const townAt = (T, k, t, across = 0) => ({ x: T.o.x + T.ux * t - T.uy * (k * TOWN.gap + across), y: T.o.y + T.uy * t + T.ux * (k * TOWN.gap + across) });

function townOf(S, g) {
  if (g.town && g.town.o.x === g.home?.x && g.town.o.y === g.home?.y) return g.town;
  if (!townable(g)) return null;
  const a = townAxis(S, g), sq = g.planType === 'ring' ? 20 : g.planType === 'cluster' ? 14 : 11;
  const T = g.town = { v: 0, o: { x: g.home.x, y: g.home.y }, ux: Math.cos(a), uy: Math.sin(a), sq, streets: [], lots: [], next: 1, elder: null, since: S.tick, word: ELDER_WORD.chief, full: -1e9 };
  townElder(S, g, true);
  townMain(S, g, T, a);
  townStats(S).towns++;
  return T;
}

// the main street: the way the village faces, or, where the land does not allow it, the turn that gives it most lots
function townMain(S, g, T, a) {
  let best = null;
  for (const turn of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4, Math.PI / 8, -Math.PI / 8, 3 * Math.PI / 8, -3 * Math.PI / 8]) {
    T.ux = Math.cos(a + turn); T.uy = Math.sin(a + turn);
    const p = townStreet(S, g, T, 0);
    if (p && (!best || p.lots.length > best.p.lots.length + 3)) best = { p, ux: T.ux, uy: T.uy };
    if (best && best.p.lots.length >= 10) break;
  }
  if (!best) { T.ux = Math.cos(a); T.uy = Math.sin(a); return false; }
  T.ux = best.ux; T.uy = best.uy;
  townCommit(S, g, T, best.p);
  return true;
}
// the halves of street k that can be laid on the land now: each half from the lane outward, a lot at a time
function townReach(S, g, T, k, from, to, dir) {
  const start = k ? TOWN.lane / 2 + 1 : T.sq + 1;
  let end = Math.max(start, from);
  while (end + TOWN.lot <= to) {
    const a = townAt(T, k, dir * end), b = townAt(T, k, dir * (end + TOWN.lot));
    if (!lineOnLand(S, a, b) || !usable(S, cellAt(b.x, b.y), g) || riverDist(S, b.x, b.y) < 14) break;
    end += TOWN.lot;
  }
  return end;
}
// a street to open (k new) or to lengthen (k open): its new ends and the lots it would bring
function townStreetForestCells(T, plan) {
  const { k, lo, hi } = plan;
  const rects = [fpSegment(townAt(T, k, -lo), townAt(T, k, hi), TOWN.half * 2)];
  if (k && !plan.longer) rects.push(fpSegment(townAt(T, k - Math.sign(k), 0), townAt(T, k, 0), TOWN.lane));
  return settlementForestCells(rects);
}
function townStreet(S, g, T, k, longer = false) {
  const st = T.streets.find(s => s.k === k);
  let plan;
  if (!st) {
    if (k) { // the lane must reach it across dry ground
      const a = townAt(T, k - Math.sign(k), 0), b = townAt(T, k, 0);
      if (!lineOnLand(S, a, b) || !usable(S, cellAt(b.x, b.y), g)) return null;
    }
    const open = (k ? TOWN.lane / 2 + 1 : T.sq + 1) + TOWN.open * TOWN.lot;
    const lo = townReach(S, g, T, k, 0, open, -1), hi = townReach(S, g, T, k, 0, open, 1);
    const lots = townLots(S, g, T, k, 0, lo, 0, hi);
    plan = { k, lo, hi, lots };
  } else {
    if (!longer) return null;
    const lo = townReach(S, g, T, k, st.lo, Math.min(TOWN.max, st.lo + TOWN.more), -1), hi = townReach(S, g, T, k, st.hi, Math.min(TOWN.max, st.hi + TOWN.more), 1);
    plan = { k, lo, hi, lots: townLots(S, g, T, k, st.lo, lo, st.hi, hi), longer: true };
  }
  if (!plan.lots.length) return null;
  plan.forestCells = townStreetForestCells(T, plan);
  for (const c of plan.forestCells) if (settlementForestBlocked(S, g, c)) return null;
  return plan;
}
// the lots between the old and the new ends of both halves of street k, both sides; a lot is kept only where a house
// and its yard would stand on dry ground away from the river
function townLots(S, g, T, k, lo0, lo, hi0, hi) {
  const out = [], start = k ? TOWN.lane / 2 + 1 : T.sq + 1;
  for (const [dir, from, to] of [[-1, lo0, lo], [1, hi0, hi]]) {
    for (let t = start; t + TOWN.lot <= to; t += TOWN.lot) {
      if (t + TOWN.lot <= from) continue;
      for (const s of [1, -1]) {
        const lot = { k, s, t: dir * (t + TOWN.lot / 2) };
        if (townLotLand(S, g, T, lot)) out.push(lot);
      }
    }
  }
  return out;
}
function townLotLand(S, g, T, lot) {
  const front = TOWN.half + TOWN.setback, back = TOWN.gap / 2 - 2, w = TOWN.lot / 2 - 1;
  for (const [u, v] of [[-w, front], [w, front], [-w, back], [w, back], [0, (front + back) / 2]]) {
    const p = townAt(T, lot.k, lot.t + u, lot.s * v);
    // the beach stays free for the boats, the landing and the pier
    if (!siteLand(S, p.x, p.y) || S.ter[cellAt(p.x, p.y)] === 'b' || riverDist(S, p.x, p.y) < 16 || !usable(S, cellAt(p.x, p.y), g)) return false;
  }
  return true;
}
function townCommit(S, g, T, plan) {
  let st = T.streets.find(s => s.k === plan.k);
  if (!st) { st = { k: plan.k, lo: plan.lo, hi: plan.hi, t: S.tick, by: T.elder }; T.streets.push(st); }
  else { st.lo = plan.lo; st.hi = plan.hi; }
  for (const l of plan.lots) T.lots.push({ id: T.next++, k: l.k, s: l.s, t: l.t, at: S.tick, by: T.elder, held: null });
  T.v++;
  S.townV = (S.townV || 0) + 1;
  S.navV++; // the walks by the new street
  // the old single street of the village is the main street now: gates in a palisade and the street score follow it
  const m = T.streets.find(s => s.k === 0);
  if (m && g.plan) g.plan.street = { a: townAt(T, 0, -m.lo), b: townAt(T, 0, m.hi), width: TOWN.half * 2 };
  clearSettlementForest(S, g, plan.forestCells, 'улицу', townAt(T, plan.k, 0));
  const Z = townStats(S); Z.lots += plan.lots.length; if (plan.longer) Z.longer++; else Z.streets++;
  T.side = townSide(S, g, T);
}
// where the next street will go: the side with more lots to give (not the water's side by the shore); the land for it
// is kept from the fields, the rest round the village is ploughed up to the yards
function townSide(S, g, T) {
  const ks = T.streets.map(s => s.k);
  const sea = g.planType === 'shore' && g.landing ? (g.landing.x - T.o.x) * -T.uy + (g.landing.y - T.o.y) * T.ux : 0;
  let best = null, most = 0;
  for (const k of [Math.max(...ks) + 1, Math.min(...ks) - 1]) {
    if (Math.abs(k) > 3 || (sea && Math.sign(k) === Math.sign(sea))) continue;
    const p = townStreet(S, g, T, k), n = p ? p.lots.length : 0;
    if (n > most) { most = n; best = k; }
  }
  return best;
}

// who keeps the plan: the assembly where it rules; else the chief, or the elder he names — the oldest of the first
// people of the village who is not the chief himself, when there is one of fifty and more
function townElder(S, g, quiet = false) {
  const T = g.town; if (!T) return;
  const word = ELDER_WORD[g.gov] || ELDER_WORD.chief;
  if (g.gov === 'assembly') {
    if (T.elder !== null || T.word !== word) { T.elder = null; T.word = word; T.since = S.tick; }
    return;
  }
  const cur = T.elder && S._a.get(T.elder);
  if (cur && cur.group === g.id && T.word === word) return;
  const L = S._a.get(g.leader);
  let best = null;
  for (const id of g.members) {
    const a = S._a.get(id);
    if (!a || a === L || a.age < 50 || (a.status || 0) < 2) continue;
    if (!best || a.status + a.age / 40 > best.status + best.age / 40 || (a.status + a.age / 40 === best.status + best.age / 40 && a.id < best.id)) best = a;
  }
  const E = best || L;
  if (!E) return;
  const was = cur;
  T.elder = E.id; T.word = word; T.since = S.tick; townStats(S).elders++;
  if (quiet || !g.houses.some(h => !h.ruined)) return;
  note(S, 'plan', `${E === L ? (g.gov === 'monarch' ? 'Князь' : 'Вождь') : word[0].toUpperCase() + word.slice(1)} ${E.name} теперь ведёт план «${g.name}»`, g.home.x, g.home.y, g.hue, {
    why: sent([was ? `прежде план вёл ${was.name}` : '', E === L ? 'деревня невелика: где кому строиться, решает сам вождь' : `${E.name} — из первых людей деревни, ${Math.floor(E.age)} ${pl(Math.floor(E.age), 'год', 'года', 'лет')}`, 'новые дворы встают там, где он отведёт участок; поставленные дома остаются на своих местах']),
    who: [E.id], gs: [g.id]
  });
}
// the elder's choice when the open streets are full: a new street behind the last one, or the old ones made longer.
// Most keep the village close and open a new street; one who seeks power (ambition) makes the main street long and
// grand first. Nothing is tried again for a year once nothing could be laid.
function townGrow(S, g) {
  const T = townOf(S, g); if (!T || S.tick - T.full < 360) return false;
  const E = T.elder && S._a.get(T.elder), grand = !!E && E.ambition > 0.7;
  if (!T.streets.length) { if (!townMain(S, g, T, townAxis(S, g))) { T.full = S.tick; return false; } return true; }
  const ks = T.streets.map(s => s.k), opts = [];
  const sea = g.planType === 'shore' && g.landing ? (g.landing.x - T.o.x) * -T.uy + (g.landing.y - T.o.y) * T.ux : 0; // which side the water is on
  for (const k of [Math.max(...ks) + 1, Math.min(...ks) - 1]) {
    if (Math.abs(k) > 3 || (sea && Math.sign(k) === Math.sign(sea))) continue;
    const p = townStreet(S, g, T, k); if (p) opts.push({ p, v: townFree(S, g, T, p.lots) * (grand ? 0.6 : 1) * (k === T.side ? 1.25 : 1) });
  }
  for (const s of T.streets) {
    const p = townStreet(S, g, T, s.k, true); if (p) opts.push({ p, v: townFree(S, g, T, p.lots) * (grand && !s.k ? 1.4 : 0.55) });
  }
  opts.sort((a, b) => b.v - a.v || a.p.k - b.p.k);
  if (!opts.length || opts[0].v < 2) { T.full = S.tick; return false; }
  const { p } = opts[0];
  townCommit(S, g, T, p);
  const n = T.streets.length, who = E ? `${T.word[0].toUpperCase() + T.word.slice(1)} ${E.name}` : 'Сход';
  log(S, 'plan', p.longer ? `${who} удлиняет ${p.k ? 'улицу' : 'главную улицу'} «${g.name}»` : `${who} прокладывает в «${g.name}» ${['', 'вторую', 'третью', 'четвёртую', 'пятую', 'шестую', 'седьмую'][n - 1] || 'новую'} улицу`, townAt(T, p.k, 0).x, townAt(T, p.k, 0).y, g.hue, {
    why: sent([`свободных участков на старых улицах не осталось, а семей без двора прибавляется`, p.longer ? (grand && !p.k ? 'главная улица должна быть длинной и людной, как у сильных' : 'за деревней нет места под новую улицу') : 'новая улица идёт за дворами прежней, огороды спина к спине: деревня остаётся тесной и до колодца близко', `отведено ${p.lots.length} ${pl(p.lots.length, 'участок', 'участка', 'участков')}`]),
    who: E ? [E.id] : undefined, gs: [g.id]
  });
  return true;
}
// how many of these lots a house could take now
function townFree(S, g, T, lots) { const taken = fpTakenCached(S); return lots.filter(l => townLotSite(S, g, T, l, 10, 10, taken)).length; }

// a house (width w, depth d) on lot l: its front on the street's line, its door toward the street; null if the lot
// is taken or its ground is not free now
function townLotSite(S, g, T, l, w = 10, d = 10, taken = fpTakenCached(S)) {
  const front = TOWN.half + TOWN.setback, at = townAt(T, l.k, l.t, l.s * (front + d / 2));
  const frontage = townAt(T, l.k, l.t), entrance = townAt(T, l.k, l.t, l.s * (front - 1));
  const p = { x: at.x, y: at.y, angle: Math.atan2(T.uy, T.ux), entrance, frontage, lot: l.id };
  if (!fpClear(S, [fpRect(p.x, p.y, w, d, p.angle, FP_GAP)], { taken })) return null;
  if (!plotOk(S, g, p)) return null;
  return p;
}
function lotOf(T, id) { return T && id ? T.lots.find(l => l.id === id) : null; }
function townLotFree(g, l) { if (!l.held) return true; const h = houseOf(g, l.held); return !h; }
// the plots a new house may take: the elder gives the free lots in order from the square, so the streets fill up
// from the middle and the village stays close; kin, newcomers and the chief's people (Б8) choose among the next few.
// When none is left, the elder lays more.
const TOWN_CHOICE = 6;
const townRank = l => Math.abs(l.t) + Math.abs(l.k) * TOWN.gap * 0.8;
function townCandidates(S, g) {
  const T = townOf(S, g); if (!T) return [];
  const taken = fpTakenCached(S), out = [];
  for (let round = 0; round < 2 && !out.length; round++) {
    const order = T.lots.filter(l => townLotFree(g, l)).sort((a, b) => townRank(a) - townRank(b) || a.id - b.id);
    for (const l of order) {
      const p = townLotSite(S, g, T, l, 10, 10, taken);
      if (p && !houseForestBlocked(S, g, p) && out.push(p) >= TOWN_CHOICE) break;
    }
    if (!out.length && !townGrow(S, g)) break;
  }
  if (!out.length) townStats(S).off++;
  return out;
}
// a house built on a lot holds it: the lot remembers whom the elder gave it to
function townHold(S, g, h) {
  const T = g.town, l = lotOf(T, h.lot); if (!l) return;
  const E = T.elder && S._a.get(T.elder);
  l.held = h.id; l.at = S.tick; l.by = T.elder; l.word = T.word; l.byName = E ? E.name : T.word === 'сход' ? 'сход' : null;
}

// the common buildings of the village: those of its middle face the square; a smithy or a tavern takes the last lots of a
// street; the rest the next free lots. A building wider than a lot takes two or three lots side by side.
const TOWN_COMMON = { granary: 'center', shrine: 'center', priesthouse: 'center', hall: 'center', hostel: 'road', workshop: 'road', smithy: 'edge', tavern: 'edge' };
function townSite(S, g, kind) {
  const T = townOf(S, g), where = TOWN_COMMON[kind]; if (!T || !where) return null;
  const K = BUILD_KINDS[kind], [w, d] = K.fp, span = Math.ceil((w + 2) / TOWN.lot), taken = fpTakenCached(S);
  const front = TOWN.half + TOWN.setback, angle = Math.atan2(T.uy, T.ux), dry = dryApproaches(S);
  const order = T.lots.slice().sort((a, b) => {
    const da = Math.abs(a.t) + Math.abs(a.k) * TOWN.gap, db = Math.abs(b.t) + Math.abs(b.k) * TOWN.gap;
    return (where === 'edge' ? db - da : da - db) || a.id - b.id;
  });
  for (const l of order) {
    // the lots side by side outward from this one on the same street and side
    const dir = Math.sign(l.t), row = [l];
    for (let i = 1; i < span; i++) { const n = T.lots.find(o => o.k === l.k && o.s === l.s && Math.abs(o.t - (l.t + dir * i * TOWN.lot)) < 0.5); if (n) row.push(n); }
    if (row.length < span || row.some(o => !townLotFree(g, o))) continue;
    const t = (row[0].t + row.at(-1).t) / 2, at = townAt(T, l.k, t, l.s * (front + d / 2));
    const st = { kind, x: at.x, y: at.y, angle, entrance: townAt(T, l.k, t, l.s * (front - 1)), frontage: townAt(T, l.k, t), prog: 0, need: K.need, lots: row.map(o => o.id) };
    if (!fpClear(S, [fpRect(st.x, st.y, w, d, angle, FP_GAP)], { taken }) || !plotOk(S, g, st, Math.ceil(Math.min(8, Math.min(w, d) / 2 + 1)))) continue;
    if (!dry(g.home, st.entrance)) continue;
    townStats(S).commons++;
    return st;
  }
  townStats(S).commonsOff++;
  return null;
}
// a well on the square, where the ground holds water; the square of a ring village is the cattle pen and has none
function townWell(S, g) {
  const T = townOf(S, g); if (!T || g.planType === 'ring') return null;
  const K = BUILD_KINDS.well, taken = fpTakenCached(S), angle = Math.atan2(T.uy, T.ux);
  let best = null;
  for (const [u, v] of [[0, 0], [T.sq * 0.5, 0], [-T.sq * 0.5, 0], [0, T.sq * 0.5], [0, -T.sq * 0.5]]) {
    const p = townAt(T, 0, u, v), ok = wellOk(S, p.x, p.y);
    if (ok < 0.5 || (best && ok <= best.ok)) continue;
    if ((g._buildingViews?.well || []).some(b => dist(p, b) < 45)) continue;
    if (!fpClear(S, [fpRect(p.x, p.y, K.fp[0], K.fp[1], angle, FP_GAP)], { taken })) continue;
    best = { ok, st: { kind: 'well', x: p.x, y: p.y, angle, prog: 0, need: K.need } };
  }
  return best ? best.st : null;
}
// is this point within the yards and streets of the village (no trail is drawn there); with `ahead`, also within the
// ground the elder keeps for the next street on either side and for the ends of the streets to grow (no field is laid
// there: fields that hug the first street would leave the village nowhere to grow but the far edge)
function townReserved(g, p, margin = 0, ahead = false) {
  const T = g.town; if (!T) return false;
  const x = p.x - T.o.x, y = p.y - T.o.y, along = x * T.ux + y * T.uy, across = -x * T.uy + y * T.ux;
  if (Math.hypot(x, y) < T.sq + margin) return true;
  for (const s of T.streets) {
    if (along < -s.lo - margin || along > s.hi + margin) continue;
    if (Math.abs(across - s.k * TOWN.gap) <= TOWN.gap / 2 + margin) return true;
  }
  // the land of the next street on its one side, as long as the streets are now (Ж4: more kept back pushed the
  // fields out past the fords)
  if (ahead && T.streets.length && T.side != null) {
    const reach = Math.max(TOWN.lane / 2 + 1 + TOWN.open * TOWN.lot, ...T.streets.map(s => Math.max(s.lo, s.hi)));
    if (Math.abs(along) <= reach + margin && Math.abs(across - T.side * TOWN.gap) <= TOWN.gap / 2 + margin) return true;
  }
  const ks = T.streets.map(s => s.k);
  return Math.abs(along) <= TOWN.lane / 2 + margin && across >= Math.min(...ks) * TOWN.gap - margin && across <= Math.max(...ks) * TOWN.gap + margin;
}
// Ж4: walking in a village laid out by plan. A walk that starts or ends in the yards and streets of a village goes
// from the door out to its street, along the street and the lane across the streets, and leaves the village where a
// street ends nearest to where it is going; outside it goes on as any walk does.
function townAtPoint(S, p) {
  let M = S._townCells;
  if (!M || M.v !== S.townV) {
    M = S._townCells = { v: S.townV, cells: new Map() };
    for (const g of S.groups) {
      const T = g.town;
      if (!T || !T.streets.length || g.dead || !g.home || T.o.x !== g.home.x || T.o.y !== g.home.y) continue;
      const r = Math.max(...T.streets.map(s => Math.max(s.lo, s.hi))) + Math.max(...T.streets.map(s => Math.abs(s.k))) * TOWN.gap + TOWN.gap;
      for (let j = Math.max(0, Math.floor((T.o.y - r) / CS)); j <= Math.min(N - 1, Math.floor((T.o.y + r) / CS)); j++)
        for (let i = Math.max(0, Math.floor((T.o.x - r) / CS)); i <= Math.min(N - 1, Math.floor((T.o.x + r) / CS)); i++)
          if (townReserved(g, { x: (i + 0.5) * CS, y: (j + 0.5) * CS }, CS)) (M.cells.get(j * N + i) || M.cells.set(j * N + i, []).get(j * N + i)).push(g);
    }
  }
  for (const g of M.cells.get(cellAt(p.x, p.y)) || []) if (townReserved(g, p, 2)) return g;
  return null;
}
// where on its streets a point is: the nearest open street and the spot on it
function townPlace(T, p) {
  const x = p.x - T.o.x, y = p.y - T.o.y, along = x * T.ux + y * T.uy, across = -x * T.uy + y * T.ux;
  let best = null;
  for (const s of T.streets) {
    const t = clamp(along, -s.lo, s.hi), d = Math.abs(across - s.k * TOWN.gap) + Math.abs(along - t);
    if (!best || d < best.d) best = { k: s.k, t, d };
  }
  return best;
}
// the turns of a walk along the streets from one spot to another: along the first street to the lane, across, along
function townTurns(T, a, b) {
  if (a.k === b.k) return [townAt(T, a.k, a.t), townAt(T, b.k, b.t)];
  return [townAt(T, a.k, a.t), townAt(T, a.k, 0), townAt(T, b.k, 0), townAt(T, b.k, b.t)];
}
const townLength = (a, b) => a.k === b.k ? Math.abs(a.t - b.t) : Math.abs(a.t) + Math.abs(a.k - b.k) * TOWN.gap + Math.abs(b.t);
// the street end by which to leave a village for point q (or come into it from q)
function townGate(T, at, q) {
  let best = null;
  for (const s of T.streets) for (const t of [-s.lo, s.hi]) {
    const end = { k: s.k, t }, p = townAt(T, s.k, t), v = townLength(at, end) + dist(p, q);
    if (!best || v < best.v) best = { end, v };
  }
  return best.end;
}
function townWalk(S, start, end, from, to) {
  const inner = (g, a, b) => { const T = g.town, pa = townPlace(T, a), pb = townPlace(T, b); return pa && pb ? [a, ...townTurns(T, pa, pb), b] : null; };
  let points;
  if (from && from === to) points = inner(from, start, end);
  else {
    const T0 = from && from.town, T1 = to && to.town;
    const exit = T0 && townGate(T0, townPlace(T0, start), end), entry = T1 && townGate(T1, townPlace(T1, end), start);
    const head = T0 ? inner(from, start, townAt(T0, exit.k, exit.t)) : [start];
    const tail = T1 ? inner(to, townAt(T1, entry.k, entry.t), end) : [end];
    if (!head || !tail) return null;
    // many walks leave by the same street end for the same field: the way between is kept until the ground changes
    let cache = S._townRoutes;
    if (!cache || cache.nav !== S.navV || cache.wall !== S.wallV) cache = S._townRoutes = { nav: S.navV, wall: S.wallV, routes: new Map() };
    const a = head.at(-1), b = tail[0], key = a.x + ',' + a.y + ',' + b.x + ',' + b.y;
    let middle = cache.routes.get(key);
    if (middle === undefined) {
      middle = walkGrid(S, a, b);
      if (cache.routes.size >= 8192) cache.routes.clear();
      cache.routes.set(key, middle);
    }
    if (!middle) return null;
    points = head.concat(middle.slice(1, -1), tail);
  }
  if (!points) return null;
  const out = [points[0]];
  for (const p of points.slice(1)) if (dist(p, out.at(-1)) > 0.01) out.push(p);
  // the streets were laid on dry land and a door opens on its own street: only a palisade (its own or a neighbour's)
  // can stand across the way
  // the last step from a street to a door, a pier or a field gate goes straight: it must be on ground one can walk now
  const costs = navigationCosts(S);
  for (let i = 1; i < out.length; i++) if (visitLine(out[i - 1], out[i], CS, N, c => costs[c] > 0) === false) return null;
  const walled = t => t?.town && S.groups.some(o => o.fortifications?.length && o.home && dist(o.home, t.town.o) < 260);
  if (walled(from) || walled(to)) {
    const walls = wallCells(S);
    for (let i = 1; i < out.length; i++) if (!Number.isFinite(walkingChord(S, out[i - 1], out[i], costs, walls))) return null;
  }
  return out.length > 1 ? out : null;
}
// does a building of radius r at p reach into a lot, a street or the square (what is not built by the plan keeps off)
function townLotHit(g, p, r = 0) {
  const T = g.town; if (!T || !T.streets.length) return false;
  const x = p.x - T.o.x, y = p.y - T.o.y, along = x * T.ux + y * T.uy, across = -x * T.uy + y * T.ux;
  if (Math.hypot(x, y) < T.sq + r) return true;
  for (const s of T.streets) if (along >= -s.lo - r && along <= s.hi + r && Math.abs(across - s.k * TOWN.gap) < TOWN.half + r) return true;
  const ks = T.streets.map(s => s.k);
  if (Math.abs(along) < TOWN.lane / 2 + r && across >= Math.min(...ks) * TOWN.gap - r && across <= Math.max(...ks) * TOWN.gap + r) return true;
  for (const l of T.lots) {
    const off = (across - l.k * TOWN.gap) * l.s;
    if (Math.abs(along - l.t) < TOWN.lot / 2 + r && off > TOWN.half - r && off < TOWN.gap / 2 - 2 + r) return true;
  }
  return false;
}
// may a field, a clearing, a coppice or an orchard take the cell around p: not within any village's yards and streets,
// nor on the ground kept for its next street
function townKeepsOut(S, p) {
  for (const o of S.groups) if (o.town && o.home && !o.dead && Math.abs(o.home.x - p.x) < 420 && Math.abs(o.home.y - p.y) < 420 && townReserved(o, p, 10, true)) return true;
  return false;
}
// the plan for the maps and the walkers: the streets, the lane across them and the square
function townLayout(S, g) {
  const T = townOf(S, g), prev = g.geometry;
  if (prev?.town === T.v && prev.type === (g.planType || 'street')) return prev;
  return g.geometry = townGeometry(g);
}
// the same, read without writing anything (for the page)
function townGeometry(g) {
  const T = g.town;
  if (!T.streets.length) return { type: g.planType || 'street', since: g.planSince || 0, phase: 0, town: T.v, center: { ...T.o }, angle: Math.atan2(T.uy, T.ux), landing: g.landing || null, paths: [], row: [], common: null };
  const paths = T.streets.map(s => ({ kind: s.k ? 'lane' : 'street', points: [townAt(T, s.k, -s.lo), townAt(T, s.k, s.hi)], width: TOWN.half * 2, k: s.k }));
  const ks = T.streets.map(s => s.k), k0 = Math.min(...ks), k1 = Math.max(...ks);
  if (k1 > k0) paths.push({ kind: 'lane', points: [townAt(T, k0, 0), townAt(T, k1, 0)], width: TOWN.lane, cross: true });
  return {
    type: g.planType || 'street', since: g.planSince || 0, phase: T.v, town: T.v, center: { ...T.o }, angle: Math.atan2(T.uy, T.ux),
    landing: g.landing || null, paths, row: [], common: { ...T.o, radius: T.sq, kind: g.planType === 'ring' ? 'pen' : 'green' }
  };
}
// for the observer: who keeps the plan, since when, how many streets and lots
function townView(S, g) {
  const T = g?.town; if (!T) return null;
  const E = T.elder && S._a.get(T.elder);
  const held = T.lots.filter(l => !townLotFree(g, l)).length;
  return { keeper: E ? E.name : null, keeperId: E ? E.id : null, word: T.word, since: T.since, streets: T.streets.length, lots: T.lots.length, held, free: T.lots.length - held };
}
// Ж4: everything the page shows when a house is clicked — who lives there, whose it is, who gave the plot and who built it
function houseView(S, gid, hid) {
  const g = S._g.get(gid), h = g && houseOf(g, hid); if (!h) return null;
  const owner = h.owner && S._a.get(h.owner);
  const live = g.members.map(id => S._a.get(id)).filter(a => a && a.house === h.id);
  const rel = a => {
    if (!owner || a === owner) return a === owner ? (a.sex === 'f' ? 'хозяйка' : 'хозяин') : '';
    if (a.id === owner.spouse) return a.sex === 'f' ? 'жена' : 'муж';
    if (a.mother === owner.id || a.father === owner.id) return a.sex === 'f' ? 'дочь' : 'сын';
    if (owner.mother === a.id || owner.father === a.id) return a.sex === 'f' ? 'мать' : 'отец';
    if (a.spouse && S._a.get(a.spouse) && (S._a.get(a.spouse).mother === owner.id || S._a.get(a.spouse).father === owner.id)) return a.sex === 'f' ? 'невестка' : 'зять';
    if ((a.mother && a.mother === owner.mother) || (a.father && a.father === owner.father)) return a.sex === 'f' ? 'сестра' : 'брат';
    return a.lodger ? 'постоялец' : 'родня';
  };
  const people = live.map(a => ({ id: a.id, name: a.name, age: Math.floor(a.age), sex: a.sex, role: rel(a), job: a.job || null })).sort((a, b) => (b.role.startsWith('хозя') - a.role.startsWith('хозя')) || b.age - a.age);
  const kids = S.kids.filter(k => k.g === g.id && live.some(a => a.id === k.mo || a.id === k.fa)).length;
  const l = lotOf(g.town, h.lot);
  const ev = S.events.filter(e => e.gs && e.gs.includes(g.id) && e.who && e.who.some(id => live.some(a => a.id === id) || id === h.owner)).slice(0, 6).map(e => ({ id: e.id, t: e.t, text: e.text }));
  return {
    id: h.id, village: g.name, ...yardView(S, g, h), owner: owner ? owner.name : null, ownerId: owner ? owner.id : null,
    people, kids, lot: l ? { id: l.id, street: l.k, given: l.at, by: l.byName || null, word: l.word || null } : null,
    events: ev
  };
}
/* ---------- building kinds, geometry and maintenance (Б0–Б1) ---------- */
// Footprints are width along the street and depth into the yard.
const TIMBER_HOUSE = [['ground', 0.22], ['frame', 0.65], ['roof', 1]];
const TIMBER_SHED = [['ground', 0.25], ['frame', 0.72], ['roof', 1]];
const MEND_PHASES = [['clear', 0.3], ['frame', 0.8], ['roof', 1]];
const HOUSE_MEND = { max: 2, gain: 0.4, before: 5, grace: 3 };
const PUBLIC_MEND = { ...HOUSE_MEND, phases: MEND_PHASES };
const BUILD_KINDS = {
  hut: { fp: [7, 6], wood: 1, need: 30, life: 10, room: 3, word: 'землянка', phases: TIMBER_HOUSE, repair: HOUSE_MEND, owners: ['family'], place: ['road'] },
  house: { fp: [10, 10], wood: 6, need: 50, life: 35, room: 6, word: 'изба', phases: TIMBER_HOUSE, repair: HOUSE_MEND, owners: ['family'], place: ['road'] },
  long: { fp: [9, 18], wood: 9, need: 80, life: 35, room: 10, word: 'длинный дом', phases: TIMBER_HOUSE, repair: HOUSE_MEND, owners: ['family', 'lineage'], place: ['road'] },
  hall: { fp: [12, 24], wood: 14, need: 120, life: 45, room: 14, word: 'зал', phases: TIMBER_HOUSE, repair: HOUSE_MEND, owners: ['chief', 'lineage', 'family'], place: ['center', 'road'] },
  haybarn: { fp: [7, 6], wood: 2, need: 11, window: 18, life: 23, word: 'сенник', phases: TIMBER_SHED, repair: PUBLIC_MEND, owners: ['community'], place: ['road'] },
  shepherdHut: { fp: [5, 5], wood: 2, need: 10, window: 17, life: 16, word: 'пастушья заимка', phases: TIMBER_SHED, repair: PUBLIC_MEND, owners: ['community'], place: ['pasture'] },
  store: { fp: [5, 5], wood: 2, need: 20, word: 'клеть', life: 30, owners: ['family'], place: ['yard'] },
  barn: { fp: [7, 6], wood: 3, need: 25, word: 'хлев', life: 30, owners: ['family'], place: ['yard', 'downwind'] },
  brew: { fp: [7, 6], wood: 3, need: 30, word: 'пивоварня', owners: ['family'], place: ['yard'] },
  fence: { fp: [8, 2], wood: 1, need: 10, word: 'плетень', life: 12, owners: ['family'], place: ['yard', 'edge'] },
  workshop: { fp: [18, 13], wood: 4, stone: 4, need: 23, window: 40, life: 35, word: 'мастерская', phases: TIMBER_SHED, repair: PUBLIC_MEND, owners: ['community'], place: ['road'], auditDays: [14, 45] },
  granary: { fp: [10, 10], wood: 8, need: 16, window: 29, life: 35, word: 'амбар', phases: [['ground', 0.22], ['frame', 0.70], ['roof', 1]], repair: PUBLIC_MEND, owners: ['community'], place: ['center', 'road'], auditDays: [14, 30] },
  shrine: { fp: [10, 10], wood: 8, need: 60, life: 40, word: 'святилище', phases: TIMBER_SHED, repair: PUBLIC_MEND, owners: ['community', 'faith'], place: ['center', 'road'] },
  well: { fp: [9, 9], wood: 4, need: 9, deepNeed: 16, window: 32, life: 30, word: 'колодец', phases: [['dig', 0.68], ['lining', 0.92], ['finish', 1]], repair: PUBLIC_MEND, owners: ['community'], place: ['center', 'road'], auditDays: [7, 30] },
  bridge: { fp: [60, 5], wood: 8, stone: 0, need: 20, window: 35, spanWood: 4, spanWork: 8, life: 26, word: 'мост', phases: [['ground', 0.22], ['supports', 0.68], ['deck', 1]], repair: PUBLIC_MEND, owners: ['community'], place: ['river', 'road'], auditDays: [14, 60] },
  palisade: { fp: [40, 2], wood: 8, stone: 0, postWork: 1, need: 22, postsPerWood: 3, gateWood: 2, life: 28, word: 'частокол', phases: [['dig', 0.32], ['posts', 0.88], ['finish', 1]], repair: PUBLIC_MEND, owners: ['community'], place: ['edge', 'hill'] },
  pier: { fp: [5, 22], wood: 6, need: 28, window: 24, life: 24, word: 'пристань', phases: [['supports', 0.5], ['deck', 1]], repair: PUBLIC_MEND, owners: ['community'], place: ['shore'] },
  fboat: { fp: [12, 5], wood: 8, need: 70, life: 15, word: 'рыбацкая лодка', phases: [['ground', 0.16], ['frame', 0.70], ['finish', 1]], owners: ['community', 'family'], place: ['shore'] },
  kiln: { fp: [7, 6], wood: 0, need: 10, window: 19, life: 43, word: 'гончарная печь', phases: TIMBER_SHED, repair: PUBLIC_MEND, place: ['edge', 'downwind', 'deposit'] },
  charcoal: { fp: [8, 8], wood: 0, need: 8, window: 15, life: 45, word: 'углежоги', phases: TIMBER_SHED, repair: PUBLIC_MEND, place: ['edge', 'downwind', 'woodland'] },
  bloomery: { fp: [8, 7], wood: 0, need: 13, window: 22, life: 45, word: 'сыродутный горн', phases: TIMBER_SHED, repair: PUBLIC_MEND, place: ['edge', 'downwind', 'deposit'] },
  smithy: { fp: [8, 7], wood: 0, need: 12, window: 20, life: 45, word: 'кузня', phases: TIMBER_SHED, repair: PUBLIC_MEND, place: ['road', 'edge'] },
  saltern: { fp: [7, 6], wood: 0, need: 9, window: 18, life: 45, word: 'солеварня', phases: TIMBER_SHED, repair: PUBLIC_MEND, place: ['brine', 'downwind'] },
  cemetery: { fp: [20, 20], wood: 0, need: 0, life: null, word: 'кладбище', owners: ['community', 'faith'], place: ['edge'] }
};
const HOUSE_KIND = { hut: BUILD_KINDS.hut, house: BUILD_KINDS.house, long: BUILD_KINDS.long, hall: BUILD_KINDS.hall };
const YARD_OUT = Object.fromEntries(['store', 'barn', 'fence', 'brew'].map(kind => {
  const { wood, need, word } = BUILD_KINDS[kind];
  return [kind, { wood, need, word }];
}));
const BUILD_WORK = {
  rebuild: TIMBER_HOUSE, mend: MEND_PHASES, extend: TIMBER_HOUSE,
  yardOut: [['ground', 0.25], ['frame', 0.7], ['roof', 1]],
  repair: [['clear', 0.25], ['frame', 0.65], ['roof', 1]],
  upkeep: MEND_PHASES
};
for (const kind of Object.keys(YARD_OUT)) BUILD_KINDS[kind].phases = BUILD_WORK.yardOut;
for (const kind of Object.values(BUILD_KINDS)) kind.stone ??= 0;
const buildingPhases = kind => BUILD_WORK[kind] || BUILD_KINDS[kind]?.phases;
const footprintOf = ({ fp: [width, depth] }) => ({ width, depth });
const SINGLE_BUILDS = ['workshop', 'granary', 'shrine', 'well'];
const pointBuilding = b => b.kind !== 'palisade' && b.kind !== 'bridge';
const buildingById = (g, id) => g.builds.find(b => b.id === id);
const newWind = S => { const angle = hash01(S.seed ^ 0x27d4eb2d) * 2 * Math.PI; return { x: Math.cos(angle), y: Math.sin(angle) }; };

function buildingRecord(g, kind, raw, built) {
  const K = BUILD_KINDS[kind];
  const life = raw.life ?? K.life;
  return {
    ...raw, id: raw.id ?? `building:${g.id}:${kind}:${g.builds.length}`, kind, x: raw.x ?? g.home?.x ?? g.cx, y: raw.y ?? g.home?.y ?? g.cy,
    angle: raw.angle ?? 0, footprint: raw.footprint ?? footprintOf(K),
    owner: raw.owner ?? (CRAFT_WORKS.has(kind) ? null : kind === 'shrine' && g.faith ? { type: 'faith', id: g.faith } : { type: 'community', id: g.id }),
    built, life, due: raw.due ?? built + life * 360, wear: raw.wear ?? 0, state: raw.state ?? 'standing', mends: raw.mends ?? 0
  };
}

// Compatibility views are reattached when loading; the records are stored just once in g.builds.
const BUILD_VIEWS = Object.fromEntries(SINGLE_BUILDS.map(kind => [kind, {
  configurable: true,
  get() { return this._buildingViews[kind][0] ?? null; },
  set(value) {
    const view = this._buildingViews[kind], old = view[0];
    if (old === value) return;
    if (old) this.builds.splice(this.builds.indexOf(old), 1);
    if (value) this.builds.push(buildingRecord(this, kind, value, value.built ?? value.t ?? 0));
    refreshBuildViews(this);
  }
}]));
BUILD_VIEWS.fortifications = { configurable: true, get() { return this._buildingViews.palisade; } };
function refreshBuildViews(g) {
  const views = { workshop: [], granary: [], shrine: [], well: [], palisade: [] };
  for (const b of g.builds) if (b.state !== 'ruin' && views[b.kind]) views[b.kind].push(b);
  g._buildingViews = views;
  g.walls = views.palisade.length > 0;
}
function initBuildings(g) {
  const legacy = [...SINGLE_BUILDS.map(kind => [kind, g[kind]]), ...(g.fortifications || []).map(b => ['palisade', b])];
  g.builds ||= [];
  for (const [kind, value] of legacy) if (value && !g.builds.some(b => b.kind === kind && (kind !== 'palisade' || b.id === value.id))) {
    g.builds.push(buildingRecord(g, kind, value, value.built ?? value.t ?? g.founded));
  }
  Object.defineProperties(g, BUILD_VIEWS);
  // Redefining an old data property inherits its enumerable attribute unless it is set explicitly.
  refreshBuildViews(g);
}
for (const view of Object.values(BUILD_VIEWS)) view.enumerable = false;

function addBuilding(S, g, st, data = {}) {
  const b = buildingRecord(g, st.kind, { ...placedSite(st), ...data }, S.tick);
  if (b.kind === 'well' && g.well) S.stats.secondWells = (S.stats.secondWells || 0) + 1;
  g.builds.push(b);
  refreshBuildViews(g);
  return b;
}
function buildingAge(S, b) {
  const policy = BUILD_KINDS[b.kind].repair;
  if (!policy || b.state === 'ruin') return false;
  b.wear = clamp(1 - (b.due - S.tick) / (360 * b.life), 0, 1);
  if (S.tick < b.due - policy.before * 360) return false;
  b.state = 'worn';
  if (S.tick < b.due + policy.grace * 360) return false;
  b.state = 'ruin';
  return true;
}
function dropBridge(S, b) {
  for (const c of b.cells || []) delete S.bridge[c];
  S.navV++;
}
function ageBuildings(S) {
  for (const g of S.groups) {
    let changed = false;
    for (const b of g.builds) {
      if (!buildingAge(S, b)) continue;
      changed = true;
      S.stats.publicRuins = (S.stats.publicRuins || 0) + 1;
      if (b.kind === 'palisade') S.wallV = (S.wallV || 0) + 1;
      if (b.kind === 'bridge') { dropBridge(S, b); g.bridgeAt = null; }
      if (g.site?.bid === b.id) {
        for (const material of ['wood', 'stone']) g[material] += g.site.materials?.[material] || 0;
        g.site = null;
      }
      log(S, 'tech', `В «${g.name}» ${BUILD_KINDS[b.kind].word} приходит в негодность`, b.x, b.y, g.hue, { why: 'Дерево сгнило. Починить постройку вовремя не успели.', gs: [g.id] });
    }
    if (changed) refreshBuildViews(g);
  }
  // A bridge outlives the village that built it; nobody repairs it after the village is gone.
  for (const b of S.bridgePlans || []) {
    if (b.owner?.type === 'community' && S._g.has(b.owner.id)) continue;
    if (b.kind === 'bridge' && buildingAge(S, b)) dropBridge(S, b);
  }
  if (S.bridgePlans?.some(b => b.state === 'ruin')) S.bridgePlans = S.bridgePlans.filter(b => b.state !== 'ruin');
}
function upkeepSite(g) {
  for (const b of g.builds) {
    if (b.state !== 'worn') continue;
    const K = BUILD_KINDS[b.kind];
    if (b.mends >= K.repair.max) continue;
    const wood = Math.max(1, Math.ceil((b.materials?.wood ?? K.wood) * 0.25));
    if (g.wood >= wood) return { kind: 'upkeep', bid: b.id, x: b.x, y: b.y, angle: b.angle, footprint: b.footprint, wood, prog: 0, need: Math.max(7, Math.ceil(K.need * 0.4)) };
  }
  return null;
}
function finishUpkeep(S, g, st) {
  const b = buildingById(g, st.bid);
  if (!b || b.state === 'ruin') return;
  b.mends++;
  S.stats.publicRepairs = (S.stats.publicRepairs || 0) + 1;
  b.due += Math.round(b.life * BUILD_KINDS[b.kind].repair.gain * 360);
  b.wear = clamp(1 - (b.due - S.tick) / (360 * b.life), 0, 1);
  b.state = S.tick < b.due - BUILD_KINDS[b.kind].repair.before * 360 ? 'standing' : 'worn';
  note(S, 'tech', `В «${g.name}» чинят старую постройку: ${BUILD_KINDS[b.kind].word}`, b.x, b.y, g.hue, { gs: [g.id] });
}

function restoreBridgeBuildings(S) {
  if (!S.bridgePlans) return;
  S.bridgePlans = S.bridgePlans.map(plan => {
    const id = plan.owner?.id ?? S.bridge[plan.cells?.[0]];
    const g = S._g.get(id);
    const existing = g && buildingById(g, plan.id);
    if (existing) return existing;
    if (plan.kind === 'bridge' && !g) return plan;
    const owner = g || { id: id ?? null, builds: [] };
    const b = buildingRecord(owner, 'bridge', plan, plan.built ?? S.tick);
    if (g) g.builds.push(b);
    return b;
  });
}
/* Building projects reserve stock, then require work and supplies at the plot. */
const HARVEST_START = 300, HARVEST_END = 330;
function inHarvest(tick) {
  const day = tick % 360;
  return day >= HARVEST_START && day < HARVEST_END;
}
function constructionSeason(S, g, season = seasonOf(S.tick, S.climate)) {
  const earlySpring = (S.tick % 360) < (S.climate === 'north' ? 144 : 120);
  if (season === 0 || S.weather?.kind === 'frost') return 'frozen';
  if (g.fields.length && ((season === 1 && earlySpring) || inHarvest(S.tick))) return 'fieldRush';
  return 'open';
}
function urgentBuild(S, g, site) {
  if (site.kind === 'house') {
    const family = site.forH && S._agentsById[site.forH];
    return family ? !family.shel : livingHouses(g).length * 4 < g.members.length;
  }
  return (site.kind === 'repair' && S.tick - g.burnedAt < 360)
    || (site.kind === 'palisade' && g.threat > 0.6)
    || (site.kind === 'rebuild' && site.urgent);
}
function buildAllowed(S, g, site, season, phase = site.phase) {
  if (site.kind === 'field') return season !== 'frozen';
  if (season === 'open') return true;
  if (!urgentBuild(S, g, site)) return false;
  return season !== 'frozen' || (phase !== 'ground' && phase !== 'dig' && phase !== 'supports');
}
function buildWindow(S, g) {
  const day = S.tick % 360;
  if (g.fields.length && day < HARVEST_START) return HARVEST_START - day;
  return (S.climate === 'north' ? 348 : 360) - day;
}
function beginSite(S, g, site, wood = site?.wood ?? BUILD_KINDS[site?.kind]?.wood ?? 0, stone = BUILD_KINDS[site?.kind]?.stone ?? 0) {
  const wattles = site?.wattles || 0;
  if (!site || g.site || g.wood < wood || (g.stone || 0) < stone || (g.fuel || 0) < wattles) return false;
  const phases = buildingPhases(site.kind);
  if (!buildAllowed(S, g, site, constructionSeason(S, g), phases?.[0][0])) return false;
  const K = BUILD_KINDS[site.hk] || BUILD_KINDS[site.kind];
  if (K?.window && buildWindow(S, g) < K.window) return false;
  if (!siteClear(S, g, site)) return false; // Ф4: nothing is begun on ground another building takes, or in water
  const clearing = settlementSiteClearing(S, g, site);
  if (clearing.some(c => settlementForestBlocked(S, g, c))) return false;
  // Foundations and yards take only part of a forest cell, unlike clearing it for a field.
  const work = clearing.reduce((sum, c) => sum + (clearanceOf(S, c)?.work || 0) / 8, 0);
  if (work > 0) site.clearing = { cells: clearing, work };
  if (wood) g.wood -= wood;
  if (stone) g.stone -= stone;
  if (wattles) g.fuel -= wattles;
  if (K && !site.footprint) site.footprint = footprintOf(K);
  site.id = g.id + ':' + S.tick;
  site.started = S.tick;
  site.approvedBy = g.leader;
  site.materials = wattles ? { wood, stone, fuel: wattles } : { wood, stone };
  site.delivered = { wood: 0, stone: 0 };
  site.phase = buildingPhases(site.kind)?.[0][0];
  g.site = site;
  return true;
}
function siteMaterial(site) {
  if (!site.materials || site.prog < site.need * buildingPhases(site.kind)[0][1]) return null;
  if (site.delivered.wood < site.materials.wood) return 'wood';
  if (site.delivered.stone < site.materials.stone) return 'stone';
  return (site.delivered.fuel || 0) < (site.materials.fuel || 0) ? 'fuel' : null;
}
function nearSite(a, point, radius = 11) { return Math.hypot(a.x - point.x, a.y - point.y) < radius; }
function siteTarget(g, worker) {
  const site = g.site, material = siteMaterial(site);
  if (!material) return site.kind === 'palisade' ? wallWorkPoint(site) : site;
  return worker.siteTrip?.id === site.id && worker.siteTrip.kind === material ? site : storeOf(g, material);
}
function wallWorkPoint(site) {
  const { segments } = site.layout;
  const active = Math.min(segments.length - 1, Math.floor(site.prog / site.need * segments.length));
  const { a, b } = segments[active];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
function workSite(S, g, worker, effort, season) {
  const site = g.site;
  if (!buildAllowed(S, g, site, season)) return false;
  const material = siteMaterial(site);
  if (material) {
    if (worker.siteTrip?.id !== site.id || worker.siteTrip.kind !== material) {
      if (!nearSite(worker, storeOf(g, material), 7)) return false;
      worker.siteTrip = { id: site.id, kind: material };
    } else {
      if (!nearSite(worker, site, 7)) return false;
      site.delivered[material] = Math.min(site.materials[material], (site.delivered[material] || 0) + CAP[material]);
      worker.siteTrip = null;
      updateSitePhase(site);
    }
    return true;
  }
  if (!nearSite(worker, siteTarget(g, worker))) return false;
  if (worker.siteTrip) worker.siteTrip = null;
  if (site.clearing) {
    site.clearing.work -= effort;
    if (site.clearing.work <= 0) {
      clearSettlementForest(S, g, site.clearing.cells, 'двор', site);
      delete site.clearing;
    }
    return true;
  }
  const phases = buildingPhases(site.kind);
  if (!phases) { site.prog += effort; }
  else {
    const firstLimit = site.need * phases[0][1];
    const next = Math.min(site.need, site.prog + effort);
    site.prog = site.materials && site.prog < firstLimit ? Math.min(firstLimit, next) : next;
    updateSitePhase(site);
  }
  if (site.prog >= site.need) finishSite(S, g);
  return true;
}

function updateSitePhase(site) {
  const phases = buildingPhases(site.kind);
  site.phase = siteMaterial(site) ? 'supply'
    : phases.find(([, end]) => site.prog < site.need * end)?.[0] || phases[phases.length - 1][0];
}
/* ---------- Ф4: a building takes its real ground — footprints that do not overlap and do not stand in water ---------- */
// A site used to be checked as a point with a radius: the centre of a new house kept clear of other centres. A long
// house, a hall, a store-room behind the house or a pier that reaches inland have contours larger than that radius,
// and they overlapped their neighbours or reached into the river. Every place is now checked by the turned rectangle
// it will take when built: on dry ground (a bridge over its own river cells, a pier over its own sea cell), clear of
// every house, outbuilding, building and building site of every village by a step (FP_GAP). The same geometry as the
// smoke test's physical check (tools/physical-check.mjs): width along the building's angle, depth across it.
const FP_GAP = 1;
function fpRect(x, y, width, depth, angle = 0, gap = 0) {
  const u0 = Math.cos(angle), u1 = Math.sin(angle), w = width / 2 + gap, d = depth / 2 + gap;
  const dx = w * Math.abs(u0) + d * Math.abs(u1), dy = w * Math.abs(u1) + d * Math.abs(u0);
  return { x, y, u0, u1, w, d, minX: x - dx, maxX: x + dx, minY: y - dy, maxY: y + dy };
}
function fpSegment(a, b, depth, gap = 0) {
  return fpRect((a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(b.x - a.x, b.y - a.y), depth, Math.atan2(b.y - a.y, b.x - a.x), gap);
}
// separating axes of two turned rectangles; touching is not overlapping
function fpOverlap(a, b) {
  if (a.maxX <= b.minX || b.maxX <= a.minX || a.maxY <= b.minY || b.maxY <= a.minY) return false;
  const dx = b.x - a.x, dy = b.y - a.y;
  const r = (p, x, y) => p.w * Math.abs(p.u0 * x + p.u1 * y) + p.d * Math.abs(-p.u1 * x + p.u0 * y);
  for (const [x, y] of [[a.u0, a.u1], [-a.u1, a.u0], [b.u0, b.u1], [-b.u1, b.u0]])
    if (Math.abs(dx * x + dy * y) >= r(a, x, y) + r(b, x, y) - 1e-8) return false;
  return true;
}
// the map cells a contour touches
function fpCells(r) {
  const out = [];
  for (let j = Math.max(0, Math.floor(r.minY / CS)); j <= Math.min(N - 1, Math.floor(r.maxY / CS)); j++)
    for (let i = Math.max(0, Math.floor(r.minX / CS)); i <= Math.min(N - 1, Math.floor(r.maxX / CS)); i++)
      if (fpOverlap(r, fpRect((i + 0.5) * CS, (j + 0.5) * CS, CS, CS))) out.push(j * N + i);
  return out;
}
const fpSize = (b, kind) => {
  const K = BUILD_KINDS[kind];
  return [b.footprint?.width ?? b.width ?? K?.fp[0], b.footprint?.depth ?? b.depth ?? K?.fp[1]];
};
// the contours of a standing house with its outbuildings, or of a standing building
function houseContours(h, gap = 0) {
  const [w, d] = fpSize(h, h.kind || 'house'), out = [fpRect(h.x, h.y, w, d, h.angle ?? 0, gap)];
  for (const o of yardLayout(h).out) out.push(fpRect(o.x, o.y, o.width, o.depth, o.angle ?? 0, gap));
  return out;
}
function buildContours(b, gap = 0) {
  const [w, d] = fpSize(b, b.kind);
  if (!Number.isFinite(w) || !Number.isFinite(d)) return [];
  if (b.kind === 'bridge' && b.approaches?.length === 2) return [fpSegment(b.approaches[0], b.approaches[1], d, gap)];
  if (b.kind === 'palisade') { const s = b.segments || b.layout?.segments; if (s?.length) return s.map(({ a, b: e }) => fpSegment(a, e, d, gap)); }
  return [fpRect(b.x, b.y, w, d, b.angle ?? 0, gap)];
}
// the yard behind a house, kept for its store-room, byre and an extra room: nothing else is put there but what the
// family builds on it, or a married child's house in the parents' yard
function houseYard(h) {
  const d = backDir(h), [w, dp] = fpSize(h, h.kind || 'house');
  return fpRect(h.x + d.x * (dp / 2 + 6), h.y + d.y * (dp / 2 + 6), Math.max(w, 15), 12, h.angle ?? 0);
}
// A conservative rotated hull covers the seeded margins of the cultivated strip.
function fieldContour(f, strip = f.strip, gap = 0) {
  return fpRect(f.x, f.y, strip?.length ?? 18, strip?.width ?? 14, strip?.angle ?? 0, gap);
}
// what a building site will take when it is done (null: nothing new on the ground)
function siteContours(S, g, st, gap = 0) {
  if (!st) return null;
  const k = st.kind;
  if (k === 'house') { const [w, d] = BUILD_KINDS[st.hk || 'house'].fp; return [fpRect(st.x, st.y, w, d, st.angle ?? 0, gap)]; }
  const h = (k === 'rebuild' || k === 'extend' || k === 'yardOut' || k === 'repair') && st.hid !== undefined ? houseOf(g, st.hid) : k === 'repair' && st.idx !== undefined ? g.houses[st.idx] : null;
  if (k === 'rebuild' && h) { const [w, d] = BUILD_KINDS[st.hk].fp; return houseContours({ ...h, x: st.nx ?? h.x, y: st.ny ?? h.y, footprint: { width: w, depth: d } }, gap); }
  if (k === 'extend' && h) { const p = shiftPlace(h, backDir(h), EXT_DEPTH / 2); return houseContours({ ...h, x: p.x, y: p.y, footprint: { width: h.footprint?.width ?? 10, depth: (h.footprint?.depth ?? 10) + EXT_DEPTH } }, gap); }
  if (k === 'yardOut' && h) return houseContours({ ...h, out: { ...(h.out || {}), [st.part]: S.tick } }, gap).slice(1);
  if (k === 'repair' && h) return houseContours(h, gap);
  if (k === 'field' || k === 'clear') return [fieldContour(st, st.strip, gap)];
  if (k === 'fboat' || k === 'upkeep' || k === 'mend' || !BUILD_KINDS[k]) return null;
  return buildContours({ ...st, layout: st.layout, segments: st.layout?.segments }, gap);
}
// the ground taken on the island now: a cell index of contours with their owners
function fpTaken(S) {
  const cells = new Map(), add = (r, owner, yard = false) => { for (const c of fpCells(r)) (cells.get(c) || cells.set(c, []).get(c)).push({ r, owner, yard }); };
  for (const g of S.groups) {
    if (!g.home || g.dead) continue;
    for (const h of g.houses) if (!h.ruined) { for (const r of houseContours(h)) add(r, h); if (h.angle !== undefined) add(houseYard(h), h, true); }
    for (const b of g.builds) if (b.state !== 'ruin') for (const r of buildContours(b)) add(r, b);
    for (const f of g.fields) add(fieldContour(f), f);
    if (g.site) for (const r of siteContours(S, g, g.site) || []) add(r, g.site.hid !== undefined ? houseOf(g, g.site.hid) || g.site : g.site);
  }
  return cells;
}
// a candidate scan looks at the ground many times in a row: it is read once while nothing has been built or begun
function fpTakenCached(S) {
  let key = S.tick;
  for (const g of S.groups) if (g.home && !g.dead) key = key * 31 + g.houses.length * 7 + g.builds.length * 13 + g.fields.length * 17 + (g.site ? g.site.started + 1 : 0) | 0;
  if (S._fpTaken?.key !== key) S._fpTaken = { key, cells: fpTaken(S) };
  return S._fpTaken.cells;
}
// may these contours be built: dry ground (wet(c) allows a cell of water) and nothing else there but `skip`
function fpClear(S, rects, { skip = null, wet = null, taken = null, yards = true, skipYard = null } = {}) {
  const cells = taken || fpTaken(S);
  for (const r of rects) {
    if (r.minX < 0 || r.minY < 0 || r.maxX > N * CS || r.maxY > N * CS) return false;
    for (const c of fpCells(r)) {
      const t = S.ter[c];
      if ((t === 'w' || t === 's') && !(wet && wet(c))) return false;
      for (const o of cells.get(c) || []) if (o.owner !== skip && (yards || !o.yard) && !(o.yard && o.owner === skipYard) && fpOverlap(r, o.r)) return false;
    }
  }
  return true;
}
const fpWet = st => st.kind === 'bridge' ? c => (st.cells || []).includes(c) : st.kind === 'pier' ? c => c === st.water : null;
// a site is begun only on ground it can take (from beginSite); FP_GAP keeps a step between neighbours
function fpStats(S) { return S.stats.footprint || (S.stats.footprint = { ok: {}, no: {} }); }
function siteClear(S, g, st, taken) {
  const rects = siteContours(S, g, st, FP_GAP);
  if (!rects) return true;
  const own = st.hid !== undefined ? houseOf(g, st.hid) : st.kind === 'repair' && st.idx !== undefined ? g.houses[st.idx] : null;
  const parent = st.parentH !== undefined ? houseOf(g, st.parentH) : null; // a married child builds in the parents' yard
  // a new building keeps off the yards; work on a yard that already stands is checked against buildings only
  // an outbuilding is set clear of its own house too: only the house's other outbuildings, laid out anew, are skipped
  const body = st.kind === 'yardOut' && own ? houseContours(own)[0] : null;
  const ok = !(body && rects.some(r => fpOverlap(r, body))) &&
    fpClear(S, rects, { skip: own, skipYard: parent, wet: fpWet(st), taken, yards: !YARD_WORKS.has(st.kind) && st.kind !== 'repair' }), F = fpStats(S), k = st.kind === 'yardOut' ? st.part : st.kind === 'rebuild' ? 'rebuild:' + st.hk : st.kind;
  (ok ? F.ok : F.no)[k] = ((ok ? F.ok : F.no)[k] || 0) + 1;
  return ok;
}
// the first ruin of the village that can be put back up where it stood (from jobs): a ruin whose ground has since been
// taken by another building is left to be taken apart for its timber
function ruinSite(S, g) {
  let taken = null;
  for (let idx = 0; idx < g.houses.length; idx++) {
    const hh = g.houses[idx];
    if (!hh.ruined) continue;
    const site = { kind: 'repair', idx, x: hh.x, y: hh.y, angle: hh.angle, footprint: hh.footprint, prog: 0, need: 20 };
    if (siteClear(S, g, site, taken ||= fpTaken(S))) return site;
  }
  return null;
}
/* ---------- site choice by land, access and the needs of the building ---------- */
// does the straight way between two points run over the river (a bridge's cells count as dry)
function riverBetween(S, a, b) {
  return !visitLine(a, b, CS, N, c => S.ter[c] !== 'w' || !!S.bridge[c]);
}
function placeBy(S, g, kind, focus = g.home) {
  const K = BUILD_KINDS[kind];
  if (!K || !g.home) return null;
  if (kind === 'bridge') return bridgeSpot(S, g);
  if (kind === 'palisade') return wallSite(S, g);
  if (kind === 'fboat') return g.landing ? { kind, x: g.landing.x, y: g.landing.y, prog: 0, need: K.need } : null;
  if (focus === g.home && townable(g) && (kind === 'well' || TOWN_COMMON[kind])) { // Ж4: by the square or on the street
    const st = kind === 'well' ? townWell(S, g) : townSite(S, g, kind);
    if (st) return st;
  }
  const tags = K.place;
  if ((tags.includes('river') || tags.includes('downstream')) && !S.river) return null;
  const plan = planOf(S, g), angle = Math.atan2(plan.uy, plan.ux);
  const radius = kind === 'house' ? 6 : kind === 'cemetery' ? 10 : Math.ceil(Math.min(8, Math.min(...K.fp) / 2 + 1));
  const field = kind === 'granary' ? g.fields.reduce((near, f) => !near || dist(f, g.home) < dist(near, g.home) ? f : near, null) : null;
  const quarry = kind === 'workshop' && g.stoneCell != null ? cellCenter(g.stoneCell) : null;
  const wind = tags.includes('downwind') ? S.wind : null;
  const hill = tags.includes('hill'), shore = tags.includes('shore');
  const downstream = tags.includes('downstream'), riverbank = downstream || tags.includes('river');
  const common = g.geometry && g.geometry.type === g.planType ? g.geometry.common : null;
  const reserved = common && (kind !== 'well' || common.kind !== 'green');

  const brine = tags.includes('brine'), woodland = tags.includes('woodland'), deposit = tags.includes('deposit');
  if (focus === g.home && (brine || woodland || deposit)) {
    if (woodland) {
      const c = nearestForest(S, g.home, g, true);
      focus = c == null ? null : cellCenter(c);
    } else {
      const source = brine ? 'salt' : kind === 'kiln' ? 'clay' : 'ore';
      focus = depositsNear(S, g).find(d => d.kind === source);
    }
    if (!focus) return null;
  }
  const radii = brine || woodland ? [16, 28, 42, 58, 78, 105, 133, 162, 190, 220, 245] : [16, 28, 42, 58, 78, 105, 133, 162];
  const otherWells = kind === 'well' ? g._buildingViews.well : [];
  const [fw, fd] = K.fp, taken = fpTakenCached(S); // Ф4: the whole contour must find dry, free ground
  const cands = [];
  let site = null, dry = null;
  // Ф4: of the places in score order, the first one reached from the middle of the village without a ford
  const pick = () => {
    cands.sort((a, b) => b.score - a.score);
    for (const { p } of cands) {
      const st = siteAt(p);
      if (kind === 'house' && houseForestBlocked(S, g, st)) continue;
      if ((dry ||= dryApproaches(S))(g.home, st.entrance || st)) return st;
    }
    cands.length = 0;
    return null;
  };
  const siteAt = p => {
    const need = kind === 'well' && wellOk(S, p.x, p.y) < 0.5 ? K.deepNeed : K.need, st = { kind, ...p, angle, prog: 0, need };
    // a house on free ground faces the middle of the village: its door, and so its yard behind it, lie across its width
    if (kind === 'house') {
      let nx = -Math.sin(angle), ny = Math.cos(angle);
      if (nx * (g.home.x - p.x) + ny * (g.home.y - p.y) < 0) { nx = -nx; ny = -ny; }
      st.entrance = { x: p.x + nx * (fd / 2 + 1), y: p.y + ny * (fd / 2 + 1) };
    }
    return st;
  };
  for (const r of radii) {
    if (kind === 'well' && r > (otherWells.length ? 105 : 58)) break;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + angle;
      const p = { x: g.home.x + r * Math.cos(a), y: g.home.y + r * Math.sin(a) };
      if (reserved && dist(p, common) < common.radius + radius) continue;
      if (g.town && townLotHit(g, p, radius)) continue; // Ж4: what is not built by the plan keeps off its yards and streets
      if (otherWells.some(b => dist(p, b) < 45) || !plotOk(S, g, p, radius, hill)) continue;
      if (!fpClear(S, [fpRect(p.x, p.y, fw, fd, angle, FP_GAP)], { taken })) continue;
      if (kind === 'house' && riverBetween(S, g.home, p)) continue; // a family settles on the village's own bank, not across a ford from it
      const street = distanceToSegment(p, plan.street.a, plan.street.b);
      const river = riverDist(S, p.x, p.y), tile = S.ter[cellAt(p.x, p.y)];
      if ((hill && tile !== 'h') || (shore && tile !== 'b') || (riverbank && river > 85) || (downstream && p.y <= g.home.y)) continue;
      const toSource = brine || woodland || deposit ? dist(p, focus) : 0;
      if ((brine && toSource > 42) || (woodland && toSource > 75)) continue;
      let score = -toSource - r - (tags.includes('road') ? street * 0.5 : 0);
      if (tags.includes('edge')) score += r * 2 - Math.abs(r - 75) * 2;
      if (tags.includes('center')) score -= Math.max(0, r - 58);
      if (tags.includes('river')) score -= river * 2;
      if (downstream) score += Math.min(p.y - g.home.y, 100) - river;
      if (wind) score += (p.x - g.home.x) * wind.x + (p.y - g.home.y) * wind.y;
      if (kind === 'granary') score += Math.min(50, river - 24) - (field ? dist(p, field) * 0.5 : 0);
      if (kind === 'haybarn') score -= dist(p, focus) * 0.6;
      if (kind === 'workshop') score -= (quarry ? dist(p, quarry) * 0.6 : 0) + Math.max(0, 24 - r) * 2;
      if (kind === 'well') score += wellOk(S, p.x, p.y) * 85 + 2 * (r - dist(p, focus));
      if (kind === 'cemetery') score = (r < 42 ? -500 : -Math.abs(r - 75)) + Math.min(40, street) * 0.8;
      cands.push({ score, p });
    }
    if (kind === 'house' && cands.length && (site = pick())) return site; // a house takes the nearest ring with room
  }
  return cands.length ? pick() : null;
}
/* Б4а: deposits belong to the land. Work orders drive village production. */
const CRAFT_STOCKS = ['clay', 'pots', 'charcoal', 'ore', 'iron', 'salt', 'charWood'];
const CRAFT_TRANSFER = [...CRAFT_STOCKS, 'freshFood', 'curedFood'];
const CRAFT_WORKS = new Set(['kiln', 'charcoal', 'bloomery', 'smithy', 'saltern']);
const CRAFT_RECIPES = {
  firePots: { work: 6, input: { clay: 2, fuel: 1 }, output: 'pots', amount: 4 },
  burnCharcoal: { work: 5, input: { charWood: 4 }, output: 'charcoal', amount: 1 },
  smeltIron: { work: 8, input: { ore: 2, charcoal: 2 }, output: 'iron', amount: 2 },
  forgeIron: { work: 6, input: { iron: 1, charcoal: 0.25 }, output: 'ironTools', amount: 2 },
  boilSalt: { work: 5, input: { fuel: 2 }, output: 'salt', amount: 2 }
};
const CRAFT_JOBS = ['forgeIron', 'smeltIron', 'burnCharcoal', 'digOre', 'boilSalt', 'firePots', 'digClay'];
const DEPOSIT_RANGE = { clay: 245, ore: 330, salt: 190 };
const DEPOSIT_WORD = { clay: 'глина', ore: 'болотная руда', sea: 'морская вода', spring: 'соляной ключ' };
const ironOf = (S, g) => g?.iron || 0;
const saltOf = (S, g) => g?.salt || 0;
const ironToolsOf = g => g.ironTools || 0;
const stoneToolsOf = g => Math.max(0, (g.tools || 0) - ironToolsOf(g));

function geology(S) {
  // A separate seeded stream keeps geology from reshuffling the first boats.
  const geo = { rng: (S.seed ^ 0x294df63b) | 0 };
  const clay = [], ore = [], coast = [], springs = [];
  for (let cell = 0; cell < S.ter.length; cell++) {
    const tile = S.ter[cell], { x, y } = cellCenter(cell);
    if (tile === 'b') { coast.push({ cell, x, y, score: rnd(geo) }); continue; }
    if (!'grmf'.includes(tile)) continue;
    const low = S.relief[cell] / 1000, river = riverDist(S, x, y);
    const marsh = tile === 'm', wet = marsh || low < 0.55 && (river < 115 || tile === 'r');
    const edge = tile === 'f' || [cell - 1, cell + 1, cell - N, cell + N].some(c => S.ter[c] === 'f');
    if (river < 88 || low < 0.53 || marsh) {
      clay.push({ cell, x, y, score: rnd(geo) + (river < 65 ? 0.24 : 0) + (marsh ? 0.12 : 0) });
    }
    if (wet || edge && low < 0.61) ore.push({ cell, x, y, score: rnd(geo) + (wet ? 0.24 : 0) + (edge ? 0.24 : 0) });
    if (tile === 'r' && low < 0.5 && river > 65) springs.push({ cell, x, y, score: rnd(geo) });
  }
  const deposits = [];
  const scatter = (list, kind, source, count, spacing, base, extra) => {
    const selected = [];
    for (const { cell, x, y } of list.sort((a, b) => b.score - a.score)) {
      if (selected.length >= count) break;
      const point = { x, y };
      if (selected.some(p => dist(point, p) < spacing)) continue;
      const capacity = base === null ? null : base + Math.floor(rnd(geo) * extra);
      selected.push(point);
      deposits.push({ id: deposits.length, kind, source, cell, x, y, capacity, remaining: capacity });
    }
  };
  scatter(clay, 'clay', 'clay', 20, 100, 95, 110);
  if (rnd(geo) < (S.islandType === 'marsh' ? 0.92 : 0.77)) scatter(ore, 'ore', 'ore', 12, 125, 100, 140);
  if (rnd(geo) < 0.98) scatter(coast, 'salt', 'sea', 32, 56, null, 0);
  if (rnd(geo) < 0.15) scatter(springs, 'salt', 'spring', 1, 0, 45, 45);
  return deposits;
}

function depositsNear(S, g) {
  if (!g?.home) return [];
  return (S.deposits || []).filter(d =>
    d.remaining !== 0 && dist(d, g.home) <= DEPOSIT_RANGE[d.kind]
    && reach(S, g.home.x, g.home.y, d.x, d.y)
  ).sort((a, b) => dist(a, g.home) - dist(b, g.home));
}
const depositView = S => (S.deposits || []).map(d => ({ ...d, word: DEPOSIT_WORD[d.source] }));

function initCrafts(g) {
  for (const stock of CRAFT_STOCKS) g[stock] ??= 0;
  g.ironTools ??= 0; // Tools recorded by earlier models were stone.
}
function transferTools(from, to, amount) {
  if (!amount) return;
  const iron = ironToolsOf(from) * (amount / from.tools);
  from.tools -= amount;
  to.tools = (to.tools || 0) + amount;
  if (iron) { from.ironTools -= iron; to.ironTools = ironToolsOf(to) + iron; }
}
function transferCraftStocks(from, to, share) {
  for (const stock of CRAFT_TRANSFER) {
    const amount = (from[stock] || 0) * share;
    if (amount) { from[stock] -= amount; to[stock] = (to[stock] || 0) + amount; }
  }
}

const craftBuilding = (g, kind) => g.builds.find(b => b.kind === kind && b.state !== 'ruin');
const craftStats = S => S.stats.crafts ||= { built: {}, made: {} };
const saltSourceUsable = d => d && (d.remaining === null || d.remaining >= 1);
function craftPlan(S, g) {
  const near = depositsNear(S, g);
  const sites = {};
  for (const kind of CRAFT_WORKS) sites[kind] = craftBuilding(g, kind) || null;
  const clay = near.find(d => d.kind === 'clay' && !S.occ[d.cell]);
  const ore = near.find(d => d.kind === 'ore' && !S.occ[d.cell]);
  const salt = near.find(d => d.kind === 'salt' && saltSourceUsable(d));
  const brine = sites.saltern && near.find(d => d.kind === 'salt' && saltSourceUsable(d) && dist(d, sites.saltern) <= 48);
  const firewood = g.fuelCell == null ? null : cellCenter(g.fuelCell);
  return { sites, clay, ore, salt, brine, firewood };
}
function craftSite(S, g, plan, n, window) {
  if (!plan || !window || g.houses.length < 2 || g.treasury < n * 2) return null;
  const { sites, clay, ore, salt, firewood } = plan;
  const wantsIron = n >= 8 && firewood && (ore || g.ore >= 2 || g.iron >= 1);
  const next = [
    [n >= 6 && salt && (g.landing || salt.source === 'spring'), 'saltern', salt],
    [wantsIron, 'charcoal', firewood],
    [wantsIron && sites.charcoal, 'bloomery', ore || sites.charcoal],
    [sites.bloomery && (ore || g.iron >= 1), 'smithy', sites.bloomery],
    [n >= 6 && clay, 'kiln', clay]
  ];
  for (const [want, kind, focus] of next) {
    const k = BUILD_KINDS[kind];
    if (!want || sites[kind] || g.stone < k.stone || window < k.window) continue;
    const site = placeBy(S, g, kind, focus);
    if (site) return site;
  }
  return null;
}

function finishCraftSite(S, g, site) {
  const b = addBuilding(S, g, site), stats = craftStats(S).built;
  stats[b.kind] = (stats[b.kind] || 0) + 1;
  b.craftEvent = cite(S, note(S, 'tech', '«' + g.name + '» заканчивает постройку: ' + BUILD_KINDS[b.kind].word, b.x, b.y, g.hue, { gs: [g.id] }).id);
  ironOwnerAtBuild(S, g, b); // Б4б
}

function craftOrders(S, g, plan, lean) {
  const orders = {};
  if (!plan || lean || g.members.length < 6) return orders;
  const { sites, clay, ore, brine } = plan, n = g.members.length;
  const ironDemand = ironToolsOf(g) < n * 0.65;
  if (sites.smithy && ironDemand && g.iron >= 1 && g.charcoal >= 0.25) orders.forgeIron = { building: sites.smithy.id };
  if (sites.bloomery && g.iron < Math.max(3, n * 0.3) && g.ore >= 2 && g.charcoal >= 2) orders.smeltIron = { building: sites.bloomery.id };
  if (sites.charcoal && g.charcoal < 4 && (ore || g.ore >= 2 || g.iron >= 1)) {
    orders.burnCharcoal = { building: sites.charcoal.id };
    if (g.charWood < 4 && g.charCell == null) g.charCell = nearestForest(S, sites.charcoal, g, true);
  }
  if (sites.bloomery && ore && g.ore < 6) orders.digOre = { deposit: ore.id };
  if (sites.saltern && brine && g.salt < Math.max(4, n * 0.75)) orders.boilSalt = { building: sites.saltern.id, deposit: brine.id };
  if (sites.kiln && g.pots < n * 0.65) {
    if (g.clay >= 2) orders.firePots = { building: sites.kiln.id };
    if (clay && g.clay < 5) orders.digClay = { deposit: clay.id };
  }
  return orders;
}

function craftFirewood(S, g, building) {
  const c = g.charCell;
  if (c == null) return null;
  if (!S.occ[c] && forestAvailable(S, c, true) > 0.25 && usable(S, c, g) && !forestClosed(S, c, g)) return c;
  return g.charCell = nearestForest(S, building, g, true);
}
function craftTarget(S, g, job) {
  const order = g.craftOrders?.[job];
  if (!order) return null;
  if (order.building === undefined) {
    const d = S.deposits[order.deposit];
    return d?.remaining > 0 && !S.occ[d.cell] ? d : null;
  }
  const building = buildingById(g, order.building);
  if (!building || building.state === 'ruin') return null;
  if (job !== 'burnCharcoal' || g.charWood >= 4) return building;
  const c = craftFirewood(S, g, building);
  return c == null ? null : cellCenter(c);
}

function craftWork(S, g, worker, effort) {
  const job = worker.job, order = g.craftOrders[job], target = craftTarget(S, g, job);
  if (!target || !within(worker.x - target.x, worker.y - target.y, 24)) return false;
  const d = S.deposits[order.deposit];
  if (order.building === undefined) {
    if (worker.load && worker.lk !== d.kind) return false;
    const take = Math.min(d.remaining, effort * 0.75);
    if (take <= 0) return false;
    d.remaining -= take;
    load(worker, d.kind, take);
    if (!d.remaining) worker.haul = true;
    return true;
  }
  if (job === 'burnCharcoal' && g.charWood < 4) {
    if (worker.load && worker.lk !== 'charWood') return false;
    const cut = cutWood(S, g, g.charCell, effort * 0.85, true);
    if (!cut) return false;
    load(worker, 'charWood', cut);
    const stats = craftStats(S);
    stats.charWoodCut = (stats.charWoodCut || 0) + cut;
    return true;
  }
  const recipe = CRAFT_RECIPES[job];
  if (job === 'boilSalt' && !saltSourceUsable(d)) return false;
  const reserve = recipe.input.fuel ? hearthDemand(S, g, seasonOf(S.tick, S.climate) === 0) * 1.5 : 0;
  const inputs = Object.entries(recipe.input);
  if (inputs.some(([stock, amount]) => (g[stock] || 0) < amount + (stock === 'fuel' ? reserve : 0))) return false;
  const progress = g.craftProgress ||= {};
  const work = (progress[job] || 0) + effort;
  progress[job] = work;
  if (work < recipe.work) return effort > 0;
  progress[job] -= recipe.work;
  for (const [stock, amount] of inputs) g[stock] -= amount;
  if (job === 'boilSalt' && d.remaining !== null) d.remaining -= 1;
  g[recipe.output] += recipe.amount;
  if (recipe.output === 'ironTools') g.tools += recipe.amount;
  const made = craftStats(S).made;
  made[recipe.output] = (made[recipe.output] || 0) + recipe.amount;
  if (recipe.output === 'iron' || recipe.output === 'salt') firstCraft(S, g, target, recipe.output, d, worker);
  craftMade(S, g, worker, job, target, recipe.amount); // Б4б: the owner, the smith's pay, the chief's share
  return true;
}

function firstCraft(S, g, building, product, source, worker) {
  const firsts = g.craftFirst ||= {};
  if (firsts[product]) return;
  const world = S.craftFirst ||= {};
  const first = !world[product], iron = product === 'iron';
  const why = iron ? 'Болотную руду нагрели в горне на древесном угле.'
    : source.source === 'sea' ? 'Выпарили морскую воду на дровах.' : 'Выпарили воду соляного ключа на дровах.';
  const event = log(S, 'tech', (iron ? 'Первое железо' : 'Первая соль') + ' в «' + g.name + '»', building.x, building.y, g.hue,
    { craft: product, first, why, gs: [g.id], who: [worker.id], causes: [building.craftEvent].filter(Boolean) });
  firsts[product] = cite(S, event.id);
  if (first) world[product] = event.id;
}

function craftView(S, g) {
  const buildings = g.builds.filter(b => CRAFT_WORKS.has(b.kind)).map(b => ({
    id: b.id, kind: b.kind, x: b.x, y: b.y, built: b.built, angle: b.angle, footprint: { ...b.footprint }, state: b.state
  }));
  return {
    stocks: Object.fromEntries(CRAFT_STOCKS.map(k => [k, g[k] || 0])),
    tools: { stone: stoneToolsOf(g), iron: ironToolsOf(g) },
    buildings, deposits: depositsNear(S, g).map(d => d.id),
    site: CRAFT_WORKS.has(g.site?.kind) ? { ...placedSite(g.site), kind: g.site.kind, phase: g.site.phase,
      footprint: { ...g.site.footprint }, materials: { ...g.site.materials }, progress: g.site.prog / g.site.need } : null,
    jobs: g.members.flatMap(id => {
      const job = S._agentsById[id]?.job, order = g.craftOrders?.[job];
      return order ? [{ id, job, ...order }] : [];
    }),
    first: { ...g.craftFirst }
  };
}

// The two animal-food subsets share the treasury but have their own spoilage rates.
function animalFoodIn(g, amount) {
  if (!amount) return;
  g.treasury += amount;
  g.freshFood = (g.freshFood || 0) + amount;
}
function animalFoodKeep(g, before) {
  if (!g.freshFood && !g.curedFood) return;
  const fraction = before > 0 ? Math.max(0, g.treasury) / before : 0;
  g.freshFood *= fraction;
  g.curedFood *= fraction;
}
function foodSpoilage(S, g, adults) {
  const rate = g.granary ? 0.003 : 0.015, total = Math.max(0, g.treasury);
  const grain = Math.min(g.grain || 0, total);
  const tracked = Math.min(1, (total - grain) / ((g.freshFood || 0) + (g.curedFood || 0) || 1));
  const fresh = (g.freshFood || 0) * tracked, cured = (g.curedFood || 0) * tracked;
  const preserve = Math.min(fresh, saltOf(S, g) * 6);
  g.salt -= preserve / 6;
  const cold = seasonOf(S.tick, S.climate) === 0;
  const freshRate = cold ? 0.055 : 0.16, curedRate = cold ? 0.006 : 0.012;
  const potShield = Math.min(1, g.pots / Math.max(1, adults * 0.5)) * 0.72;
  const grainLoss = grain * rate * (1 - potShield);
  g.grain = grain - grainLoss;
  g.freshFood = (fresh - preserve) * (1 - freshRate);
  g.curedFood = (cured + preserve) * (1 - curedRate);
  g.treasury -= grainLoss + (total - grain - fresh - cured) * rate + fresh + cured - g.freshFood - g.curedFood;
  if (cold && cured + preserve > 0) {
    const saved = (cured + preserve) * (freshRate - curedRate);
    const stats = craftStats(S);
    stats.winterFoodSaved = (stats.winterFoodSaved || 0) + saved;
  }
}
/* Mature trunks supply timber and seeds. Copses and branches supply fuel. */
const FOREST_STAGE = Object.freeze({ open: 0, meadow: 1, stumps: 2, scrub: 3, young: 4, mature: 5 });
const FOREST = FOREST_STAGE;
const FOREST_STOCK = [0, 0, 0, 7, 26, 60];
const FOREST_MONTHS = [0, 60, 60, 240, 456, 0];
const SPROUT_MONTHS = 144;
// In a standing wood the fuel cutters take brush and branches. Felling for
// timber takes the trunks as well. Young trees leave less for firewood.
const BRANCH_CAP = [0, 0, 0, 0, 10, 16];
const BRANCH_GROWTH = [0, 0, 0, 0, 0.22, 0.32];

function initialBranches(S) {
  return S.forest.map((stage, c) => stage >= FOREST.young
    ? BRANCH_CAP[stage] * clamp(S.wood[c] / FOREST_STOCK[stage], 0, 1)
    : 0);
}
const forestWord = ['открытая земля', 'луг', 'пни', 'кустарник', 'молодой лес', 'зрелый лес'];

function forestInit(S) {
  S.forest = Array.from(S.ter, (t, c) => t !== 'f' ? FOREST.open : S.wood[c] > 0 ? FOREST.mature : FOREST.stumps);
  S.forestAge = new Array(S.forest.length).fill(0);
  S.forestCuts = {};
  S.forestStools = {};
  S.forestBranches = initialBranches(S);
}
function forestPlot(S, c) {
  if (!Number.isInteger(c) || c < 0 || c >= N * N) return null;
  return { stage: S.forest[c], stock: S.wood[c], fuel: forestAvailable(S, c, true), months: S.forestAge[c], cut: S.forestCuts[c] };
}
function clearanceOf(S, c) {
  if (!Number.isInteger(c) || c < 0 || c >= N * N || S.occ[c] || !'gfmr'.includes(S.ter[c])) return null;
  const stage = S.forest[c];
  const stumps = stage === FOREST.stumps || stage >= FOREST.young;
  return { work: [40, 40, 55, 55, 80, 125][stage], stumps, days: [14, 14, 28, 25, 45, 70][stage] };
}
function forestLand(S, c, stage, stock = 0) {
  S.forest[c] = stage; S.forestAge[c] = 0; S.wood[c] = stock;
  S.forestBranches[c] = BRANCH_CAP[stage] / 2;
  if (stage === FOREST.open || stage >= FOREST.young) delete S.forestStools[c];
}
function abandonForestPlot(S, c) {
  if (c === null || c === undefined || S.occ[c] || !'gr'.includes(S.ter[c]) || S.forest[c] !== FOREST.open) return;
  forestLand(S, c, FOREST.meadow);
}
function forestAvailable(S, c, fuel) {
  const stage = S.forest[c];
  if (!fuel) return stage === FOREST.mature ? S.wood[c] : 0;
  if (stage < FOREST.scrub) return 0;
  return stage === FOREST.scrub ? S.wood[c] : S.forestBranches[c];
}
function cutWood(S, g, c, amount, fuel) {
  const stage = S.forest[c], take = Math.min(forestAvailable(S, c, fuel), amount);
  if (take <= 0) return 0;
  if (fuel && stage >= FOREST.young) {
    S.forestBranches[c] -= take;
    return take;
  }
  S.wood[c] -= take;
  if (S.wood[c] > 0.25) return take;
  if (stage < FOREST.young) {
    forestLand(S, c, FOREST.scrub);
    return take;
  }
  forestLand(S, c, FOREST.stumps);
  S.forestStools[c] = true;
  S.ter = S.ter.slice(0, c) + 'g' + S.ter.slice(c + 1);
  S.navV++;
  const { x, y } = cellCenter(c);
  const ev = log(S, 'forest', `«${g.name}» вырубает участок леса`, x, y, g.hue, {
    why: sent([stage === FOREST.mature ? 'здесь стоял зрелый лес' : 'лес ещё был молод', 'дерево пошло на стройку и ремесло', 'на участке остались пни']), gs: [g.id]
  });
  S.forestCuts[c] = cite(S, ev.id);
  if (S.groves && S.groves[c]) groveCut(S, g, c, ev.id); // Л3: a grove felled
  S.lastForestCut = ev.id;
  g.forestCut = ev.id;
  g.forestCutTick = S.tick;
  S.stats.forestFelled = (S.stats.forestFelled || 0) + 1;
  return take;
}
function seedTreesNear(stage, c) {
  const x = c % N, y = Math.floor(c / N);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy || x + dx < 0 || x + dx >= N || y + dy < 0 || y + dy >= N) continue;
    if (stage[c + dx + dy * N] === FOREST.mature) return true;
  }
  return false;
}
function grazedForestCells(S) {
  const grazed = new Uint8Array(N * N);
  for (const g of S.groups) {
    if (!g.pasture || !grazingNeed(g)) continue;
    const c = cellAt(g.pasture.x, g.pasture.y), x = c % N, y = Math.floor(c / N), radius = Math.min(4, 1 + Math.floor(grazingNeed(g) / 3));
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy > radius * radius || x + dx < 0 || x + dx >= N || y + dy < 0 || y + dy >= N) continue;
      grazed[c + dx + dy * N] = 1;
    }
  }
  return grazed;
}
function forestMonth(S) {
  const prior = S.forest.slice(), grazed = grazedForestCells(S);
  let ter = null, mature = 0;
  for (let c = 0; c < prior.length; c++) {
    const stage = prior[c];
    if (stage === FOREST.open || S.occ[c]) continue;
    if (stage >= FOREST.scrub) {
      const growth = stage === FOREST.mature ? 0.035 : stage === FOREST.young ? 0.08 : grazed[c] ? 0.012 : 0.07;
      if (stage >= FOREST.young)
        S.forestBranches[c] = Math.min(BRANCH_CAP[stage], S.forestBranches[c] + BRANCH_GROWTH[stage]);
      S.wood[c] = Math.min(FOREST_STOCK[stage], S.wood[c] + growth);
    }
    if (stage === FOREST.mature) { mature++; continue; }
    if (grazed[c] && (stage < FOREST.young || S.forestAge[c] < 120)) continue;
    const sprouts = stage === FOREST.scrub && S.forestStools[c];
    if (stage === FOREST.scrub && !sprouts && !seedTreesNear(prior, c)) { S.forestAge[c] = 0; continue; }
    if (++S.forestAge[c] < (sprouts ? SPROUT_MONTHS : FOREST_MONTHS[stage])) continue;
    const next = stage === FOREST.young ? FOREST.mature : stage === FOREST.scrub ? FOREST.young : FOREST.scrub;
    const stock = next === FOREST.mature ? Math.max(32, S.wood[c]) : next === FOREST.young ? Math.max(8, S.wood[c]) : 1;
    forestLand(S, c, next, stock);
    if (next === FOREST.young) (ter ||= S.ter.split(''))[c] = 'f';
    if (next === FOREST.mature) mature++;
  }
  if (ter) { S.ter = ter.join(''); S.navV++; }
  if (!mature && S.stats.forestFelled && S.stats.timberGone === undefined) {
    S.stats.timberGone = S.tick;
    const cause = S.lastForestCut;
    log(S, 'forest', 'На острове кончился строевой лес', S.isle.x, S.isle.y, 40, {
      why: 'Зрелые деревья вырублены. Кустарник даёт дрова, но стволов для домов, лодок и мостов больше нет. Молодого леса придётся ждать десятилетиями.',
      causes: cause ? [cause] : undefined
    });
  }
}
function forestTarget(S, g, fuel = false) {
  const key = fuel ? 'fuelCell' : 'woodCell', c = g[key];
  if (c == null) return null;
  if (!S.occ[c] && usable(S, c, g) && !forestClosed(S, c, g) && forestAvailable(S, c, fuel) > 0.25) return c; // Л3: bans and groves
  return g[key] = nearestForest(S, g.home, g, fuel);
}
/* Village hearths share firewood. Straw from harvest and dry dung can only partly replace it. */
function hearthDemand(S, g, winter = seasonOf(S.tick, S.climate) === 0) {
  const hearths = g.hearths || 0;
  if (!hearths) return 0;
  const cold = S.climate === 'north' ? 0.12 : S.climate === 'south' ? 0.057 : 0.085;
  return hearths * (0.045 + (winter ? cold : 0)) + Math.min(g.members.length, hearths * 5) * 0.01;
}
function hearthDay(S, g, season) {
  if (!g.hearths) return;
  const winter = season === 0, use = hearthDemand(S, g, winter);
  const reserved = g.wattleNeed ? 1 : 0;
  const wood = Math.min(Math.max(0, (g.fuel || 0) - reserved), use);
  g.fuel = (g.fuel || 0) - wood;
  if (!winter && g.goats) {
    const stock = g.dung || 0;
    g.dung = stock + Math.max(0, Math.min(g.goats * 0.9 - stock, g.goats * 0.0025));
  }
  const straw = Math.min(g.straw || 0, (use - wood) / 0.55);
  const dung = Math.min(g.dung || 0, Math.max(0, (use - wood - straw * 0.55) / 0.60));
  if (straw) g.straw -= straw;
  if (dung) g.dung -= dung;
  g.heat = clamp((wood + straw * 0.55 + dung * 0.60) / use, 0, 1);
  g.hearthSmoke = (straw * 0.55 + dung * 0.60) / use;
  if (wood < use * 0.85) g.fuelDays = (g.fuelDays || 0) + 1;
}
function hearthMonth(S) {
  for (const g of S.groups) {
    if (!g.home) continue;
    const used = new Set();
    for (const id of g.members) {
      const person = S._agentsById[id];
      if (person?.house) used.add(person.house);
    }
    g.hearths = g.houses.reduce((n, h) => n + (!h.ruined && (used.has(h.id) || S._a.get(h.owner)?.group === g.id) ? 1 : 0), 0);
    if (g.straw) g.straw *= 0.97;
    if ((g.fuelDays || 0) >= 15) {
      S.stats.fuelShortMonths = (S.stats.fuelShortMonths || 0) + 1;
      if (S.tick >= (g.fuelNews || 0)) {
        g.fuelNews = S.tick + 720;
        log(S, 'forest', `В «${g.name}» не хватает дров`, g.home.x, g.home.y, g.hue, {
          why: sent([g.fuelCell == null ? 'поблизости негде заготавливать дрова' : 'лесорубы не успевают пополнять запас', g.hearthSmoke > 0 ? 'жгут солому и сухой помёт, в домах дымно' : '', seasonOf(S.tick, S.climate) === 0 ? 'очаги остывают, жильцы мёрзнут' : 'дров не хватает даже для готовки']), gs: [g.id], causes: g.forestCut ? [g.forestCut] : undefined
        });
      }
    }
    g.coldRun = (g.fuelDays || 0) >= 15 ? (g.coldRun || 0) + 1 : 0; // Л3: months in a row with too little firewood
    g.fuelDays = 0;
  }
}
function beginEarthHouse(S, g) {
  const wood = g.wood >= 1 ? 1 : 0, wattles = wood ? 0 : 1;
  if (wattles && (!g.wattleNeed || (g.fuel || 0) < wattles)) return false;
  const site = plotChoice(S, g, g.yardNext?.q) || houseSpot(S, g); // Б8: the family's quarter
  return !!site && beginSite(S, g, { ...site, need: 90, earth: true, wattles, forH: g.yardNext?.head }, wood);
}
function timberShortage(S, g, needsTimber) {
  if (!needsTimber || g.woodCell != null || g.wood >= 5 || S.tick < (g.timberNews || 0)) return;
  // The nearest cut is a cause even if it was another village that felled it.
  let cell = -1, distance = 420;
  for (const c in S.forestCuts) {
    const d = dist(cellCenter(+c), g.home);
    if (d < distance) { cell = +c; distance = d; }
  }
  const cause = g.forestCut || S.forestCuts[cell];
  if (!cause) return;
  const cut = eventById(S, cause);
  g.timberNews = S.tick + 1080;
  log(S, 'forest', `В «${g.name}» строить не из чего`, g.home.x, g.home.y, g.hue, {
    why: sent([cut ? `ближний лес вырубили в ${Math.floor(cut.t / 360)}-м году` : 'ближний лес сведён', 'запас брёвен иссяк, а молодые деревья ещё тонки', 'для новых срубов и починки нужны брёвна']),
    gs: [g.id], causes: [cause]
  });
}
/* Ф6: occupied ground has a different future from a woodland harvest. */
function settlementForestBlocked(S, g, c) {
  return S.forest[c] >= FOREST.stumps &&
    (!!S.groves?.[c] || forestClosed(S, c, g) || !!(S.own?.[c] && S.own[c] !== g.id));
}

// the cells the street or the yards really take: two-fifths of the cell and more (sampled 5 × 5). A street six steps
// wide only passes through a forest cell as a woodland way; a yard clears its ground. Clearing every cell a contour
// touched took a sixth of the land of seed 5000 by year 60 and undid the regrowth of Ф5 (m73).
const SETTLE_COVER = 0.4;
function settlementForestCells(rects) {
  const out = new Set();
  for (const c of new Set(rects.flatMap(fpCells))) {
    const x0 = (c % N) * CS, y0 = Math.floor(c / N) * CS;
    let n = 0;
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
      const px = x0 + (i + 0.5) * CS / 5, py = y0 + (j + 0.5) * CS / 5;
      if (rects.some(R => { const dx = px - R.x, dy = py - R.y; return Math.abs(dx * R.u0 + dy * R.u1) <= R.w && Math.abs(-dx * R.u1 + dy * R.u0) <= R.d; })) n++;
    }
    if (n >= SETTLE_COVER * 25) out.add(c);
  }
  return out;
}

function settlementSiteClearing(S, g, site) {
  if (!['house', 'repair', 'rebuild', 'extend', 'yardOut'].includes(site.kind)) return [];
  const rects = siteContours(S, g, site) || [];
  if (site.kind === 'house') rects.push(houseYard({ ...site, kind: site.hk || 'house' }));
  return [...settlementForestCells(rects)].filter(c => S.forest[c] >= FOREST.stumps && !S.occ[c]);
}

function houseForestBlocked(S, g, p, hk) {
  return settlementSiteClearing(S, g, { ...p, kind: 'house', hk }).some(c => settlementForestBlocked(S, g, c));
}

function clearSettlementForest(S, g, cells, why, point, cause) {
  const cleared = [];
  let wood = 0, fuel = 0, felled = 0, terrain;
  for (const c of cells) {
    const stage = S.forest[c];
    if (stage < FOREST.stumps || S.occ[c] || settlementForestBlocked(S, g, c) || !'gfmr'.includes(S.ter[c])) continue;
    const stock = S.wood[c], branches = S.forestBranches[c];
    if (stage === FOREST.mature) wood += stock * 0.6;
    if (stage >= FOREST.young) felled++;
    fuel += branches + (stage === FOREST.scrub || stage === FOREST.young ? stock * 0.6 : 0);
    forestLand(S, c, FOREST.open);
    if (S.ter[c] === 'f') (terrain ||= S.ter.split(''))[c] = 'g';
    cleared.push(c);
  }
  if (!cleared.length) return;
  if (terrain) { S.ter = terrain.join(''); S.navV++; }
  g.wood = (g.wood || 0) + wood;
  g.fuel = (g.fuel || 0) + fuel;
  S.stats.settlementCleared = (S.stats.settlementCleared || 0) + cleared.length;
  const ev = log(S, 'forest', `«${g.name}» расчищает место под ${why}`, point.x, point.y, g.hue, {
    why: sent([wood > 0 ? 'годные стволы оставили на стройку' : '', fuel > 0 ? 'ветки и тонкое дерево собрали на дрова' : '', 'на расчищенной земле убрали пни и корни']),
    gs: [g.id], causes: cause ? [cause] : undefined
  });
  const id = cite(S, ev.id);
  for (const c of cleared) S.forestCuts[c] = id;
  if (felled) {
    S.stats.forestFelled = (S.stats.forestFelled || 0) + felled;
    S.lastForestCut = g.forestCut = id;
    g.forestCutTick = S.tick;
  }
}
/* ---------- weather and the agricultural year ---------- */
const STORM_CHANCE = [0.09, 0.045, 0.02, 0.06];
const RAIN_CHANCE = [0.18, 0.29, 0.19, 0.31];

function advanceWeather(S) {
  const w = S.weather ||= { rng: (S.rng ^ 0x149e63b5) | 0, stormDays: 0, seaOpenShare: 1, frostYear: -1 };
  const day = S.tick % 360, season = seasonOf(S.tick, S.climate), year = Math.floor(S.tick / 360);
  const draw = rnd(w);
  const drought = S.tick < S.drought;
  const storm = draw < STORM_CHANCE[season];
  const frost = !drought && !storm && season === 3 && day < 318 && draw > 0.992 && w.frostYear !== year;
  const rainChance = RAIN_CHANCE[season] * (S.climate === 'south' ? 0.78 : 1);
  const rain = !drought && !storm && !frost && draw < rainChance;
  w.kind = storm ? 'storm' : drought ? 'drought' : frost ? 'frost' : rain ? 'rain' : 'clear';
  if (season === 2 && !rain && !storm) w.hayDry = (w.hayDry || 0) + 1;
  w.year = year;
  w.stormDays += Number(storm);
  if (frost) w.frostYear = year;
  if (S.tick % 30 === 0) {
    w.seaOpenShare = (30 - w.stormDays) / 30;
    w.stormDays = 0;
  }
}

function farmQuota(season, fieldCount, available) {
  if (!fieldCount || !available || !season) return 0;
  if (season === 2) return Math.min(fieldCount, Math.max(1, Math.floor(available * 0.20)));
  if (season === 3) return Math.min(fieldCount * 3, Math.ceil(available * 0.60));
  return fieldCount * 2;
}

function farmYield(S, field, season, food, effort) {
  const weather = S.weather, year = weather.year;
  if (field.cropYear !== year) {
    field.cropYear = year;
    field.sown = 0;
    field.tended = 0;
  }
  const rain = weather?.kind === 'rain' ? 1.06 : 1;
  if (season === 1) {
    field.sown = Math.min(1, field.sown + effort * 0.022 * rain);
    return food * 0.86 * rain;
  }
  if (season === 2) {
    field.tended = Math.min(1, field.tended + effort * 0.029 * rain);
    return food * 1.45 * rain;
  }
  const frost = weather?.frostYear === year ? 0.81 : 1;
  return food * (0.85 + 0.55 * field.sown + 0.23 * field.tended) * frost;
}
/* Б2б: summer work on the land supplies winter forage. */
const LIVESTOCK = {
  goat: { word: 'козы', feed: 0.38, milk: 0.12, meat: 4, young: 0.34 },
  sheep: { word: 'овцы', feed: 0.48, milk: 0.05, meat: 5, young: 0.32 },
  cow: { word: 'коровы', feed: 1.7, milk: 0.6, meat: 20, young: 0.22 },
  pig: { word: 'свиньи', feed: 0.54, milk: 0, meat: 8, young: 0.85 }
};
const STOCK_KINDS = ['sheep', 'cow', 'pig'];
const GRAZERS = ['goat', 'sheep', 'cow'];
const HERD_WORKS = new Set(['haybarn', 'shepherdHut']);
const animalCount = (g, kind) => kind === 'goat' ? g.goats || 0 : g.livestock?.[kind] || 0;
const grazingNeed = g => (g.goats || 0) * LIVESTOCK.goat.feed + (g.livestock?.sheep || 0) * LIVESTOCK.sheep.feed + (g.livestock?.cow || 0) * LIVESTOCK.cow.feed;
const livestockHeads = g => (g.goats || 0) + (g.livestock?.sheep || 0) + (g.livestock?.cow || 0) + (g.livestock?.pig || 0);
const feedDays = S => S.climate === 'north' ? 126 : 90;
const housedHerd = g => (g.barns || 0) + g.houses.filter(h => !h.ruined && (h.kind === 'long' || h.kind === 'hall')).length;
const herdBuilding = (g, kind) => g.builds.find(b => b.kind === kind && b.state !== 'ruin');
const hayBarn = g => herdBuilding(g, 'haybarn');
const hayStore = g => hayBarn(g) || g.hayStack || g.home;
function countLivestock(S, key, n = 1) {
  const stats = S.stats.livestock ||= {};
  stats[key] = (stats[key] || 0) + n;
}

// Preserve the goat payments in Б2а. New livestock travels and passes to heirs with its owner.
function takeAnimalsWith(g, person, sign) {
  if (!g || !person.livestock) return;
  const stock = g.livestock ||= {};
  for (const kind of STOCK_KINDS) if (person.livestock[kind]) {
    stock[kind] = Math.max(0, (stock[kind] || 0) + sign * person.livestock[kind]);
  }
}
function combineAnimalStores(to, from) {
  if (from.livestock) {
    const stock = to.livestock ||= {};
    for (const kind of STOCK_KINDS) stock[kind] = (stock[kind] || 0) + (from.livestock[kind] || 0);
    from.livestock = {};
  }
  for (const kind of ['hay', 'wool']) if (from[kind]) {
    to[kind] = (to[kind] || 0) + from[kind];
    from[kind] = 0;
  }
}
function passLivestock(person, heirs) {
  if (!person.livestock) return;
  for (const heir of heirs) {
    const stock = heir.livestock ||= {};
    for (const kind of STOCK_KINDS) if (person.livestock[kind]) {
      stock[kind] = (stock[kind] || 0) + person.livestock[kind] / heirs.length;
    }
  }
  person.livestock = undefined;
}
function changeAnimals(S, g, kind, next) {
  if (kind === 'goat') { g.goats = next; return; }
  const previous = animalCount(g, kind);
  const stock = g.livestock ||= {};
  if (previous > 0) for (const id of g.members) {
    const person = S._agentsById[id];
    if (person?.livestock?.[kind]) person.livestock[kind] *= next / previous;
  }
  stock[kind] = next;
}
function landedLivestock(S, g, band, animals, boat) {
  if (!animals) return;
  const owner = band.reduce((a, b) => a.wealth >= b.wealth ? a : b);
  owner.livestock = { ...animals };
  takeAnimalsWith(g, owner, 1);
  const cargo = Object.keys(animals).map(k => LIVESTOCK[k].word).join(', ');
  note(S, 'herd', `На остров привозят скот: ${cargo}`, boat.x, boat.y, g.hue,
    { who: [owner.id], gs: [g.id], causes: [cite(S, boat.id)] });
  for (const kind of Object.keys(animals)) countLivestock(S, `landed_${kind}`, animals[kind]);
}

function rangeLand(S, g, cell) {
  const tile = S.ter[cell], owner = S.own?.[cell];
  return !S.occ[cell] && (!owner || owner === g.id) && 'grfh'.includes(tile);
}
function meadowLand(S, g, cell) {
  return rangeLand(S, g, cell) && 'gr'.includes(S.ter[cell]) &&
    (S.forest[cell] === FOREST.open || S.forest[cell] === FOREST.meadow);
}
function livestockLand(S, g) {
  const home = g.home, origin = cellAt(home.x, home.y), ix = origin % N, iy = origin / N | 0;
  const meadows = [], pastures = [];
  const wantsHay = grazingNeed(g) > 0, claimed = new Set();
  if (wantsHay) for (const other of S.groups) if (other !== g && !other.dead) {
    for (const plot of other.meadows || []) if (meadowLand(S, other, plot.cell)) claimed.add(plot.cell);
  }
  for (let y = Math.max(0, iy - 9); y <= Math.min(N - 1, iy + 9); y++) {
    for (let x = Math.max(0, ix - 9); x <= Math.min(N - 1, ix + 9); x++) {
      const cell = y * N + x;
      if (!rangeLand(S, g, cell) || claimed.has(cell)) continue;
      const p = cellCenter(cell), d = dist(p, home), river = riverDist(S, p.x, p.y);
      if (d < 36 || d > 184 || river < 25) continue;
      const tile = S.ter[cell], low = 1 - S.relief[cell] / 1000, wet = river < 110 ? 1 : 0;
      if (wantsHay && d <= 138 && meadowLand(S, g, cell)) {
        meadows.push({ cell, ...p, score: low * 55 + wet * 22 - d * 0.28, yield: 8 + low * 7 + wet * 3 });
      }
      const near = [cell - N, cell - 1, cell + 1, cell + N].filter(c => Math.abs(c % N - x) <= 1 && rangeLand(S, g, c));
      const grass = near.filter(c => 'gr'.includes(S.ter[c])).length + Number('gr'.includes(tile));
      const mast = near.filter(c => S.forest[c] === FOREST.mature).length + Number(S.forest[cell] === FOREST.mature);
      pastures.push({ cell, ...p, grass, mast, d });
    }
  }
  const wanted = Math.min(7, Math.max(1, Math.ceil(grazingNeed(g) * (feedDays(S) / 30) / 8)));
  meadows.sort((a, b) => b.score - a.score || a.cell - b.cell);
  g.meadows = [];
  for (const plot of meadows) {
    if (g.meadows.length >= wanted) break;
    if (!reach(S, home.x, home.y, plot.x, plot.y)) continue;
    const { cell, x, y, yield: crop } = plot;
    g.meadows.push({ cell, x, y, crop, grass: crop, swath: 0, dryAt: null });
    claimed.add(cell);
  }
  const wantsFar = grazingNeed(g) >= 3.5, pigs = animalCount(g, 'pig');
  const score = p => 24 * p.grass + (pigs ? 9 : 2) * p.mast - p.d * 0.28;
  pastures.sort((a, b) => score(b) - score(a) || a.cell - b.cell);
  const accessible = p => !claimed.has(p.cell) && reach(S, home.x, home.y, p.x, p.y);
  g.nearPasture = pastures.find(p => p.d < 98 && accessible(p)) || pastures.find(accessible) || null;
  const hut = herdBuilding(g, 'shepherdHut');
  g.summerRange = wantsFar ? pastures.find(p => p.d >= 98 && p.grass >= 2 && (!hut || dist(hut, p) <= 24) && accessible(p)) || null : null;
  g.pigRange = pigs ? pastures.find(p => p.mast >= 2 && accessible(p)) || null : null;
}
function openHayPlot(S, g, plot) {
  return plot && (plot.grass > 0 || plot.swath > 0) && meadowLand(S, g, plot.cell);
}
function hayTarget(S, g, worker) {
  const plots = g.meadows;
  if (!plots?.length || seasonOf(S.tick, S.climate) !== 2) return null;
  let waiting = null;
  for (let i = 0; i < plots.length; i++) {
    const plot = plots[((worker.haySlot || 0) + i) % plots.length];
    if (!openHayPlot(S, g, plot)) continue;
    if (plot.grass > 0 || S.weather.hayDry >= plot.dryAt) return plot;
    waiting ||= plot;
  }
  return waiting;
}
function hayWork(S, g, worker, effort) {
  if (worker.load && worker.lk !== 'hay') return false;
  const plot = hayTarget(S, g, worker);
  if (!plot || !within(worker.x - plot.x, worker.y - plot.y, 13)) return false;
  if (S.weather.kind === 'rain' || S.weather.kind === 'storm') return false;
  if (plot.grass > 0) {
    const cut = Math.min(plot.grass, effort * 1.45);
    if (cut <= 0) return false;
    plot.grass -= cut;
    plot.swath += cut * (S.weather.kind === 'drought' ? 0.53 : 0.82);
    if (!plot.grass) plot.dryAt = S.weather.hayDry + 3;
    countLivestock(S, 'mown', cut);
    const events = g.hayEvents ||= {};
    if (!events.mow) {
      const ev = note(S, 'herd', `В «${g.name}» выходят косить луг`, plot.x, plot.y, g.hue,
        { why: 'Траву сушат на солнце, чтобы скоту было чем кормиться зимой.', who: [worker.id], gs: [g.id] });
      events.mow = cite(S, ev.id);
    }
    return true;
  }
  if (S.weather.hayDry < plot.dryAt) return false;
  const amount = Math.min(plot.swath, effort * 1.9, CAP.hay - (worker.load || 0));
  if (amount <= 0) return false;
  plot.swath -= amount;
  load(worker, 'hay', amount);
  if (!plot.swath) worker.haul = true;
  return true;
}
function hayDelivered(S, g, carrier, amount) {
  countLivestock(S, 'hay', amount);
  const events = g.hayEvents ||= {};
  if (events.hay) return;
  const at = hayStore(g);
  const ev = note(S, 'herd', `В «${g.name}» свозят сено на зиму`, at.x, at.y, g.hue,
    { why: hayBarn(g) ? 'Сухое сено складывают под крышей.' : 'Сухое сено складывают в стог у деревни.',
      causes: events.mow ? [events.mow] : undefined, who: [carrier.id], gs: [g.id] });
  events.hay = cite(S, ev.id);
}

const coldShelter = (S, g) => housedHerd(g) * (S.climate === 'north' ? 0.16 : 0.12);
const coldBrowse = g => g.nearPasture ? 0.45 + g.nearPasture.grass * 0.25 : 0.3;
const pigGrain = (g, n) => Math.max(0, Math.min((g.grain || 0) * 0.16, g.treasury - n * 3));
function ruinHay(S, g, season) {
  if (!g.hay) return;
  const wet = S.weather.kind === 'rain' || S.weather.kind === 'storm';
  const covered = Math.min(g.hay, hayBarn(g) ? 38 : 0);
  const spoiled = covered * 0.016 + (g.hay - covered) * (season === 3 ? wet ? 0.19 : 0.09 : 0.035);
  g.hay -= spoiled;
  countLivestock(S, 'spoiled', spoiled);
  const events = g.hayEvents ||= {};
  if (spoiled < 2.5 || !wet || season !== 3 || events.spoil) return;
  const p = hayStore(g);
  const ev = note(S, 'herd', `В «${g.name}» отсырело сено`, p.x, p.y, g.hue,
    { why: 'Осенние дожди промочили стог под открытым небом.', causes: events.hay ? [events.hay] : undefined, gs: [g.id] });
  events.spoil = cite(S, ev.id);
}
function livestockLoss(S, g, mem, losses, kind) {
  const changes = Object.entries(losses).filter(([, amount]) => amount > 0.05);
  if (!changes.length) return;
  let meat = 0;
  for (const [animal, amount] of changes) {
    changeAnimals(S, g, animal, Math.max(0, animalCount(g, animal) - amount));
    if (kind !== 'winter') meat += amount * LIVESTOCK[animal].meat;
    countLivestock(S, `${kind}_${animal}`, amount);
  }
  if (meat) { animalFoodIn(g, meat); countLivestock(S, 'meat', meat); }
  const sum = changes.reduce((n, [, v]) => n + v, 0);
  if (kind === 'hunger') return;
  countLivestock(S, kind, sum);
  if (sum < 0.8) return;
  const info = g.hayEvents ||= {};
  if (kind === 'winter' && info.winter) return;
  countLivestock(S, `${kind}Events`);
  const reasons = [info.cull, info.spoil, info.hay || info.mow].filter(Boolean);
  const affected = changes.map(([animal, n]) => `${LIVESTOCK[animal].word} — ${Math.max(1, Math.round(n))}`).join(', ');
  const winter = kind === 'winter';
  const ev = log(S, 'herd', winter ? `В «${g.name}» зимой пал скот` : `В «${g.name}» перед зимой режут часть стада`, g.home.x, g.home.y, g.hue,
    { why: `${winter ? 'Не хватило корма в стойлах.' : 'Столько скота не прокормить до весны. Мясо оставили на зиму.'} Убыль стада: ${affected}.`,
      causes: reasons.length ? reasons : undefined, gs: [g.id] });
  info[kind] = cite(S, ev.id);
}
function planWinterFeed(S, g, mem) {
  let months = 0;
  for (let t = S.tick + 30; seasonOf(t, S.climate) === 0; t += 30) months++;
  if (!months) return;
  const need = grazingNeed(g), browse = coldBrowse(g), shelter = coldShelter(S, g);
  const available = (g.hay || 0) + Math.min((g.straw || 0) * 0.6, need * 0.22) + (browse + shelter) * months;
  const lack = Math.max(0, 1 - available / Math.max(0.01, need * months));
  const losses = {};
  for (const kind of GRAZERS) {
    const n = animalCount(g, kind), keep = kind === 'cow' ? 2 : 3;
    const allowed = kind !== 'goat' || g.cult?.taboo !== 'goat';
    if (allowed && n > keep && lack >= 0.10) losses[kind] = Math.min(n - keep, Math.floor(n * lack + 0.4));
  }
  const pigs = animalCount(g, 'pig'), pigKeep = Math.max(2, Math.floor(pigGrain(g, mem.length) / (months * LIVESTOCK.pig.feed)));
  if (pigs > pigKeep) losses.pig = Math.floor(pigs - pigKeep);
  livestockLoss(S, g, mem, losses, 'cull');
}
function winterLivestock(S, g, mem) {
  const need = Math.max(0, grazingNeed(g) - coldShelter(S, g) - coldBrowse(g));
  const hay = Math.min(need, g.hay || 0);
  if (hay) { g.hay -= hay; countLivestock(S, 'fed', hay); }
  const straw = Math.min((g.straw || 0) * 0.6, (need - hay) * 0.52);
  if (straw) g.straw -= straw / 0.6;
  const hunger = need ? clamp((need - hay - straw) / need, 0, 1) : 0, losses = {};
  for (const kind of GRAZERS) {
    const n = animalCount(g, kind);
    if (n) losses[kind] = n * hunger * (kind === 'cow' ? 0.20 : kind === 'sheep' ? 0.16 : 0.12);
  }
  const pigs = animalCount(g, 'pig');
  if (pigs) {
    const pigNeed = pigs * LIVESTOCK.pig.feed, feed = Math.min(pigNeed, pigGrain(g, mem.length));
    if (feed) { g.treasury -= feed; g.grain -= feed; }
    losses.pig = pigs * (1 - feed / pigNeed) * 0.18;
  }
  livestockLoss(S, g, mem, losses, 'winter');
}
function warmLivestock(S, g, mem, season) {
  const range = g.pasture, dry = S.weather.kind === 'drought';
  const forage = (range ? 2 + range.grass * 1.85 : 2) * (dry ? 0.53 : 1);
  const grazing = Math.min(1, forage / Math.max(0.01, grazingNeed(g)));
  const pigs = animalCount(g, 'pig'), mast = g.pigRange && S.forest[g.pigRange.cell] >= FOREST.young ? g.pigRange.mast : 0;
  const pigFeed = Math.max(0, pigs * 0.43 - (season === 3 ? mast * 0.95 : 0));
  const grain = Math.min(pigFeed, pigGrain(g, mem.length));
  if (grain) { g.treasury -= grain; g.grain -= grain; }
  const pigCondition = pigFeed ? (grain / pigFeed + 0.5) / 1.5 : 1;
  if (g.breedingYear !== Math.floor(S.tick / 360) && season === 1) {
    g.breedingYear = Math.floor(S.tick / 360);
    for (const kind of ['goat', ...STOCK_KINDS]) {
      const n = animalCount(g, kind), condition = kind === 'pig' ? pigCondition : grazing;
      const young = n > 0.7 ? n * LIVESTOCK[kind].young * condition : 0;
      if (young) { changeAnimals(S, g, kind, n + young); countLivestock(S, `young_${kind}`, young); }
    }
  }
  const milk = (animalCount(g, 'goat') * LIVESTOCK.goat.milk + animalCount(g, 'sheep') * LIVESTOCK.sheep.milk + animalCount(g, 'cow') * LIVESTOCK.cow.milk) * grazing;
  g.treasury += milk;
  if (milk) countLivestock(S, 'milk', milk);
  if (season === 2 && g.shearYear !== Math.floor(S.tick / 360)) {
    g.shearYear = Math.floor(S.tick / 360);
    const wool = animalCount(g, 'sheep') * grazing * 0.75;
    if (wool > 0) { g.wool = (g.wool || 0) + wool; countLivestock(S, 'wool', wool); }
  }
  if (grazing < 0.55) for (const kind of GRAZERS) {
    const n = animalCount(g, kind);
    if (n) changeAnimals(S, g, kind, n * (0.94 + grazing * 0.08));
  }
}
function livestockMonth(S, g, mem, season) {
  ruinHay(S, g, season);
  if (!livestockHeads(g)) { g.pasture = null; return; }
  const year = Math.floor(S.tick / 360);
  if (season !== 0 && g.meadowYear !== year) {
    g.meadowYear = year;
    g.hayEvents = {};
    livestockLand(S, g);
    if (g.meadows.length && !g.hayStack) {
      const stack = placeBy(S, g, 'haybarn');
      if (stack) g.hayStack = { x: stack.x, y: stack.y, angle: stack.angle };
    }
  }
  if (season === 2 && S.weather.kind === 'drought') for (const plot of g.meadows || []) {
    if (plot.dryAt === null) plot.grass = Math.min(plot.grass, plot.crop * 0.65);
  }
  const far = g.summerRange && rangeLand(S, g, g.summerRange.cell) ? g.summerRange : null;
  const near = g.nearPasture && rangeLand(S, g, g.nearPasture.cell) ? g.nearPasture : null;
  g.pasture = season === 0 ? null : season === 2 ? far || near : near || g.pigRange;
  if (season === 0) winterLivestock(S, g, mem);
  else {
    warmLivestock(S, g, mem, season);
    if (season === 3 && seasonOf(S.tick + 30, S.climate) === 0) planWinterFeed(S, g, mem);
  }
  if (g.treasury >= mem.length * 1.2) return;
  const goats = animalCount(g, 'goat'), taboo = g.cult?.taboo === 'goat';
  if (goats > 3 && (!taboo || g.treasury < mem.length * 0.5)) {
    if (taboo && (!g.tabooBroke || S.tick - g.tabooBroke > 360 * 5)) {
      g.tabooBroke = S.tick;
      S.stats.tabooBroken = (S.stats.tabooBroken || 0) + 1;
      note(S, 'culture', `В «${g.name}» от голода режут коз, хотя козлятину здесь не едят`, g.home.x, g.home.y, g.hue,
        { gs: [g.id], why: 'запрет держится, пока есть что есть' });
    }
    livestockLoss(S, g, mem, { goat: Math.min(goats - 3, Math.ceil(mem.length / 5)) }, 'hunger');
  } else {
    const kind = STOCK_KINDS.find(k => animalCount(g, k) >= 3);
    if (kind) livestockLoss(S, g, mem, { [kind]: 1 }, 'hunger');
  }
}
function herdSite(S, g, season) {
  if (!livestockHeads(g) || season === 0 || g.houses.length < 2) return null;
  if (!hayBarn(g) && g.hayStack && g.wood >= BUILD_KINDS.haybarn.wood && (g.hay || 0) >= 7 && grazingNeed(g) >= 1.8) {
    return placeBy(S, g, 'haybarn', g.hayStack);
  }
  const pasture = g.summerRange;
  if (pasture && !herdBuilding(g, 'shepherdHut') && g.wood >= BUILD_KINDS.shepherdHut.wood) {
    for (const [dx, dy] of [[0, 0], [10, 0], [0, 10], [-10, 0], [0, -10]]) {
      const p = { x: pasture.x + dx, y: pasture.y + dy };
      if (plotOk(S, g, p, 4) && !g.meadows.some(m => m.cell === cellAt(p.x, p.y))) {
        return { ...p, kind: 'shepherdHut', angle: Math.atan2(p.y - g.home.y, p.x - g.home.x), prog: 0, need: BUILD_KINDS.shepherdHut.need };
      }
    }
  }
  return null;
}
function finishHerdSite(S, g, site) {
  const b = addBuilding(S, g, site);
  countLivestock(S, b.kind);
  const why = b.kind === 'haybarn' ? 'Сено под крышей меньше отсыревает.' : 'Летом пастухи ночуют у стада, когда выпас далеко от деревни.';
  note(S, 'herd', `В «${g.name}» строят ${b.kind === 'haybarn' ? 'сенник' : 'пастушью заимку'}`, b.x, b.y, g.hue,
    { gs: [g.id], why, causes: b.kind === 'haybarn' && g.hayEvents?.hay ? [g.hayEvents.hay] : undefined });
}
function herdTarget(S, g, worker) {
  const pigs = g.pigRange && rangeLand(S, g, g.pigRange.cell) && animalCount(g, 'pig') > 0 && seasonOf(S.tick, S.climate) === 3;
  if (pigs && (!grazingNeed(g) || worker.herdSlot === 1)) return g.pigRange;
  return g.pasture;
}
function shepherdCamp(S, g) {
  return g.summerRange && g.pasture?.cell === g.summerRange.cell && seasonOf(S.tick, S.climate) === 2 ? herdBuilding(g, 'shepherdHut') : null;
}
function livestockView(S, g) {
  if (!g) return null;
  return {
    animals: Object.fromEntries(['goat', ...STOCK_KINDS].map(kind => [kind, animalCount(g, kind)])),
    hay: g.hay || 0, winterHay: Math.max(0, grazingNeed(g) - coldBrowse(g) - coldShelter(S, g)) * feedDays(S) / 30,
    wool: g.wool || 0, pasture: g.pasture ? { ...g.pasture } : null, pigRange: g.pigRange ? { ...g.pigRange } : null,
    meadows: (g.meadows || []).filter(p => meadowLand(S, g, p.cell)).map(p => ({ ...p, dry: p.dryAt !== null && (S.weather?.hayDry || 0) >= p.dryAt })),
    stack: g.hayStack && g.hay ? { ...g.hayStack, amount: Math.max(0, g.hay - (hayBarn(g) ? 38 : 0)) } : null,
    buildings: g.builds.filter(b => HERD_WORKS.has(b.kind)).map(b => ({ ...b })),
    site: g.site && HERD_WORKS.has(g.site.kind) ? { ...g.site } : null,
    owners: g.members.map(id => S._a.get(id)).filter(a => a?.livestock).map(a => ({ id: a.id, name: a.name, animals: { ...a.livestock } })),
    events: { ...g.hayEvents }
  };
}
const TITLE = { hay: 'сенокосец', farm: 'мастер-земледелец', wood: 'мастер-лесоруб', build: 'мастер-строитель', stone: 'каменотёс', craft: 'мастер-ремесленник', gather: 'опытный охотник',
  digClay: 'знаток глины', digOre: 'рудокоп', firePots: 'гончар', burnCharcoal: 'углежог',
  smeltIron: 'плавильщик', forgeIron: 'мастер ковки', boilSalt: 'солевар' };
const JOBX = ['farm', 'wood', 'build', 'stone', 'craft', 'gather'];
const jobSkill = (m, j) => m.skill * (1 + 0.6 * Math.min(1, (m.xp && m.xp[j]) || 0));
function jobs(S, g, chooseSite = true) {
  const mem = g.members.map(id => S._a.get(id)), n = mem.length, season = seasonOf(S.tick, S.climate);
  const houseCount = livingHouses(g).length, cap = houseCount * 4;
  // a roof is one's own house or a place in a kinsman's (see households); before the first month, the old rule
  if (g.home && g.wantH !== undefined) for (const m of mem) m.shel = !!m.house;
  else mem.slice().sort((a, b) => (b.role === 'leader') - (a.role === 'leader') || b.status - a.status).forEach((m, i) => { m.shel = i < cap; });
  if (!g.home) { for (const m of mem) m.job = 'gather'; return; }
  const wantH = g.wantH !== undefined ? Math.max(1, g.wantH) : Math.ceil(n / 4), wantF = Math.max(1, Math.ceil(n / 2.2));
  if ((S.tick - monthDay(g)) % 90 === 0 || g.woodCell == null || S.wood[g.woodCell] <= 0.25) g.woodCell = nearestForest(S, g.home, g);
  g.wattleNeed = houseCount < wantH && g.wood < 1 && g.woodCell == null;
  if (g.hearths || g.wattleNeed || n >= 6) g.fuelCell = nearestForest(S, g.home, g, true);
  if ((S.tick - monthDay(g)) % 360 === 0 || g.stoneDist === undefined) { const h = nearestHill(S, g.home, g); g.stoneCell = h.c; g.stoneDist = h.d; }
  const needWS = !g.workshop && g.stoneCell !== null && n >= 5 && g.houses.length >= 2;
  const needGR = !g.granary && g.treasury > n * 5 && n >= 4;
  const industry = n >= 6 ? craftPlan(S, g) : null;
  const threat = threatOf(S, g); let site = null;
  const buildingSeason = constructionSeason(S, g, season), open = buildingSeason === 'open', window = open ? buildWindow(S, g) : 0;
  const { bridge, palisade, shrine, house, fboat, granary, workshop } = BUILD_KINDS;
  g.threat = threat;
  // in a lean season the first thing to build is another field, not a house
  const lean0 = ((n <= 6 && g.treasury < n * 3) || g.treasury < n * 1.2) && season !== 0;
  if (chooseSite && !g.site && lean0 && g.fields.length < wantF) g.site = fieldSpot(S, g) || (season !== 0 ? clearSpot(S, g) : null); // Л2: no open land, clear the forest
  if (chooseSite && !g.site) {
    if (threat > 0.6 && g.houses.length >= 3 && buildingSeason !== 'frozen' && g.wood >= palisade.wood && (site = placeBy(S, g, 'palisade')) && beginSite(S, g, site)) {}
    else if (open && !g.shrine && n >= 7 && g.trauma > 0 && g.houses.length >= 2 && g.wood >= shrine.wood && (site = placeBy(S, g, 'shrine'))) beginSite(S, g, site);
    else if (window >= bridge.window && g.bridgeAt == null && n >= 8 && houseCount >= 3 &&
        g.wood >= bridge.wood + bridge.spanWood && (Math.max(g.cross || 0, g.cross12 || 0) >= 10 || g.drowned) &&
        (site = placeBy(S, g, 'bridge')) && beginSite(S, g, site)) g.bridgeAt = -1;
    // КМ1.6: a mill promised by a deal comes before boats and piers once every family has a roof
    else if (g.millDeal && !lean0 && buildingSeason !== 'frozen' && g.houses.length >= wantH && g.wood >= BUILD_KINDS.mill.wood && (g.stone || 0) >= BUILD_KINDS.mill.stone && (site = pledgedMillSite(S, g)) && beginSite(S, g, site)) {}
    else if (open && g.landing && (g.fboats || 0) < Math.ceil(n / 8) && g.houses.length >= 2 && g.wood >= fboat.wood && n >= 4) {
      beginSite(S, g, placeBy(S, g, 'fboat'));
    } else if (open && (g.fboats || 0) >= 2 && n >= 9 && g.wood >= BUILD_KINDS.pier.wood + 4 &&
        (site = fishingPierSite(S, g)) && beginSite(S, g, site)) {}
    else if ((open || S.tick - g.burnedAt < 360) && g.houses.some(h => h.ruined) && livingHouses(g).length < wantH && g.wood >= 2 && (site = ruinSite(S, g))) {
      beginSite(S, g, site, 2);
    } else if (buildingSeason !== 'frozen' && g.houses.length < wantH && (site = newHouseSite(S, g)) && beginSite(S, g, site)) {}
    else if (buildingSeason !== 'frozen' && houseCount < wantH && g.wood < house.wood
      && (g.woodCell == null || houseCount <= wantH - 2) && beginEarthHouse(S, g)) {}
    // КМ1.1: a village that took a contribution to its mill puts it up once the timber and stone are there
    else if (g.millDeal && !lean0 && buildingSeason !== 'frozen' && g.wood >= BUILD_KINDS.mill.wood && (g.stone || 0) >= BUILD_KINDS.mill.stone && (site = pledgedMillSite(S, g)) && beginSite(S, g, site)) {}
    else if ((site = yardSite(S, g, true, buildingSeason)) && beginSite(S, g, site)) {}
    else if (g.fields.length < wantF && season !== 0 && (site = fieldSpot(S, g) || clearSpot(S, g))) g.site = site; // Л2: no open land, clear the forest
    else if (!lean0 && open && (site = herdSite(S, g, season)) && beginSite(S, g, site)) {}
    else if (!lean0 && (site = craftSite(S, g, industry, n, window)) && beginSite(S, g, site)) {}
    else if (window >= granary.window && needGR && g.wood >= granary.wood && (site = placeBy(S, g, 'granary'))) beginSite(S, g, site);
    else if (!lean0 && window >= workshop.window && needWS && g.wood >= workshop.wood && g.stone >= workshop.stone && (site = placeBy(S, g, 'workshop'))) beginSite(S, g, site);
    // Б3б: a water mill where the grain is plenty, a tavern where roads meet
    // Б6: a watchtower, a rampart, a hillfort, a lord's castle
    else if (buildingSeason !== 'frozen' && (site = fortSite(S, g, threat)) && beginSite(S, g, site)) {}
    // Б5: a bathhouse, an assembly ground
    else if (buildingSeason !== 'frozen' && (site = meetSite(S, g)) && beginSite(S, g, site)) {}
    // Б7: a temple, the priest's house, a hostel for pilgrims, a monastery's cloister
    else if (buildingSeason !== 'frozen' && (site = holySite(S, g)) && beginSite(S, g, site)) {}
    else if (!lean0 && buildingSeason !== 'frozen' && g.wood >= BUILD_KINDS.mill.wood + 12 && (g.stone || 0) >= BUILD_KINDS.mill.stone && (site = millSite(S, g)) && beginSite(S, g, site)) {}
    else if (!lean0 && buildingSeason !== 'frozen' && g.wood >= BUILD_KINDS.tavern.wood + 12 && (site = tavernSite(S, g)) && beginSite(S, g, site)) {}
    else if (!lean0 && (site = yardSite(S, g, false, buildingSeason)) && beginSite(S, g, site)) {}
    else if (!lean0 && open) beginSite(S, g, upkeepSite(g));
  }
  const L = S._a.get(g.leader);
  const pool = mem.filter(m => !(m === L && n > 4) && !m.car && !m.war);
  if (L && n > 4) L.job = 'lead';
  const woodNeed = houseCount < wantH || yardWood(g) > g.wood || (threat > 0.6 && g.houses.length >= 3 && !g.walls && g.wood < Math.max(20, g.wallWood || 0)) || (needGR && g.wood < granary.wood) || (needWS && g.wood < workshop.wood) || (g.workshop && g.wood < 6) || !!(g.millDeal && g.wood < BUILD_KINDS.mill.wood + 2);
  const stoneNeed = g.stoneCell !== null && ((needWS && g.stone < workshop.stone) || (g.workshop && g.stone < 6) || !!(g.millDeal && (g.stone || 0) < BUILD_KINDS.mill.stone));
  const lean = lean0, wellCrew = g.site?.kind === 'well';
  g.craftOrders = craftOrders(S, g, industry, lean);
  const craftFuel = (g.craftOrders.boilSalt ? 3 : 0) + (g.craftOrders.firePots ? 2 : 0);
  const demand = hearthDemand(S, g, season === 0 || S.tick % 360 > 315);
  const stock = (g.fuel || 0) + 0.6 * (g.dung || 0) + 0.55 * (g.straw || 0);
  const needWattles = g.wattleNeed && (g.fuel || 0) < 1;
  const fuelCrew = g.fuelCell != null && (stock < demand * 33 || needWattles || (g.fuel || 0) < craftFuel + demand * 3) && (!lean || season === 0 || needWattles)
    ? Math.min(Math.max(1, Math.round(n * 0.14)), Math.max(1, Math.ceil(demand / 0.85) + (craftFuel ? 1 : 0))) : 0;
  const timberCrew = g.woodCell != null && woodNeed && !lean ? Math.max(1, Math.round(n * 0.18)) : 0;
  timberShortage(S, g, woodNeed);
  const herdSize = livestockHeads(g);
  const pigWatch = season === 3 && g.pigRange && n >= 9 && grazingNeed(g) > 0 ? 2 : 1;
  const harvesting = g.fields.length && inHarvest(S.tick);
  const siteKind = g.site?.kind;
  const canBuild = g.site && buildAllowed(S, g, g.site, buildingSeason) &&
    (!harvesting || urgentBuild(S, g, g.site)) &&
    (!lean || wellCrew || siteKind === 'field' || siteKind === 'clear' || (siteKind === 'house' && houseCount < wantH * 0.67));
  const workshopCrew = siteKind === 'workshop';
  const crew = workshopCrew ? (n >= 8 ? 3 : 2) : siteKind === 'palisade' ? 2 : 1;
  const quota = {
    // Ф7: a stockade is raised by the whole village turning out, not by a couple of builders
    build: canBuild ? Math.max(crew, Math.round(n * (siteKind === 'palisade' ? 0.45 : 0.2))) : 0,
    wood: fuelCrew + timberCrew,
    stone: stoneNeed ? Math.max(1, Math.round(n * 0.12)) : 0,
    craft: lean ? 0 : (g.workshop && g.wood >= 1 && g.stone >= 1 && g.tools < n * 1.2) || (n >= 5 && ((g.wool >= 1 || (g.goats || 0) >= 4) && (g.cloth || 0) < n * 0.6)) ? Math.max(1, Math.round(n * 0.1)) : 0,
    farm: farmQuota(season, g.fields.length, pool.length),
    pray: g.shrine ? 1 : 0,
    water: g.wNeed || 0,
    fish: g.fboats && g.landing ? Math.min(g.fboats * 2, Math.ceil(n * 0.3)) : 0,
    herd: herdSize > 0 && season !== 0 ? Math.max(pigWatch, Math.round(herdSize / 15)) : 0,
    hay: season === 2 && g.meadows?.some(p => openHayPlot(S, g, p)) ? Math.min(g.meadows.length + 1, Math.max(1, Math.round(n * (lean ? 0.09 : 0.23)))) : 0,
    guard: threat > 0.5 || S.tick - g.raided < 720 || g.lord ? Math.max(1, Math.round(n * (0.08 + 0.18 * Math.min(1.5, threat)))) : 0
  };
  const free = new Set(pool);
  // A well can repay its crew by freeing water carriers. Keep its crew on the job in a lean village.
  const priorities = harvesting ? ['water', 'guard', 'build', 'herd', 'farm', 'fish', 'pray', 'craft', 'stone', 'wood']
    : wellCrew ? ['water', 'guard', 'build', 'pray', 'herd', 'fish', 'craft', 'stone', 'farm', 'wood']
    : workshopCrew ? ['water', 'guard', 'herd', 'build', 'pray', 'fish', 'farm', 'craft', 'stone', 'wood']
    : season === 3 ? ['water', 'pray', 'guard', 'herd', 'fish', 'build', 'farm', 'craft', 'stone', 'wood']
    : ['water', 'pray', 'guard', 'herd', 'fish', 'hay', 'craft', 'build', 'stone', 'farm', 'wood'];
  if (wellCrew && quota.hay) priorities.splice(priorities.indexOf('farm'), 0, 'hay');
  for (const job of CRAFT_JOBS) {
    if (g.craftOrders[job]) { quota[job] = 1; priorities.push(job); }
  }
  for (const job of priorities) {
    const q = Math.min(quota[job], free.size);
    if (!q) continue;
    const ranked = [...free].sort((a, b) => job === 'pray' ? (((b.xp.pray || 0) - (a.xp.pray || 0)) || (b.coop * (1 + b.status / 10) - a.coop * (1 + a.status / 10))) : (((b.xp[job] || 0) - (a.xp[job] || 0)) || a.id - b.id));
    let fi = 0;
    for (const m of ranked.slice(0, q)) {
      m.job = job; free.delete(m);
      if (job === 'farm') m.slot = fi++;
      if (job === 'wood') m.firewood = fi++ < fuelCrew;
      if (job === 'hay') m.haySlot = fi++;
      if (job === 'herd') m.herdSlot = fi++;
    }
    if (job === 'water') g.wGot = q;
  }
  if (!quota.water) g.wGot = 0;
  assignFields(S, g, mem);
  // the old who are not needed elsewhere sit by the house, mind the children and the garden
  for (const m of free) m.job = m.age > 62 && m.house ? 'home' : 'gather';
  if (S.deals) dealJobs(S, g, mem, buildingSeason, harvesting); // КМ1.1: a contributor works for the mill
}


// who works which field: on private land an owner takes his own field first, then a field of his household; the rest go to
// the common fields and then to the others' (as hired hands). On common land the order is as it was.
function assignFields(S, g, mem) {
  // Л2: on common land only the cleared fields (assarts) have owners, and their clearers work them first
  const own = f => g.land === 'private' || f.assart ? f.owner : null;
  if (!g.fields.length || (g.land !== 'private' && !g.fields.some(f => f.assart && f.owner))) return;
  const farmers = mem.filter(m => m && m.job === 'farm'); if (!farmers.length) return;
  const taken = new Set(), slot = new Map(), houseOf = id => { const o = S._a.get(id); return o && o.house; };
  const take = (m, test) => { const i = g.fields.findIndex((f, k) => !taken.has(k) && test(f)); if (i >= 0) { taken.add(i); slot.set(m, i); } };
  for (const m of farmers) take(m, f => own(f) === m.id);
  for (const m of farmers) if (!slot.has(m) && m.house) take(m, f => own(f) && houseOf(own(f)) === m.house);
  const rest = g.fields.map((f, k) => k).filter(k => !taken.has(k)).sort((a, b) => (own(g.fields[a]) ? 1 : 0) - (own(g.fields[b]) ? 1 : 0) || a - b);
  let r = 0;
  for (const m of farmers) if (!slot.has(m)) slot.set(m, rest.length ? rest[r++ % rest.length] : r++ % g.fields.length);
  for (const [m, i] of slot) m.slot = i;
}
// Б4б: iron (blooms for a smith), iron tools, salt and pots are goods too
const GOODS = ['food', 'wood', 'stone', 'tools', 'iron', 'ironTools', 'salt', 'pots'];
const BASE = { food: 1, wood: 1.5, stone: 2.5, tools: 6, iron: 8, ironTools: 10, salt: 3, pots: 1.5 };
const GNAME = { food: 'еды', wood: 'брёвен', stone: 'камня', tools: 'орудий', iron: 'железа', ironTools: 'железных орудий', salt: 'соли', pots: 'горшков' };
const GNOM = { food: 'еда', wood: 'брёвна', stone: 'камень', tools: 'орудия', iron: 'железо', ironTools: 'железные орудия', salt: 'соль', pots: 'горшки' }, GACC = { food: 'еду', wood: 'брёвна', stone: 'камень', tools: 'орудия', iron: 'железо', ironTools: 'железные орудия', salt: 'соль', pots: 'горшки' };
const GPRO = { food: 'её', wood: 'их', stone: 'его', tools: 'их', iron: 'его', ironTools: 'их', salt: 'её', pots: 'их' }, GNEED = { food: 'нужна', wood: 'нужны', stone: 'нужен', tools: 'нужны', iron: 'нужно', ironTools: 'нужны', salt: 'нужна', pots: 'нужны' };
const QF = { food: ['меру еды', 'меры еды', 'мер еды'], wood: ['бревно', 'бревна', 'брёвен'], stone: ['глыбу камня', 'глыбы камня', 'глыб камня'], tools: ['орудие', 'орудия', 'орудий'], iron: ['крицу железа', 'крицы железа', 'криц железа'], ironTools: ['железное орудие', 'железных орудия', 'железных орудий'], salt: ['меру соли', 'меры соли', 'мер соли'], pots: ['горшок', 'горшка', 'горшков'] };
const ONE = { food: 'мера еды', wood: 'бревно', stone: 'камень', tools: 'орудие', iron: 'крица железа', ironTools: 'железное орудие', salt: 'мера соли', pots: 'горшок' };
const PER = { food: 'еды', wood: 'бревна', stone: 'камня', tools: 'орудия', iron: 'крицы', ironTools: 'железного орудия', salt: 'соли', pots: 'горшка' };
const qty = (q, k) => { const n = Math.max(1, Math.round(q)); return `${n} ${pl(n, ...QF[k])}`; };
const stockOf = (g, k) => k === 'food' ? g.treasury : k === 'tools' ? stoneToolsOf(g) : k === 'ironTools' ? ironToolsOf(g) : (g[k] || 0);
const addStock = (g, k, q) => { if (k === 'food') g.treasury += q; else if (k === 'ironTools') { g.ironTools = ironToolsOf(g) + q; g.tools = (g.tools || 0) + q; } else g[k] = (g[k] || 0) + q; };
function needOf(g, k) {
  const n = g.members.length;
  if (k === 'food') return n * 6;
  if (k === 'wood') return 8 + Math.max(0, Math.ceil(n / 4) - g.houses.length) * 6 + (g.granary ? 0 : 8) + (g.workshop ? 6 : 0) + (g.millDeal ? BUILD_KINDS.mill.wood + 2 : 0); // КМ1.6: the timber promised to the mill is not sold
  if (k === 'stone') return g.workshop ? 8 : n >= 5 ? 6 : 0;
  if (k === 'iron') return craftBuilding(g, 'smithy') ? Math.max(2, n * 0.3) : 0;
  if (k === 'ironTools') return n * 0.65;
  if (k === 'salt') return n * ((g.freshFood || 0) > 0 || g.landing || (g.goats || 0) > n / 4 ? 0.5 : 0.2);
  if (k === 'pots') return n * 0.65;
  return n * 0.6;
}
const valueOf = (g, k) => BASE[k] * clamp((needOf(g, k) + 1) / (stockOf(g, k) + 1), 0.25, 4);
const surplus = (g, k) => Math.max(0, stockOf(g, k) - needOf(g, k) * 1.2 - 1);
function segDist(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l, 0, 1); return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y); }
function carTarget(S, a) {
  const c = a.car, dest = S._g.get(c.phase === 'go' ? c.to : c.from);
  if (!dest || !dest.home) { a.car = null; return null; }
  return dest.home;
}
function tradeMonth(S) {
  const G = S.groups.filter(g => g.home && g.members.length >= 4);
  for (const A of G) {
    if (A.dead) continue;
    const busy = A.members.filter(id => { const m = S._a.get(id); return m && m.car; }).length;
    if (busy >= (A.members.length >= 14 ? 2 : 1)) continue;
    let best = null, bs = 0;
    for (const B of G) {
      if (B === A || B.dead) continue;
      const d = Math.hypot(A.home.x - B.home.x, A.home.y - B.home.y);
      if (d > 460 || (S.hostility[key(A.id, B.id)] || 0) > 0.5 || !reach(S, A.home.x, A.home.y, B.home.x, B.home.y)) continue;
      if (S.groups.some(H => H !== A && H !== B && H.home && (S.hostility[key(H.id, A.id)] || 0) > 0.6 && segDist(H.home, A.home, B.home) < 130)) continue;
      for (const X of GOODS) {
        const sx = surplus(A, X); if (sx < 1) continue;
        for (const Y of GOODS) {
          if (Y === X) continue;
          const sy = surplus(B, Y); if (sy < 0.5) continue;
          const gain = (valueOf(B, X) / valueOf(A, X)) * (valueOf(A, Y) / valueOf(B, Y));
          const sc = gain - d / 450 + (S.routes[key(A.id, B.id)] ? 0.3 : 0) + innPull(B); // Б5: an inn draws merchants
          if (sc > Math.max(bs, A.coin && B.coin ? 1.15 : 1.5)) { bs = sc; best = { B, X, Y, sx, sy, d, gain }; }
        }
      }
    }
    if (!best) continue;
    const { B, X, Y } = best;
    const px = Math.sqrt(valueOf(A, X) * valueOf(B, X)), py = Math.sqrt(valueOf(A, Y) * valueOf(B, Y));
    let qx = Math.min(best.sx, (A.coin && B.coin ? 45 : 30) / BASE[X]), V = qx * px, qy = V / py;
    if (qy > best.sy) { qy = best.sy; V = qy * py; qx = V / px; }
    if (qx < 0.5 || qy < 0.3) continue;
    const L = S._a.get(A.leader);
    const cands = A.members.map(id => S._a.get(id)).filter(m => m && !m.car && !unfree(m) && m !== L && m.age >= 18);
    if (!cands.length) continue;
    cands.sort((a, b) => ((b.xp.trade || 0) - (a.xp.trade || 0)) || (b.coop + b.ambition - a.coop - a.ambition));
    const m = cands[0];
    addStock(A, X, -qx);
    m.job = 'trade';
    m.car = { from: A.id, to: B.id, x: X, qx, y: Y, qy, px, py, phase: 'go', t: S.tick, why: `Обмен выгоден обоим. «${A.name}» отдаёт лишнее (${GACC[X]}) и получает ${GACC[Y]}: дома ${GPRO[Y]} не хватает. Для «${B.name}» наоборот: ${GNOM[Y]} у неё в избытке, а ${GNOM[X]} ${GNEED[X]}. Чем сильнее расходятся нужды, тем выгоднее сделка.` };
  }
}
function caravans(S, traders) {
  // Movement gathered these in population order. Recheck membership and
  // the assigned caravan after meetings and deaths along the way.
  for (const a of traders) {
    const c = a.car; if (!c || !S._a.has(a.id)) continue;
    const A = S._g.get(c.from), B = S._g.get(c.to);
    if (!A || a.group !== c.from) { a.car = null; continue; }
    if (a._travel?.arrived || (S.tick + a.id) % 6 === 0) {
      innStop(S, a, c, A); // Б5: a night at an inn on the way
      for (const H of S.groups) {
        if (!H.home || H === A || H.id === c.to || (S.hostility[key(H.id, A.id)] || 0) < 0.6) continue;
        if (!walkedNear(a, H.home, 120) || H.members.length < 4 || rnd(S) > 0.25 || (S.raidCool || {})[key(H.id, A.id)] > S.tick) continue;
        S.raidCool = S.raidCool || {}; S.raidCool[key(H.id, A.id)] = S.tick + 360;
        const good = c.phase === 'go' ? c.x : c.y, q = c.phase === 'go' ? c.qx : c.qy;
        addStock(H, good, q); S.stats.raids++; A.raided = S.tick;
        S.hostility[key(H.id, A.id)] = Math.min(2, (S.hostility[key(H.id, A.id)] || 0) + 0.4);
        const killed = rnd(S) < 0.3, LH = S._a.get(H.leader);
        log(S, 'raid', `Люди «${H.name}» грабят караван «${A.name}»${killed ? `, купец ${a.name} убит` : ''}`, a.x, a.y, H.hue, { why: sent([`караван шёл в ${cells(Math.hypot(a.x - H.home.x, a.y - H.home.y))} от «${H.name}»`, `между деревнями ${hostWord(S.hostility[key(H.id, A.id)] || 0)}`, `добыча: ${qty(q, good)}`, 'теперь «' + A.name + '» выставит стражу']), who: [a.id, LH && LH.id].filter(Boolean), gs: [H.id, A.id] });
        a.car = null;
        if (killed) removeAgent(S, a, 'war'); else a.energy = Math.max(0.05, a.energy - 0.3);
        break;
      }
      if (!a.car) continue;
    }
    if (c.phase === 'go') {
      if (!B || !B.home) { addStock(A, c.x, c.qx * 0.5); a.car = null; continue; }
      if (!a._travel?.arrived) continue;
      const pyNow = Math.sqrt(valueOf(A, c.y) * valueOf(B, c.y));
      let qy = Math.min(c.qx * c.px / pyNow, Math.max(0, stockOf(B, c.y) - needOf(B, c.y) * 0.8));
      if (qy < 0.2) { c.phase = 'back'; c.y = c.x; c.qy = c.qx * 0.7; c.failed = true; continue; }
      addStock(B, c.x, c.qx); addStock(B, c.y, -qy);
      c.qy = qy; c.py = pyNow; c.phase = 'back';
      const V = c.qx * c.px;
      a.wealth += V * (A.coin ? 0.1 : 0.08); a.status += V * 0.03; a.trades = (a.trades || 0) + 1;
      a.xp.trade = (a.xp.trade || 0) + 0.25;
      if (a.xp.trade >= 1 && !a.master) a.master = 'trade';
      const LA = S._a.get(A.leader), LB = S._a.get(B.leader);
      if (LA && LB) { bump(LA, LB, 0.06); bump(LB, LA, 0.06); bump(a, LB, 0.05); bump(LB, a, 0.04); }
      const k = key(A.id, B.id);
      if (S.hostility[k]) S.hostility[k] = Math.max(0, S.hostility[k] - 0.05); // balance 2026-12-03: was 0.12, trade between partners all but ruled war out
      S.stats.trades++; A.trades = (A.trades || 0) + 1; B.trades = (B.trades || 0) + 1;
      for (const [F, T] of [[A, B], [B, A]]) if (F.coin && !T.coin && S.params.coin >= 0.5 && rnd(S) < 0.2) {
        T.coin = true; S.stats.coinGroups = (S.stats.coinGroups || 0) + 1;
        log(S, 'money', `«${T.name}» переходит на монету «${F.name}»`, T.home.x, T.home.y, T.hue, { why: 'Торговать с партнёром за монету проще, чем искать, кому нужен именно твой товар. Монета не гниёт, поэтому богатство теперь можно копить.', gs: [T.id, F.id] });
        break;
      }
      for (const [F, T] of [[A, B], [B, A]]) {
        if (F.faith && T.faith !== F.faith && rnd(S) < (T.faith ? 0.04 : 0.15)) {
          const old = T.faith, fn = S.faiths[F.faith];
          villageConvert(S, T, F.faith);
          if (fn) log(S, 'faith', `«${T.name}» ${old ? 'меняет веру и принимает' : 'принимает'} ${faithCase(fn, 'acc')} от торговых партнёров из «${F.name}»`, T.home.x, T.home.y, fn.hue, { why: sent([`купцы годами ходят между деревнями`, old ? `прежняя вера «${T.name}» слабее: соседи и партнёры молятся иначе` : 'своей веры у деревни не было', 'общая вера растит доверие и гасит вражду между единоверцами']), gs: [T.id, F.id] });
          break;
        }
      }
      const P = S.price; P[c.x] = (P[c.x] ?? BASE[c.x]) * 0.85 + c.px * 0.15; P[c.y] = (P[c.y] ?? BASE[c.y]) * 0.85 + pyNow * 0.15;
      ironTrade(S, A, B, c, a); // Б4б: who earns from iron, salt and pots; who comes to depend on whom
      const r = S.routes[k];
      const ratio = `1 ${ONE[c.y]} = ${(pyNow / c.px).toFixed(1)} ${PER[c.x]}`;
      if (!r) {
        S.routes[k] = { a: A.id, b: B.id, n: 1, t: S.tick, x1: A.home.x, y1: A.home.y, x2: B.home.x, y2: B.home.y };
        const first = !S.firstTrade; S.firstTrade = true;
        log(S, first ? 'trade' : 'route', first ? `Первая сделка в мире: «${A.name}» меняет ${qty(c.qx, c.x)} на ${qty(qy, c.y)} у «${B.name}»` : `«${A.name}» и «${B.name}» открывают торговый путь`, B.home.x, B.home.y, A.hue, { first, why: `${c.why} Цена сложилась сама, из того, насколько каждой стороне нужен товар: ${ratio}. Купец ${a.name} берёт себе восьмую часть сделки.`, who: [a.id, LA && LA.id, LB && LB.id].filter(Boolean), gs: [A.id, B.id] });
      } else { r.n++; r.t = S.tick; r.x1 = A.home.x; r.y1 = A.home.y; r.x2 = B.home.x; r.y2 = B.home.y; }
      if (LA && a.trades >= 3 && a.wealth > LA.wealth && !a.richer) {
        a.richer = true;
        log(S, 'trade', `Купец ${a.name} становится богаче своего вождя ${nameCase(LA, 'genitive')}`, a.x, a.y, A.hue, { why: `После ${a.trades} ${pl(a.trades, 'каравана', 'караванов', 'караванов')} у него ${a.wealth.toFixed(0)}, а у вождя ${LA.wealth.toFixed(0)}. Восьмая часть каждой сделки оседает у купца. Богатство даёт вес и сторонников: рядом с вождём появляется вторая сила.`, who: [a.id, LA.id], gs: [A.id] });
      }
    } else if (a._travel?.arrived) {
      addStock(A, c.y, c.qy); a.car = null;
    }
  }
  for (const k in S.routes) { const r = S.routes[k], dead = !S._g.has(r.a) || !S._g.has(r.b); if (S.tick - r.t > 360 * (dead ? 5 : 10)) delete S.routes[k]; }
}
function marketWatch(S) {
  const h = S.hist; if (!h.pf || h.pf.length < 25 || !S.firstTrade) return;
  const now = h.pf[h.pf.length - 1], then = h.pf[h.pf.length - 25];
  if (now > then * 1.7 && S.tick - (S.foodSpike || -1e9) > 360 * 4) {
    S.foodSpike = S.tick;
    const fam = S.events.filter(e => e.type === 'famine' && S.tick - e.t < 720).length;
    log(S, 'market', `Еда подорожала в ${(now / then).toFixed(1)} раза за два года`, undefined, undefined, 0, { why: sent([fam ? `${fam} голодных зим за два года` : '', S.tick < S.drought + 360 ? 'засуха срезала урожай' : '', `население ${S.agents.length}`, 'у кого полный амбар, тот теперь богатеет на обмене']) });
  }
}

function threatOf(S, g) {
  let t = 0;
  for (const o of S.groups) {
    if (o === g || !o.home || allied(S, g.id, o.id)) continue;
    if (Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) > 460) continue;
    t = Math.max(t, S.hostility[key(g.id, o.id)] || 0);
  }
  for (const w of S.wars) if (w.def === g.id) t = Math.max(t, 1.5);
  return t;
}
function toolCov(g) { return Math.min(1, (g.tools || 0) / Math.max(1, g.members.length * 0.6)); }
function fightPow(m, g) { return m.skill * (0.3 + m.energy) * (1 + 0.5 * toolCov(g)) * (1 + 0.25 * ironCov(g)) * (1 + 0.4 * Math.min(1, (m.xp && m.xp.guard) || 0)); }
function defence(S, g, approach) {
  let p = 0;
  for (const id of g.members) { const m = S._a.get(id); if (!m || m.car || m.war) continue; if (Math.hypot(m.x - g.home.x, m.y - g.home.y) > 160) continue; p += fightPow(m, g) * (m.job === 'guard' ? 1 : 0.45); }
  const cov = wallCover(g, approach);
  return p * (cov ? 1.35 : 1) * fortDefence(S, g, cov); // Б6: tower, rampart, castle
}
function warTarget(S, a) {
  const w = S.wars.find(x => x.id === a.war);
  if (!w) { a.war = null; return null; }
  const T = S._g.get(w.phase === 'march' ? w.def : w.att);
  if (!T || !T.home) { a.war = null; return null; }
  return T.home;
}
function warMonth(S) {
  for (const A of S.groups) {
    if (!A.home || A.dead || A.monastery || A.members.length < 5 || S.wars.some(w => w.att === A.id || w.def === A.id)) continue;
    const LA = S._a.get(A.leader); if (!LA) continue;
    let best = null, bv = 0;
    for (const B of S.groups) {
      if (B === A || !B.home || B.dead || allied(S, A.id, B.id) || B.lord === A.id || (A.state && A.state === B.state && B.lord !== null && A.lord !== B.id)) continue;
      const k = key(A.id, B.id), h = S.hostility[k] || 0;
      const av = A.members.reduce((q, id) => { const m = S._a.get(id); return q + (m && m.feud && !m.feud.done && m.feud.g === B.id ? (m.id === A.leader ? 3 : 1) : 0); }, 0);
      if (h < (av >= 2 ? 0.65 : 0.8) || (S.truce[k] || 0) > S.tick) continue;
      const d = Math.hypot(A.home.x - B.home.x, A.home.y - B.home.y); if (d > 460 || !reach(S, A.home.x, A.home.y, B.home.x, B.home.y)) continue;
      const fighters = warband(S, A);
      let pa = 0; for (const m of fighters) pa += fightPow(m, A);
      const pdR = defence(S, B, A.home), pd = pdR * Math.exp(gauss(S) * 0.35) * (1 - 0.25 * LA.ambition) * (1 + 0.2 * ((S._a.get(B.leader) || {}).rep || 0)), odds = pa * pa / (pa * pa + pd * pd + 1e-6), oddsR = pa * pa / (pa * pa + pdR * pdR + 1e-6);
      const prize = B.treasury + (B.tools || 0) * 4 + (A.lord === B.id ? 40 : 0);
      const hw = holyWar(S, A, B); // В3: a hostile faith finds war on unbelievers worth more, an open one less
      const v = hw.k * (A.people && B.people && A.people !== B.people ? 1.15 : 1) * odds * (prize + 10) * h / (1 + d / 300) * (1 + av * 0.3);
      if (odds > 0.42 && v > bv) { bv = v; best = { B, fighters, pa, pd: pdR, odds, oddsR, h, d, av, hw }; }
    }
    if (!best) continue;
    const hungry = A.famY === Math.floor(S.tick / 360);
    const young = A.members.filter(id => { const m = S._a.get(id); return m && m.age < 28; }).length / A.members.length, elders = A.members.filter(id => { const m = S._a.get(id); return m && m.age > 55; }).length / A.members.length;
    if (rnd(S) > (0.12 + 0.35 * LA.ambition + (hungry ? 0.2 : 0) + 0.4 * Math.max(0, young - 0.35) - 0.3 * elders) * (A.gov === 'assembly' && !hungry ? 0.45 : 1)) continue;
    const { B, fighters } = best;
    if (fighters.length < 3) continue;
    if (parley(S, A, B, LA, best, best.av)) continue;
    const w = { id: S.warId++, att: A.id, def: B.id, phase: 'march', t: S.tick, fighters: fighters.map(m => m.id), pa: best.pa, pd: best.pd, oddsE: best.odds, oddsR: best.oddsR };
    for (const m of fighters) { m.war = w.id; m.job = 'war'; }
    S.wars.push(w); S.stats.wars++;
    const pa0 = A.treasury / A.members.length, pb0 = B.treasury / Math.max(1, B.members.length);
    const blen = (S.borders || {})[key(A.id, B.id)] || 0;
    const reasons = [blen > 6 ? `спор за межу: общая граница ${blen} ${pl(blen, 'клетка', 'клетки', 'клеток')}` : '', hungry ? `в «${A.name}» голодная зима, а у «${B.name}» ${Math.round(B.treasury)} еды` : pb0 > pa0 * 2 ? `«${B.name}» вдвое богаче на человека` : '', S.arch[A.id] && S.arch[A.id].parent === B.id ? `«${A.name}» когда-то откололась от «${B.name}»` : S.arch[B.id] && S.arch[B.id].parent === A.id ? `«${B.name}» когда-то откололась от «${A.name}»` : '', A.lord === B.id ? `«${A.name}» платит «${B.name}» дань и хочет свободы` : '', `между деревнями ${hostWord(best.h)}`, `${LA.name} ${word('ambition', LA.ambition, LA)}`, `вожди считают, что победят ${best.odds > 0.75 ? 'наверняка' : best.odds > 0.55 ? 'скорее всего' : 'если повезёт'}`];
    // К1: an old battle the village still remembers is named among the reasons, and the war points to it
    const gm = (A.mem || []).filter(m => m.kind === 'blood' && m.other === B.id).sort((p, q) => q.w - p.w)[0];
    if (gm) reasons.push(`в «${A.name}» помнят ${gm.what}${gm.tone === 'loss' ? ' и своё поражение' : ''}${gm.unburied ? ', когда павших оставили без погребения' : ''}`);
    if (best.hw && best.hw.why) { reasons.push(best.hw.why); }
    if (best.hw && best.hw.holy) { const fz = (faithOf(S, A.faith) || {}).stance || 'none'; S.stats['holyWar_' + fz] = (S.stats['holyWar_' + fz] || 0) + 1; }
    { const fz = (faithOf(S, A.faith) || {}).stance || 'none'; S.stats['warBy_' + fz] = (S.stats['warBy_' + fz] || 0) + 1; }
    w.why = sent(reasons);
    log(S, 'war', `«${A.name}» идёт войной на «${B.name}»: ${fighters.length} ${pl(fighters.length, 'воин', 'воина', 'воинов')}`, A.home.x, A.home.y, A.hue, { why: w.why, who: [LA.id, ...w.fighters], gs: [A.id, B.id], causes: [gm && gm.ev, best.hw && best.hw.ev].filter(Boolean) });
  }
  for (const w of S.wars.slice()) if (S.tick - w.t > 420) endWar(S, w);
}
// talks before a war: the weaker side usually buys peace with a ransom instead of fighting
function parley(S, A, B, LA, best, av) {
  const LB = S._a.get(B.leader);
  if (!LB || (B.treasury < B.members.length * 3 && (B.goats || 0) < 6 && (B.tools || 0) < 4)) return false;
  const p = (0.5 + 0.3 * LB.coop + 0.4 * Math.max(0, best.oddsR - 0.45) + (A.lord === B.id ? -0.25 : 0) + (B.gov === 'assembly' ? 0.1 : 0)) * (av >= 2 ? 0.35 : 1) * (1 - 0.35 * LA.ambition);
  if (rnd(S) > p) return false;
  const rate = clamp(0.15 + 0.25 * best.oddsR, 0.15, 0.4), food = Math.max(0, B.treasury - B.members.length * 1.5) * rate * 1.5, tools = (B.tools || 0) * rate * 0.5, goats = B.goats > 4 ? Math.floor(B.goats * rate * 0.8) : 0;
  const paid = [food >= 1 ? qty(food, 'food') : '', tools >= 1 ? qty(tools, 'tools') : '', goats ? `${goats} ${pl(goats, 'коза', 'козы', 'коз')}` : ''].filter(Boolean);
  if (!paid.length) return false;
  B.treasury -= food; A.treasury += food; transferTools(B, A, tools);
  if (goats) { B.goats -= goats; A.goats = (A.goats || 0) + goats; }
  const k = key(A.id, B.id);
  S.truce[k] = S.tick + 360 * 3; S.hostility[k] = (S.hostility[k] || 0) * 0.55;
  S.stats.ransoms = (S.stats.ransoms || 0) + 1;
  LA.status += 1; LA.rep = clamp((LA.rep || 0) + 0.04, -1, 1); LB.rep = clamp((LB.rep || 0) - 0.03, -1, 1);
  for (const id of B.members) { const m = S._a.get(id); if (m && m.id !== B.leader) m.res = clamp(m.res + 0.05, 0, 1); }
  log(S, 'ransom', `«${B.name}» откупается от войны с «${A.name}»: ${paid.join(', ')}`, B.home.x, B.home.y, A.hue, { why: sent([`${LA.name} собирает ${best.fighters.length} ${pl(best.fighters.length, 'воина', 'воинов', 'воинов')}, но сначала шлёт к «${B.name}» гонцов`, `${LB.name} видит, что ${best.oddsR > 0.7 ? 'отбиться почти невозможно' : 'отбиться вряд ли удастся'}, и предпочитает заплатить, а не хоронить своих`, LB.coop > 0.6 ? `${LB.name} миролюбив${LB.sex === 'f' ? 'а' : ''}` : '', 'на три года между деревнями мир, но в «' + B.name + '» многие недовольны откупом']), who: [LA.id, LB.id], gs: [A.id, B.id] });
  return true;
}
function warband(S, A) {
  const L = S._a.get(A.leader), n = A.members.length;
  const able = A.members.map(id => S._a.get(id)).filter(m => m && !m.car && !unfree(m) && m.age >= 17 && m.energy > 0.3);
  able.sort((a, b) => (b.job === 'guard') - (a.job === 'guard') || fightPow(b, A) - fightPow(a, A));
  return able.filter(m => m !== L || n < 8).slice(0, Math.max(3, Math.min(Math.round(n * 0.45), 4 + Math.round(n * 0.25))));
}
function endWar(S, w) {
  durNote(S, 'campaign', S.tick - w.t);
  for (const id of w.fighters) { const m = S._a.get(id); if (m && m.war === w.id) m.war = null; }
  S.wars = S.wars.filter(x => x !== w);
}
function wars(S) {
  for (const w of S.wars.slice()) {
    const A = S._g.get(w.att), B = S._g.get(w.def);
    if (!A || !B || !B.home || !A.home) { endWar(S, w); continue; }
    const band = w.fighters.map(id => S._a.get(id)).filter(m => m && m.war === w.id);
    if (!band.length) { endWar(S, w); continue; }
    if (w.phase === 'march') {
      const near = band.filter(m => m._travel?.arrived).length;
      if (near >= Math.ceil(band.length * 0.6)) battle(S, w, A, B, band);
    } else if (band.every(m => m._travel?.arrived)) endWar(S, w);
  }
}
function battle(S, w, A, B, band) {
  let pa = 0; for (const m of band) pa += fightPow(m, A);
  let pd = defence(S, B, A.home);
  const st = B.state && (S.states || []).find(x => x.id === B.state);
  if (st && st.type === 'Конфедерация') for (const id of st.members) { const o = S._g.get(id); if (o && o !== B && o !== A && o.home && Math.hypot(o.home.x - B.home.x, o.home.y - B.home.y) < 420) pd += defence(S, o) * 0.35; }
  const win = rnd(S) < pa * pa / (pa * pa + pd * pd + 1e-6);
  const LA = S._a.get(A.leader), LB = S._a.get(B.leader);
  // in the fight: the guard and those closest to the gate; the rest hide or run to the fields
  const near = B.members.map(id => S._a.get(id)).filter(m => m && !m.car && !m.war && Math.hypot(m.x - B.home.x, m.y - B.home.y) < 160);
  const defenders = near.filter(m => m.job === 'guard').concat(near.filter(m => m.job !== 'guard').sort((p, q) => Math.hypot(p.x - B.home.x, p.y - B.home.y) - Math.hypot(q.x - B.home.x, q.y - B.home.y)).slice(0, 8));
  // most clashes are skirmishes: a few wounded, 0-2 dead; a rout with heavy losses is rare and needs a clear edge
  const edge = win ? pa / Math.max(0.1, pd) : pd / Math.max(0.1, pa), rout = rnd(S) < clamp((edge - 1.2) * 0.12, 0, 0.3);
  // Б6: where a hillfort shelters the village, its people and stores go up there: fewer dead, less loot
  const refuge = win ? refugeFor(S, B) : null; if (refuge) fortStats(S).refuge++;
  // balance 2026-12-03: battles kill 1.4 times as often as before (war deaths were half the corridor)
  const WL = 1.4, lossA = WL * (win ? (rout ? 0.06 : 0.045) : (rout ? 0.28 : 0.16)), lossB = WL * (win ? (rout ? 0.26 : 0.14) : (rout ? 0.06 : 0.045)) * (refuge ? 0.5 : 1);
  const deadA = band.filter(() => rnd(S) < lossA), deadB = defenders.filter(m => m.role !== 'leader' || rnd(S) < 0.5).filter(() => rnd(S) < lossB);
  const hurt = band.concat(defenders).filter(m => !deadA.includes(m) && !deadB.includes(m) && rnd(S) < (rout ? 0.15 : 0.08));
  for (const m of hurt) { m.energy = Math.max(0.1, m.energy - 0.25); if (rnd(S) < 0.5) bio(S, m, 'wounded', `${m.sex === 'f' ? 'Ранена' : 'Ранен'} в битве у «${B.name}»`); }
  S.stats.battles++;
  const k = key(A.id, B.id);
  S.truce[k] = S.tick + 360 * 3; S.hostility[k] = win ? 0.8 : 1.1;
  let text, why, conquer = false;
  const ratio = pa / Math.max(0.1, pd);
  if (win) {
    const food = B.treasury * (rout ? 0.5 : 0.35) * (refuge ? 0.5 : 1), tools = (B.tools || 0) * (rout ? 0.45 : 0.3) * (refuge ? 0.5 : 1), wood = (B.wood || 0) * 0.3;
    B.treasury -= food; B.wood -= wood; A.treasury += food; A.wood += wood; transferTools(B, A, tools);
    let burnt = 0;
    if (B.houses.length > 1 && rnd(S) < (rout ? 0.7 : 0.3)) { const hh = B.houses.pop(); burnt = 1; B.burnedAt = S.tick; S.ruins.push({ name: B.name, t: S.tick, x: hh.x, y: hh.y, houses: [{ ...hh, ruined: true, rotted: false, ruinT: S.tick, ruin: 'burnt' }], fields: [], cause: 'burnt' }); }
    B.raided = S.tick; if (LB) B.legit = Math.max(0.2, B.legit - 0.2);
    orchardsCut(S, A, B); // Л4: the winners may cut an orchard down
    hoardLoot(S, A, B); // Б6: the beaten lord's treasure
    let annexed = 0;
    if (S.own) { const bc = []; for (let c = 0; c < S.own.length; c++) if (S.own[c] === B.id) bc.push(c); bc.sort((p, q) => Math.hypot((p % N) * CS - A.home.x, Math.floor(p / N) * CS - A.home.y) - Math.hypot((q % N) * CS - A.home.x, Math.floor(q / N) * CS - A.home.y)); const nn = Math.min(10, Math.floor(bc.length / 4)); for (let i = 0; i < nn; i++) { if (S.occ[bc[i]]) continue; S.own[bc[i]] = A.id; annexed++; } }
    A.warsWon++; B.warsLost++; B.trauma++;
    if (B.goats > 2) { const k = Math.floor(B.goats / 2); B.goats -= k; A.goats = (A.goats || 0) + k; }
    if (LA) { LA.status += 3; LA.rep = clamp((LA.rep || 0) + 0.12, -1, 1); }
    if (LB) LB.rep = clamp((LB.rep || 0) - 0.08, -1, 1);
    for (const m of band) { m.status += 0.6; m.xp.guard = (m.xp.guard || 0) + 0.35; if (m.xp.guard >= 1 && !m.master) m.master = 'guard'; }
    for (const m of B.members.map(id => S._a.get(id))) if (m && m.id !== B.leader) { m.res = clamp(m.res + 0.12, 0, 1); if (LB) bump(m, LB, -0.1); }
    // Carneiro 1970: where the beaten have nowhere to go, defeat means submission rather than flight
    const room = B.room === undefined ? 1 : B.room;
    conquer = !B.lord && B.members.length < A.members.length && ratio > 1.2 && LA && rnd(S) < (0.25 + 0.6 * (1 - room)) * (0.6 + 0.6 * LA.ambition);
    B.lostT = S.tick;
    text = `Битва у «${B.name}»: войско «${A.name}» ${rout ? 'наголову разбивает защитников' : 'берёт верх'}, уносит ${qty(food, 'food')}${tools >= 1 ? ` и ${qty(tools, 'tools')}` : ''}${burnt ? ', один дом сожжён' : ''}${annexed ? `, отрезает ${annexed} ${pl(annexed, 'клетку', 'клетки', 'клеток')} земли` : ''}`;
    why = sent([`силы ${pa.toFixed(1)} против ${pd.toFixed(1)}`, wallCover(B, A.home) ? 'частокол прикрывал этот подход' : '', toolCov(A) > toolCov(B) + 0.3 ? 'у нападавших больше орудий' : '', `погибли: у нападавших ${deadA.length}, у защитников ${deadB.length}${hurt.length ? `, ранены ${hurt.length}` : ''}`, rout ? 'перевес был таким, что защитники побежали' : 'дрались недолго: одна сторона дрогнула, и всё кончилось', w.why ? `повод: ${w.why.toLowerCase().replace(/\.$/, '')}` : '']);
  } else {
    if (LA) { LA.status = Math.max(0, LA.status - 2); A.legit = Math.max(0.2, A.legit - 0.25); LA.rep = clamp((LA.rep || 0) - 0.12, -1, 1); }
    A.lostT = S.tick; A.warsLost++; B.warsWon++; A.trauma++;
    for (const m of A.members.map(id => S._a.get(id))) if (m && m.id !== A.leader) { m.res = clamp(m.res + 0.15, 0, 1); if (LA) bump(m, LA, -0.12); }
    for (const m of defenders) { m.status += 0.4; m.xp.guard = (m.xp.guard || 0) + 0.25; }
    text = `Битва у «${B.name}»: защитники ${rout ? 'обращают в бегство' : 'отбивают'} войско «${A.name}»`;
    why = sent([`силы ${pa.toFixed(1)} против ${pd.toFixed(1)}`, wallCover(B, A.home) ? 'частокол прикрывал этот подход' : '', B.members.filter(id => { const m = S._a.get(id); return m && m.job === 'guard'; }).length ? 'у защитников была стража' : '', `погибли: у нападавших ${deadA.length}, у защитников ${deadB.length}`, `проигранная война бьёт по авторитету ${LA ? LA.name : 'вождя'}: в «${A.name}» растёт обида`]);
  }
  if (!win && w.oddsE > 0.55 && w.oddsR < 0.47) why = (why ? why + ' ' : '') + `Вожди «${A.name}» просчитались: по слухам и из гордости ждали лёгкой победы, а силы были ${w.oddsR < 0.35 ? 'далеко не равны' : 'почти равны'}.`;
  const bev = log(S, 'battle', text, B.home.x, B.home.y, A.hue, { why, who: band.map(m => m.id).concat(LB ? [LB.id] : []), gs: [A.id, B.id] });
  (win ? B : A).lostEv = cite(S, bev.id);
  memBattle(S, A, B, win, deadA, deadB, bev);
  for (const m of band) { if (deadA.includes(m)) continue; bio(S, m, win ? 'battleW' : 'battleL', `Ходит в поход на «${B.name}»: ${win ? 'победа' : 'поражение'}`); if (m.exiledFrom === B.id && !m.returned) { m.returned = S.tick; bio(S, m, 'returned', `Возвращается к «${B.name}», откуда ${m.sex === 'f' ? 'её' : 'его'} изгнали, — с чужим войском`); } if (win && m.feud && !m.feud.done && m.feud.g === B.id) revengeDone(S, m, `Ходит в поход на «${B.name}» и побеждает`); }
  for (const m of defenders) { if (deadB.includes(m)) continue; bio(S, m, win ? 'battleL' : 'battleW', `Защищает «${B.name}» от войска «${A.name}»: ${win ? 'поражение' : 'победа'}`); if (!win && m.feud && !m.feud.done && m.feud.g === A.id) revengeDone(S, m, `Отбивает войско «${A.name}» у стен родной деревни`); }
  // a death in battle has a face: the kin will remember who struck the blow
  const aliveA = band.filter(m => !deadA.includes(m)), aliveB = defenders.filter(m => !deadB.includes(m));
  for (const m of deadA) feudFor(S, m, B, `В походе на «${B.name}»`, aliveB.length ? aliveB[Math.floor(rnd(S) * aliveB.length)] : null, bev.id);
  for (const m of deadB) feudFor(S, m, A, `При набеге «${A.name}»`, aliveA.length ? aliveA[Math.floor(rnd(S) * aliveA.length)] : null, bev.id);
  swornAfterBattle(S, win ? aliveA : aliveB, B.name, bev.id);
  const killedL = deadB.find(m => m.id === B.leader) || deadA.find(m => m.id === A.leader);
  if (killedL) for (const o of S.agents) if (o.feud && !o.feud.done && o.feud.L === killedL.id && band.concat(defenders).includes(o)) revengeDone(S, o, `В битве гибнет ${killedL.name}, тот, кто вёл врагов`);
  for (const m of deadA.concat(deadB)) removeAgent(S, m, 'war');
  if (win && !A.dead && !B.dead) takeCaptives(S, A, B, rout, bev.id); // Б6: the raiders lead captives away
  if (conquer && !A.dead && !B.dead) {
    B.lord = A.id; B.tribRate = 0.02; S.stats.conquests++; // about a fifth of the store a year, not the store itself
    if (A.faith && B.faith !== A.faith && rnd(S) < 0.4) villageConvert(S, B, A.faith);
    const LA2 = S._a.get(A.leader), LB2 = S._a.get(B.leader);
    const cqe = log(S, 'conquest', `«${B.name}» становится данником «${A.name}»`, B.home.x, B.home.y, A.hue, { why: `Перевес нападавших в ${ratio.toFixed(1)} раза, и ${LA2 ? LA2.name : 'вождь'} решает не грабить, а подчинить. Теперь «${B.name}» каждый месяц отдаёт восьмую часть еды и десятую часть орудий. Держится это на страхе: как только данник окрепнет, он попробует восстать.`, who: [LA2 && LA2.id, LB2 && LB2.id].filter(Boolean), gs: [A.id, B.id] });
    instMark(S, B, cqe.id); instMark(S, A, cqe.id);
    for (const h of lineHeads(S, B)) bio(S, h, 'tribute', `«${B.name}» платит дань «${A.name}»: часть урожая семьи уходит победителям`, cqe.id);
  }
  w.phase = 'return';
}
function tribute(S, g) {
  const lord = S._g.get(g.lord);
  if (!lord || !lord.home) { g.lord = null; return; }
  if (!g.home) return; // a daughter village still on its way pays once it has settled
  // Б6: a castle takes more
  const rate = Math.min(g.tribRate || 0.02, fortOf(lord, 'castle') ? 0.026 : 0.02), f = g.treasury * rate, t = (g.tools || 0) * rate * 0.8;
  g.treasury -= f; lord.treasury += f; transferTools(g, lord, t);
  fortHoard(S, lord, f); // Б6: part of the tribute is kept as the lord's treasure
  tributeGoods(S, g, lord, rate); // Б4б: iron and salt go too
  const LL = S._a.get(lord.leader), LG = S._a.get(g.leader);
  if (LL) LL.status += 0.3;
  for (const id of g.members) { const m = S._a.get(id); if (m && m.id !== g.leader) m.res = clamp(m.res + 0.03, 0, 1); }
  if (LG && LL) bump(LG, LL, -0.04);
  const mine = defence(S, g), theirs = lord.members.length ? defence(S, lord) : 0;
  const busy = S.wars.some(w => w.att === lord.id);
  // the yoke holds while the overlord is strong; a new ruler there, a lost war or a ruler without standing is the moment
  // to throw it off (Gavrilets, Anderson & Turchin 2010: polities fall apart at succession)
  const weak = S.tick - (lord.since || 0) < 360 * 2 ? 'new' : S.tick - (lord.lostT || -1e9) < 360 * 2 ? 'lost' : lord.legit < 0.35 ? 'legit' : null;
  if ((mine > theirs * 1.1 && rnd(S) < 0.1) || (weak && rnd(S) < 0.02) || (busy && rnd(S) < 0.06) || (LG && LG.ambition > 0.7 && rnd(S) < 0.004)) {
    g.lord = null; S.stats.revolts++;
    S.hostility[key(g.id, lord.id)] = 1.2;
    const wc = weak === 'new' && lord.powerEv && eventById(S, lord.powerEv) ? lord.powerEv : weak === 'lost' && lord.lostEv && eventById(S, lord.lostEv) ? lord.lostEv : null;
    const rve = log(S, 'revolt', `«${g.name}» сбрасывает власть «${lord.name}» и перестаёт платить дань`, g.home.x, g.home.y, g.hue, { why: sent([mine > theirs * 1.1 ? `данник окреп: его оборона ${mine.toFixed(1)} против ${theirs.toFixed(1)} у хозяина` : '', weak === 'new' ? `в «${lord.name}» только что сменилась власть` : weak === 'lost' ? `«${lord.name}» недавно проиграл войну` : weak === 'legit' ? `власть в «${lord.name}» шатается` : '', busy ? `«${lord.name}» увяз в другой войне` : '', LG && LG.ambition > 0.7 ? `${LG.name} ${word('ambition', LG.ambition, LG)}` : '', 'годы дани копили обиду']), who: [LG && LG.id, LL && LL.id].filter(Boolean), gs: [g.id, lord.id], causes: wc ? [wc] : undefined });
    fortRevolt(S, g, lord, rve.id); // Б6: those who raised the castle may storm it
    instMark(S, g, rve.id); instMark(S, lord, rve.id);
  }
}

const nb4 = c => { const i = c % N, j = Math.floor(c / N), r = []; if (i > 0) r.push(c - 1); if (i < N - 1) r.push(c + 1); if (j > 0) r.push(c - N); if (j < N - 1) r.push(c + N); return r; };
const cellVal = (S, c) => { const t = S.ter[c]; return t === 'r' ? 3 : t === 'f' ? 2 : t === 'h' ? 2 : t === 'g' ? 1 : 0.4; };
function claim(S, g, target, maxAdd) {
  if (!g.home) return;
  if (!S.own) S.own = new Array(N * N).fill(0);
  const own = S.own, mine = [];
  for (let c = 0; c < own.length; c++) if (own[c] === g.id) mine.push(c);
  if (!mine.length) { const hc = cellAt(g.home.x, g.home.y); if (own[hc]) return; own[hc] = g.id; mine.push(hc); }
  const nodeCells = new Set(S.nodes.map(n => cellAt(n.x, n.y)));
  let added = 0;
  while (mine.length < target && added < maxAdd) {
    let best = -1, bv = -1e9;
    const seen = new Set();
    for (const c of mine) for (const q of nb4(c)) {
      if (own[q] || seen.has(q)) continue; seen.add(q);
      const v = cellVal(S, q) + (nodeCells.has(q) ? 4 : 0) - Math.hypot((q % N) * CS + 10 - g.home.x, Math.floor(q / N) * CS + 10 - g.home.y) / 45;
      if (v > bv) { bv = v; best = q; }
    }
    if (best < 0) break;
    own[best] = g.id; mine.push(best); added++;
  }
  if (mine.length > target * 1.6) {
    mine.sort((p, q) => Math.hypot((q % N) * CS - g.home.x, Math.floor(q / N) * CS - g.home.y) - Math.hypot((p % N) * CS - g.home.x, Math.floor(p / N) * CS - g.home.y));
    for (let i = 0; i < 5 && i < mine.length; i++) if (!S.occ[mine[i]]) own[mine[i]] = 0;
  }
}
function territories(S) {
  if (!S.own) S.own = new Array(N * N).fill(0);
  for (const g of S.groups) if (g.home) claim(S, g, 16 + g.members.length * 3 + (g.walls ? 6 : 0), 8);
  const own = S.own, B = {}, cnt = {}, bc = {};
  for (let c = 0; c < own.length; c++) {
    const o = own[c]; if (!o) continue;
    cnt[o] = (cnt[o] || 0) + 1;
    for (const q of nb4(c)) { const p = own[q]; if (p !== o) { (bc[o] = bc[o] || []).push(c); if (p && q > c) { const k = key(o, p); B[k] = (B[k] || 0) + 1; } break; } }
  }
  S.borders = B;
  for (const g of S.groups) {
    g.terr = cnt[g.id] || 0;
    const cells = bc[g.id] || [];
    const hostile = cells.filter(c => nb4(c).some(q => own[q] && own[q] !== g.id && (S.hostility[key(g.id, own[q])] || 0) > 0.4));
    const hs = new Set(hostile); g.bcells = hostile.slice(0, 30).concat(cells.filter(c => !hs.has(c)).slice(0, 30));
  }
}
function patrol(S) {
  if (!S.own) return;
  S.borderLog = S.borderLog || {};
  for (const a of S.agents.slice()) {
    if (a.war || a.car || !S._a.has(a.id)) continue;
    const o = S.own[cellAt(a.x, a.y)]; if (!o || o === a.group) continue;
    if (a.group && (allied(S, a.group, o) || !['gather', 'wood', 'stone'].includes(a.job))) continue;
    const O = S._g.get(o); if (!O || !O.home) { S.own[cellAt(a.x, a.y)] = 0; continue; }
    const G = a.group && S._g.get(a.group);
    if (G && G.lord === o) continue;
    let guard = null;
    for (const id of O.members) { const m = S._a.get(id); if (m && m.job === 'guard' && Math.hypot(m.x - a.x, m.y - a.y) < 90) { guard = m; break; } }
    if (!guard) continue;
    a.energy = Math.max(0.05, a.energy - 0.06); bump(a, guard, -0.15);
    S.stats.border = (S.stats.border || 0) + 1;
    const k = G ? key(o, G.id) : 'n' + o;
    S.patrolCool = S.patrolCool || {};
    if (G && (S.patrolCool[k] || 0) < S.tick) { S.patrolCool[k] = S.tick + 30; S.hostility[k] = Math.min(2, (S.hostility[k] || 0) + 0.04); }
    if (G) { if (a.job === 'gather') { G.avoid[G.target] = S.tick + 360; pickTarget(S, G); } else if (a.job === 'wood') G.woodCell = null; else if (a.job === 'stone') G.stoneDist = undefined; }
    else { a.tnode = null; a.x += (a.x - O.home.x) * 0.15; a.y += (a.y - O.home.y) * 0.15; }
    const kill = G && (S.hostility[k] || 0) > 1.2 && rnd(S) < 0.05;
    if ((S.borderLog[k] || 0) < S.tick || kill) {
      S.borderLog[k] = S.tick + 360 * 2;
      log(S, 'border', kill ? `Стычка на меже: стража «${O.name}» убивает ${nameCase(a, 'accusative')} из «${G.name}»` : `Стража «${O.name}» гонит ${G ? `людей «${G.name}»` : 'кочевников'} со своей земли`, a.x, a.y, O.hue, { why: sent([`${a.name} ${a.job === 'wood' ? 'рубил лес' : a.job === 'stone' ? 'ломал камень' : 'собирал и охотился'} на земле «${O.name}»`, `стражник ${guard.name} заметил чужака`, G ? `между деревнями ${hostWord(S.hostility[k] || 0)}` : '', G ? `теперь «${G.name}» придётся искать ${a.job === 'gather' ? 'другие угодья' : a.job === 'wood' ? 'другой лес' : 'другие холмы'} или торговать` : '']), who: [a.id, guard.id], gs: [o, G && G.id].filter(Boolean), kill: kill || undefined, pair: G ? k : undefined });
    }
    if (kill) removeAgent(S, a, 'war');
  }
}

function landTop(g) {
  if (g.land !== 'private' || !g.fields.length) return null;
  const cnt = {}; for (const f of g.fields) if (f.owner) cnt[f.owner] = (cnt[f.owner] || 0) + 1;
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
  return top ? { id: +top[0], n: top[1], share: top[1] / g.fields.length, owners: Object.keys(cnt).length } : null;
}
function institutions(S, g, L) {
  const P = S.params, n = g.members.length; let imL, imA;
  if (!L || !g.home) return;
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean);
  // private land
  if (g.land === 'private' && P.landPriv < 0.5) {
    g.land = 'common'; for (const f of g.fields) if (!f.assart) f.owner = null; // Л2: a cleared field stays its clearer's
    log(S, 'land', `В «${g.name}» поля снова становятся общими`, g.home.x, g.home.y, g.hue, { why: 'Частная собственность на землю запрещена вводными.', gs: [g.id] });
  } else if (g.land !== 'private' && P.landPriv >= 0.5 && n >= 9 && g.fields.length >= 4 && (g.norm < 0.55 || g.dynasty) && (imL = imitP(S, g, o => o.land === 'private'), rnd(S) < 0.008 + imL.p)) {
    g.land = 'private'; g.imFrom = imL.p > 0.008 && imL.from && rnd(S) < imL.p / (imL.p + 0.008) ? imL.from.name : null;
    // К1: a line whose dead lie here has the older right to the land (Saxe 1970, Goldstein 1976)
    const owners = mem.slice().sort((a, b) => b.status + 0.5 * linGraves(g, b.lin) - a.status - 0.5 * linGraves(g, a.lin)).slice(0, Math.max(2, Math.ceil(n * 0.4)));
    g.fields.filter(f => !f.assart).forEach((f, i) => { f.owner = owners[i % owners.length].id; });
    const first = !S.firstLand; S.firstLand = true;
    const landless = adultsOf(S, g).filter(m => !owners.includes(m)), heads = lineHeads(S, g);
    const A = owners.includes(L) ? L : owners[0];
    enact(S, g, { type: 'land', kind: 'land', author: A, backers: owners, against: topBy(landless.filter(m => heads.includes(m) || m.norm > 0.6), m => m.status + 5 * m.norm, 3), text: first ? `Впервые в мире: «${g.name}» делит поля в собственность` : `«${g.name}» делит поля в собственность`, extra: { first }, why: [`в деревне ${n} человек и ${g.fields.length} ${pl(g.fields.length, 'поле', 'поля', 'полей')}`, g.dynasty ? `правит династия ${g.dynName}, и знать хочет закрепить землю за собой` : 'урожай и так делят по положению, и влиятельные хотят закрепить поля за собой', `поля получили ${owners.length} самых влиятельных`, 'теперь хозяин поля забирает треть урожая, а остальные работают на чужой земле батраками', 'поля переходят по наследству детям'],
      propose: 'настаивает', authorLine: `Делит поля «${g.name}» в собственность и ${fem(A, 'сам', 'сама')} получает поле`, lostLine: p => `Остаётся без своего поля, когда «${g.name}» делит землю`, grudge: `${fem(A, 'забрал', 'забрала')} общие поля себе и своим` });
    imNote(S, g);
  }
  if (g.land === 'private') {
    const poor = mem.filter(m => m.wealth < 0 && g.fields.some(f => f.owner === m.id));
    const rich = mem.slice().sort((a, b) => b.wealth - a.wealth)[0];
    for (const p of poor) {
      if (!rich || rich === p || rich.wealth < 25 || rnd(S) > 0.3) continue;
      const f = g.fields.find(x => x.owner === p.id); if (!f) continue;
      f.owner = rich.id; rich.wealth -= 15; p.wealth += 15; bump(p, rich, -0.1);
      g.landSales = (g.landSales || 0) + 1;
    }
    const top = landTop(g);
    if (top && top.share >= 0.4 && top.n >= 3 && g.fields.length >= 6 && !g.bigLord) {
      g.bigLord = true; const T = S._a.get(top.id);
      if (T) log(S, 'land', `${T.name} владеет ${top.n} ${pl(top.n, 'полем', 'полями', 'полями')} из ${g.fields.length}: в «${g.name}» появляется крупный землевладелец`, g.home.x, g.home.y, g.hue, { why: sent([g.landSales ? `за голодные годы бедные хозяева продали ${g.landSales} ${pl(g.landSales, 'поле', 'поля', 'полей')} за еду` : '', 'поля наследуются, и у одних семей их становится всё больше', `всего хозяев земли: ${top.owners}, остальные — батраки`, 'так рождается земельная знать']), who: [T.id], gs: [g.id] });
    }
  }
  // assembly
  if (g.gov === 'assembly' && P.assembly >= 0.5 && L.ambition > 0.55 && (g.room !== undefined && g.room < 0.35 || g.warsLost > (g.wl0 || 0)) && mem.filter(m => m.patron === L.id).length >= 2 && rnd(S) < 0.015 * (livesOffOthers(S, g, L) ? 1.5 : 0.7)) {
    g.gov = g.dynasty ? 'monarch' : 'chief'; g.wl0 = g.warsLost;
    const by = g.asmBy && S._a.get(g.asmBy), keep = topBy(lineHeads(S, g).filter(h => h !== L && h.norm > 0.5), h => h.status, 2);
    enact(S, g, { type: 'gov', kind: 'dissolve', author: L, backers: mem.filter(m => m.patron === L.id), against: [by && by.group === g.id ? by : null, ...keep], text: `${L.name} разгоняет вече «${g.name}» и правит один`, why: [`у ${nameCase(L, 'genitive')} своя дружина: ${mem.filter(m => m.patron === L.id).length} ${pl(mem.filter(m => m.patron === L.id).length, 'человек', 'человека', 'человек')} на жалованье`, g.room < 0.35 ? 'вокруг тесно: недовольным некуда уйти' : 'деревня проиграла войну, и люди хотят сильной руки', 'вече не может помешать тому, у кого есть оружие'],
      propose: 'решает', authorLine: `Разгоняет вече «${g.name}» и правит один`, lostLine: p => `Не может отстоять вече «${g.name}»: ${L.name} правит один`, grudge: `${fem(L, 'разогнал', 'разогнала')} вече` });
  }
  if (g.gov === 'assembly' && P.assembly < 0.5) {
    g.gov = 'chief';
    log(S, 'gov', `В «${g.name}» распускают вече`, g.home.x, g.home.y, g.hue, { why: 'Народное собрание запрещено вводными.', gs: [g.id] });
  } else if ((g.gov === 'chief' || g.gov === 'monarch') && P.assembly >= 0.5 && n >= 8 && g.norm > 0.45 && avg(mem, m => m.coop) > 0.42 && (g.trauma > 0 || g.coupCount > 0 || g.warsLost > 0 || g.scarce > S.tick) && (imA = imitP(S, g, o => o.gov === 'assembly'), rnd(S) < (0.003 + imA.p * 0.45) * (0.2 + 0.8 * (g.room === undefined ? 1 : g.room)) * (livesOffOthers(S, g, L) ? 0.5 : 1.3))) {
    // under a hereditary chief the assembly is his council: the office still passes in the line, but war and his share are decided together (Schapera 1956)
    g.gov = 'assembly'; g.imFrom = imA.p > 0.003 && imA.from && rnd(S) < imA.p * 0.45 / (imA.p * 0.45 + 0.003) ? imA.from.name : null;
    const first = !S.firstAssembly; S.firstAssembly = true;
    // the call comes from a coalition: a respected head of another line (Boehm), against the ruler and his men
    const A = (L.norm > 0.6 && L.coop > 0.6 && !g.dynasty) ? L : assemblyAuthor(S, g, L) || L; g.asmBy = A.id;
    const backers = topBy(adultsOf(S, g).filter(m => m !== L && m.patron !== L.id && (m.res > 0.35 || m.norm > 0.6)), m => m.status, 10);
    const against = A === L ? topBy(adultsOf(S, g).filter(m => m !== L && m.norm < 0.45 && m.ambition > 0.5), m => m.status, 2) : [L.ambition > 0.45 || g.dynasty ? L : null, ...topBy(mem.filter(m => m.patron === L.id), m => m.status, 1)];
    enact(S, g, { type: 'gov', kind: 'assembly', author: A, backers, against, extra: { first }, propose: A === L ? 'созывает сам вождь' : 'созвать вече требует',
      text: g.dynasty ? `В «${g.name}» наследный вождь ${L.name} отныне правит с советом` : first ? `Впервые в мире: «${g.name}» собирает вече` : `«${g.name}» собирает вече`, why: [g.coupCount ? `деревня пережила ${g.coupCount} ${pl(g.coupCount, 'переворот', 'переворота', 'переворотов')}` : g.warsLost ? 'деревня проиграла войну по воле одного человека' : 'деревня пережила тяжёлые годы', `здесь привыкли делить ${g.norm > 0.6 ? 'поровну' : 'почти поровну'} и договариваться`, 'теперь о войне, доле вождя и преемнике решает собрание', 'вече реже начинает войны и мягче к недовольным, но решения даются дольше'],
      authorLine: A === L ? `Созывает вече «${g.name}»: отныне о войне и доле решают вместе` : `Добивается вече в «${g.name}»: отныне ${L.name} решает не один`, lostLine: p => p === L ? `Вынужден${fem(p, '', 'а')} делить власть с вече «${g.name}»` : `Против вече в «${g.name}», но вече собирается`, grudge: `${fem(A, 'добился', 'добилась')} вече против вождя` });
    imNote(S, g);
  }
}

function money(S, g, L) {
  if (!L || !g.home || g.dead) return;
  const P = S.params, mem = g.members.map(id => S._a.get(id)).filter(Boolean), n = mem.length;
  if (g.coin && P.coin < 0.5) g.coin = false;
  let imC;
  if (!g.coin && P.coin >= 0.5 && g.workshop && (g.trades || 0) >= 6 && (imC = imitP(S, g, o => o.coin, true), imC.p *= 0.5, rnd(S) < (S.firstCoin ? 0.0002 : 0.00025) * ((g.trades || 0) >= 25 ? 2 : 0.3) + imC.p)) {
    g.coin = true; g.imFrom = S.firstCoin && imC.from && rnd(S) < imC.p / (imC.p + 0.0002) ? imC.from.name : null; S.stats.coinGroups = (S.stats.coinGroups || 0) + 1;
    const first = !S.firstCoin; S.firstCoin = true;
    log(S, 'money', first ? `Первая монета в мире: в «${g.name}» начинают чеканить деньги` : `В «${g.name}» начинают чеканить свою монету`, g.home.x, g.home.y, g.hue, { first, why: sent([`через «${g.name}» прошло ${g.trades} ${pl(g.trades, 'сделка', 'сделки', 'сделок')}`, 'меновая торговля неудобна: каждый раз нужно найти того, кому нужно именно твоё', 'мастерская и камень с холмов дают материал', 'монета не гниёт, поэтому богатство теперь можно копить, а значит, давать в долг']), gs: [g.id] });
    imNote(S, g);
  }
  if (!g.coin) { for (const m of mem) if (m.debt) { m.debt = 0; m.cred = null; m.bond = false; } return; }
  const f = g.faith && S.faiths && S.faiths[g.faith], ban = f && f.usury === 'ban';
  const allowed = P.usury >= 0.5 && !ban;
  const lenders = mem.filter(m => m.wealth > 16 && !m.debt).sort((a, b) => b.wealth - a.wealth);
  const lean = seasonOf(S.tick, S.climate) === 0 || g.treasury < n * 3;
  for (const m of mem) {
    if (m.wealth >= (lean ? 4 : 0) || (m.debt || 0) > 18 || m === L || !lenders.length) continue;
    const ln = lenders.find(x => x !== m && x.wealth > 10 && (!m.cred || m.cred === x.id)); if (!ln) continue;
    ln.wealth -= 6; m.wealth += 6;
    if (!m.debt) { m.cred = ln.id; m.rate = allowed ? 0.15 + 0.35 * ln.ambition * (1 - ln.coop * 0.5) : 0; m.dt = S.tick; }
    m.debt = (m.debt || 0) + 6; ln.loans = (ln.loans || 0) + 1; S.stats.loans = (S.stats.loans || 0) + 1;
    if (allowed && !S.firstLoan) {
      S.firstLoan = true;
      log(S, 'debt', `Первый заём под проценты: ${m.name} берёт в долг у ${nameCase(ln, 'genitive')}`, m.x, m.y, g.hue, { first: true, why: sent([`${m.name} голодает, а у ${nameCase(ln, 'genitive')} скопилось ${Math.round(ln.wealth + 6)} в монете`, `долг растёт на ${P0(m.rate)} в год`, 'если не вернуть, должник попадёт в кабалу и будет отдавать всё, что заработает']), who: [m.id, ln.id], gs: [g.id] });
    }
  }
  for (const m of mem) if (m !== L && rnd(S) < 0.025) m.wealth -= (4 + rnd(S) * 4) * (m.store ? 0.5 : 1); // Б1: a store-room keeps grain from mice and damp
  for (const m of mem) {
    if (!m.debt) continue;
    const cr = S._a.get(m.cred);
    if (!cr || cr.group !== g.id) { m.debt = 0; m.cred = null; m.bond = false; continue; }
    m.debt *= 1 + (m.rate || 0) / 12;
    const keep = m.bond ? 1 : 7;
    if (m.wealth > keep + 1) { const pay = Math.min(m.wealth - keep, m.debt); m.wealth -= pay; cr.wealth += pay; m.debt -= pay; }
    if (m.debt < 0.5) { m.debt = 0; m.cred = null; m.bond = false; continue; }
    if (!m.bond && m.rate > 0 && (m.debt > 14 || (S.tick - m.dt > 540 && m.debt > 6))) {
      m.bond = true; S.stats.bonds = (S.stats.bonds || 0) + 1; bio(S, m, 'bond', `Попадает в кабалу к ${nameCase(cr, 'dative')}: долг ${Math.round(m.debt)}`); bond(S, m, cr, 'enemy', `держит в кабале за долг ${Math.round(m.debt)}`, 0.6);
      if ((g.bondLog || 0) < S.tick) {
        g.bondLog = S.tick + 360 * 3;
        log(S, 'debt', `${m.name} попадает в кабалу к ${nameCase(cr, 'dative')}`, m.x, m.y, g.hue, { why: sent([`долг вырос до ${Math.round(m.debt)} под ${P0(m.rate)} годовых и уже не гасится`, `теперь почти всё, что зарабатывает ${m.name}, уходит ${nameCase(cr, 'dative')}`, `у ${nameCase(cr, 'genitive')} уже ${cr.loans || 1} ${pl(cr.loans || 1, 'заём', 'займа', 'займов')}`]), who: [m.id, cr.id], gs: [g.id] });
      }
    }
    if (m.bond) { m.res = clamp(m.res + 0.04, 0, 1); bump(m, cr, -0.04); m.status *= 0.97; cr.status += 0.05; }
  }
  const bonds = mem.filter(m => m.bond && m !== L);
  if (bonds.length >= 2 && avg(bonds, m => m.res) > 0.45 && rnd(S) < 0.2) {
    const total = bonds.reduce((s2, m) => s2 + m.debt, 0), creds = [...new Set(bonds.map(m => m.cred))].map(id => S._a.get(id)).filter(Boolean);
    if (g.gov === 'assembly' || L.coop > 0.62) {
      for (const m of mem) if (m.debt) { if (m.bond) bio(S, m, 'freed', `Вече прощает долги: ${m.sex === 'f' ? 'свободна' : 'свободен'} от кабалы`); m.debt = 0; m.cred = null; m.bond = false; m.res *= 0.5; bump(m, L, 0.15); }
      for (const c of creds) bump(c, L, -0.3);
      S.stats.jubilees = (S.stats.jubilees || 0) + 1;
      const by = g.gov === 'assembly' && g.asmBy && S._a.get(g.asmBy), A = by && by.group === g.id ? by : L;
      enact(S, g, { type: 'debt', kind: 'jubilee', author: A, backers: bonds, against: topBy(creds.filter(c => c.group === g.id), c => c.loans || 0, 3), text: `${g.gov === 'assembly' ? `Вече «${g.name}»` : `${L.name}`} списывает все долги`, why: [`в кабале ${bonds.length} ${pl(bonds.length, 'человек', 'человека', 'человек')}, общий долг ${Math.round(total)}`, 'кабальные готовы бунтовать', g.gov === 'assembly' ? 'на вече должников больше, чем ростовщиков' : `${L.name} ${word('coop', L.coop, L)}`, creds.every(c => c === L) ? `${L.name} ${fem(L, 'сам', 'сама')} давал${fem(L, '', 'а')} эти займы и теряет их` : `ростовщики ${creds.filter(c => c !== L).slice(0, 2).map(c => c.name).join(' и ')} теряют деньги`],
        authorLine: creds.every(c => c === A) ? `Прощает должникам «${g.name}» всё, что они ${fem(A, 'ему', 'ей')} должны` : `Добивается, чтобы в «${g.name}» простили все долги`, lostLine: p => `Теряет всё, что давал в долг: «${g.name}» прощает долги`, grudge: `${fem(A, 'списал', 'списала')} долги и разорил${fem(A, '', 'а')} меня` });
    } else {
      const ch = bonds.slice().sort((a, b) => b.ambition - a.ambition)[0];
      for (const m of bonds) { m.debt = 0; m.cred = null; m.bond = false; }
      const ng = createGroup(S, ch, bonds.filter(m => m !== ch), g.id);
      S.hostility[key(g.id, ng.id)] = 0.8; S.stats.schisms++; S.stats.debtRevolts = (S.stats.debtRevolts || 0) + 1;
      log(S, 'debt', `Восстание должников в «${g.name}»: ${ch.name} уводит ${bonds.length - 1} ${pl(bonds.length - 1, 'кабального', 'кабальных', 'кабальных')} и основывает «${ng.name}»`, ch.x, ch.y, ng.hue, { why: sent([`в кабале ${bonds.length} ${pl(bonds.length, 'человек', 'человека', 'человек')}, общий долг ${Math.round(total)}`, `${L.name} на стороне ростовщиков и долги не прощает`, 'уйти — единственный способ не платить']), who: bonds.map(m => m.id).concat(creds.map(c => c.id)), gs: [g.id, ng.id] });
    }
  }
}

/* ---------- hamlets: loners, small bands and tiny villages drift into real villages ---------- */
// a village that cast someone out in the last 15 years will not take them back, kin or no kin
function exiledBy(S, a, gid) { return a.exiledFrom === gid || !!(a.exiled && a.exiled[gid] && S.tick - a.exiled[gid] < 360 * 15) || !!(a.quit && a.quit[gid] && S.tick - a.quit[gid] < 360 * 5); }
// how many close kin (parents, children, siblings, spouse) of a live in village g
function kinIn(S, a, g) {
  let k = 0;
  for (const id of g.members) { const o = S._a.get(id); if (o && kin(o, a)) k++; }
  return k;
}
// a whole small group moves into a bigger village: people walk over, the old houses stand empty
function absorb(S, big, sm, keepLand) {
  const sL = S._a.get(sm.leader);
  if (S.arch && S.arch[sm.id]) S.arch[sm.id].into = big.id;
  if (keepLand && S.own) for (let c = 0; c < S.own.length; c++) if (S.own[c] === sm.id) S.own[c] = big.id;
  for (const id of sm.members) {
    const m = S._a.get(id); if (!m) continue;
    m.group = big.id; m.role = 'member'; m.boss = big.leader; m.joined = S.tick; m.war = null; m.job = null;
    big.members.push(id);
  }
  // the old fields close enough to walk to stay in use; empty houses are taken apart for timber
  if (sm.home && big.home) {
    const keep = sm.fields.filter(f => Math.hypot(f.x - big.home.x, f.y - big.home.y) < 280);
    for (const f of keep) { S.occ[f.c] = big.id; if (S.own) S.own[f.c] = big.id; f.owner = null; big.fields.push(f); }
    sm.fields = sm.fields.filter(f => !keep.includes(f));
    big.wood = (big.wood || 0) + sm.houses.length * 3; sm.houses = []; // taken apart: no ruin is left to lure the next band
  }
  big.treasury += sm.treasury; sm.treasury = 0; sm.members = [];
  big.wood = (big.wood || 0) + (sm.wood || 0); big.stone = (big.stone || 0) + (sm.stone || 0); big.goats = (big.goats || 0) + (sm.goats || 0);
  sm.wood = sm.stone = sm.goats = 0;
  combineAnimalStores(big, sm);
  transferTools(sm, big, sm.tools); transferCraftStocks(sm, big, 1);
  S.wars = S.wars.filter(w => w.att !== sm.id && w.def !== sm.id);
  dissolve(S, sm, true); restructure(S, big);
  if (sL) sL.status += 0.5;
  S.stats.merges++;
}
// the best village for a person or a small band to go to; null if none will take them
function hostFor(S, x, y, from, a, minN) {
  let best = null, bv = -1e9;
  for (const o of S.groups) {
    if (!o.home || o.dead || o === from || o.monastery || o.members.length < minN) continue;
    const d = Math.hypot(o.home.x - x, o.home.y - y); if (d > 520) continue;
    if (from && (S.hostility[key(from.id, o.id)] || 0) > 0.5) continue;
    if (a && exiledBy(S, a, o.id)) continue;
    const k = a ? kinIn(S, a, o) : from ? Math.min(4, (S.kinTies || {})[key(from.id, o.id)] || 0) : 0;
    const v = 3 * Math.min(3, k) + Math.min(4, o.treasury / Math.max(1, o.members.length)) * 0.5 + Math.min(20, o.members.length) * 0.1 - Math.max(0, o.members.length - 30) * 0.15 - d / 120 + (o.thirst ? -3 : 0);
    if (v > bv) { bv = v; best = { o, k, d }; }
  }
  return best && reach(S, x, y, best.o.home.x, best.o.home.y) ? best : null;
}
function hamletsMonth(S) {
  // a loner goes to live with kin: parents, children, brothers and sisters in a village
  for (const a of S.agents) {
    if (a.group || a.age < 16 || S.tick - (a.joined || -1e9) < 360 || rnd(S) > 0.35) continue;
    const h = hostFor(S, a.x, a.y, null, a, 3); if (!h) continue;
    const L = S._a.get(h.o.leader); if (!L) continue;
    if (!h.k) continue; // strangers are not taken in for nothing: they come as hired hands when hungry (see monthly)
    const p = (0.25 + 0.45 * L.coop + 0.2 * Math.min(2, h.k)) * ((a.rep || 0) < -0.3 ? 0.35 : 1);
    if (rnd(S) > p) continue;
    join(S, a, h.o, h.o.members.map(id => S._a.get(id)).find(o => o && kin(o, a)).id);
    bio(S, a, 'move', `Уходит жить к родне в «${h.o.name}»`);
    S.stats.settledIn = (S.stats.settledIn || 0) + 1;
  }
  for (const g of S.groups.slice()) {
    if (g.dead) continue;
    const n = g.members.length, L = S._a.get(g.leader); if (!L) continue;
    const age = S.tick - g.founded;
    // a small band that has wandered a year joins a village instead of founding its own
    if (!g.home && !g.monastery && (n <= 4 || (!g.origin && n <= 7)) && age > 360 && rnd(S) < 0.08) {
      const h = hostFor(S, g.cx, g.cy, g, null, 5); if (!h) continue;
      const HL = S._a.get(h.o.leader); if (!HL || rnd(S) > 0.3 + 0.5 * HL.coop) continue;
      for (const m of g.members.map(id => S._a.get(id))) if (m) bio(S, m, 'move', `Ватага «${g.name}» прибивается к «${h.o.name}»`);
      log(S, 'merge', `Ватага «${g.name}» (${n} ${pl(n, 'человек', 'человека', 'человек')}) прибивается к «${h.o.name}»`, g.cx, g.cy, h.o.hue, { why: sent([`${yrs(Math.round(age / 360))} кочевья, а людей так и не прибавилось`, 'чтобы поднять деревню, нужно хотя бы пять пар рук', h.k ? `в «${h.o.name}» у них родня` : `${HL.name} готов${HL.sex === 'f' ? 'а' : ''} принять работников`]), who: [L.id, HL.id], gs: [g.id, h.o.id] });
      absorb(S, h.o, g, false); continue;
    }
    // a daughter village: a big village short of land or bread sends a few families off in peace to clear new land
    // (how farming spread, e.g. the Linear Pottery villages of Neolithic Europe); unlike a schism there is no quarrel
    if (g.home && !g.monastery && n >= 28 && age > 360 * 3 && (g.budT || 0) < S.tick && !S.wars.some(w => w.att === g.id || w.def === g.id)) {
      const room = g.room === undefined ? 1 : g.room, hungry = g.treasury < n * 1.5;
      const press = (room < 0.5 ? 1 : 0) + (hungry ? 1 : 0) + Math.max(0, (g.entropy || 0) - 1.2);
      if (press > 0 && rnd(S) < 0.02 * press * fissionP(S, g)) { bud(S, g, L); continue; }
    }
    // a hamlet of 2-4 grows, or moves into a neighbouring village: kin, safety, a shared well
    if (g.home && !g.monastery && n < 5 && age > 720 && !S.wars.some(w => w.att === g.id || w.def === g.id)) {
      const h = hostFor(S, g.home.x, g.home.y, g, null, Math.max(5, n + 2)); if (!h || h.d > 380) continue;
      const HL = S._a.get(h.o.leader); if (!HL) continue;
      const threat = Math.min(1.5, g.threat || 0), noWell = !g.well && h.o.well && !h.o.well.dry, hungry = g.treasury < n * 1.5;
      const p = (0.025 + 0.03 * Math.min(3, h.k) + 0.04 * threat + (noWell ? 0.025 : 0) + (hungry ? 0.04 : 0) + (S.tick - g.raided < 720 ? 0.04 : 0)) * (1.2 - 0.6 * L.ambition) * (0.6 + 0.6 * HL.coop);
      if (rnd(S) > p) continue;
      const why = sent([`в «${g.name}» ${n} ${pl(n, 'взрослый', 'взрослых', 'взрослых')}: некому одновременно пахать, носить воду и стеречь`, h.k ? `с «${h.o.name}» их связывают браки: ${h.k} ${pl(h.k, 'семейная связь', 'семейные связи', 'семейных связей')}` : '', threat > 0.5 || S.tick - g.raided < 720 ? 'вокруг неспокойно, а за частоколом большой деревни безопаснее' : '', noWell ? `у «${h.o.name}» есть колодец` : '', hungry ? 'своих запасов не хватает' : '', `${L.name} соглашается стать простым общинником`]);
      for (const m of g.members.map(id => S._a.get(id))) if (m) bio(S, m, 'move', `Хутор «${g.name}» пустеет: семья перебирается в «${h.o.name}»`);
      log(S, 'merge', `Хутор «${g.name}» пустеет: ${n} ${pl(n, 'человек', 'человека', 'человек')} перебираются в «${h.o.name}»`, g.home.x, g.home.y, h.o.hue, { why, who: [L.id, HL.id], gs: [g.id, h.o.id] });
      absorb(S, h.o, g, false);
    }
  }
}
// scalar stress: a kin-based village holds together until roughly 120-150 people, then tends to split
// (Johnson 1982; Chagnon 1967; Alberti 2014). Kinship keeps it whole; a shared cult or a council raises the limit (Bandy 2004).
function fissionP(S, g) {
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean), n = mem.length;
  let T = 55;
  if (g.faith || g.shrine) T += 10;
  if (g.depth >= 2 || g.gov === 'assembly' || g.code) T += 8;
  let kinned = 0; for (const m of mem) if (mem.some(o => o !== m && kin(o, m))) kinned++;
  return clamp(Math.pow(n / T, 3), 0.02, 2) * (1.3 - 0.7 * kinned / Math.max(1, n));
}
function bud(S, g, L) {
  const mem = g.members.map(id => S._a.get(id)).filter(m => m && m !== L && !m.war && !m.car);
  const n = g.members.length, want = Math.max(6, Math.round(n * 0.3));
  const F = mem.filter(m => m.age >= 25 && m.age < 55).sort((a, b) => (b.status * (0.5 + b.ambition) + b.skill) - (a.status * (0.5 + a.ambition) + a.skill))[0];
  if (!F) return;
  // a daughter village is a branch of a line (Kirch): the founder's kin and his line go first
  const kinF = mem.filter(m => m !== F && (kin(m, F) || linOf(S, m) === linOf(S, F)));
  const rest = mem.filter(m => m !== F && !kinF.includes(m) && (m.trust[F.id] || 0) + bondW(m, F) > (m.trust[L.id] || 0) + bondW(m, L)).sort((a, b) => (b.trust[F.id] || 0) + bondW(b, F) - (a.trust[F.id] || 0) - bondW(a, F));
  const go = kinF.concat(rest).slice(0, want - 1);
  if (go.length < 5) return;
  const why = sent([`в «${g.name}» ${n} взрослых${(g.room === undefined ? 1 : g.room) < 0.5 ? ', и свободной земли рядом почти не осталось' : ''}`, g.treasury < n * 1.5 ? 'хлеба на всех не хватает' : '', (g.entropy || 0) > 1.2 ? 'в большой деревне трудно договориться: работа идёт вразнобой' : '', `${F.name} уводит свою родню и тех, кто ${F.sex === 'f' ? 'ей' : 'ему'} доверяет`, 'уходят без ссоры, со своей долей зерна и скота, и остаются союзниками']);
  const ng = createGroup(S, F, go, g.id);
  g.budT = S.tick + 360 * 4; S.stats.colonies = (S.stats.colonies || 0) + 1;
  // a branch takes the parent's way of ruling with it (Kirch 1984): under a hereditary parent the founder's line rules the daughter village
  if (g.dynasty) { ng.dynasty = true; ng.dynLin = linOf(S, F); ng.dynName = clanName(S, ng.dynLin, true); ng.dynGen = 1; ng.gov = 'monarch'; ng.linId = ng.dynLin; ng.linN = 1; }
  S.hostility[key(g.id, ng.id)] = 0;
  if (g.dynasty && !g.lord) { ng.lord = g.id; ng.tribRate = 0.008; } else S.alliances.push({ a: g.id, b: ng.id, since: S.tick });
  bump(F, L, 0.1); bump(L, F, 0.1);
  bio(S, F, 'found', `Уводит ${go.length} ${pl(go.length, 'человека', 'человек', 'человек')} из «${g.name}» поднимать новую деревню «${ng.name}»`);
  for (const m of go) bio(S, m, 'move', `Уходит с ${nameCase(F, 'instrumental')} из «${g.name}» на новые земли`);
  const cev = log(S, 'colony', `Из «${g.name}» отпочковывается дочерняя деревня: ${F.name} уводит ${go.length + 1} ${pl(go.length + 1, 'человека', 'человек', 'человек')} на новые земли`, g.home.x, g.home.y, ng.hue, { why: why + (go.filter(m => linOf(S, m) === linOf(S, F)).length >= 2 ? ` Уходит ветвь рода ${clanName(S, linOf(S, F), true)}: ${sidesTxt(S, [F, ...go])}.` : '') + (ng.dynasty ? ` Как и в «${g.name}», власть в новой деревне будет передаваться в роду ${ng.dynName}.` : '') + (ng.lord ? ` Младшая ветвь признаёт старшинство «${g.name}» и шлёт ей долю урожая.` : ''), who: [F.id, L.id], gs: [g.id, ng.id], sides: 1 }); if (!ng.powerEv) powerEvent(S, ng, S.events[0].id);
  memFounding(S, ng, F, cev, 'colony');
}
/* ---------- laws with authors (П2, see docs/POLITICS.md) ---------- */
// Every change in how a village is run has an author, backers, opponents and a cause. The backers and opponents are
// chosen by interest: who gains and who loses by the law. enact() writes it all into one event; the author and up to
// three opponents get chronicle lines; the losers turn rivals of the author. Boehm 1993: a coalition of the rank and file
// keeps the ambitious in check; Blanton & Fargher 2008: a ruler who lives on his own people has to deal with them.
const LAW_CAUSE = {
  assembly: ['tyranny', 'tax', 'coup', 'crisis', 'battle', 'conquest', 'famine', 'revolt', 'schism', 'exodus', 'debt'],
  dissolve: ['battle', 'conquest', 'famine', 'exodus', 'raid'],
  hered: ['succession', 'coup', 'crisis', 'found', 'colony'],
  land: ['famine', 'debt', 'land', 'case', 'law'],
  code: ['reform', 'schism', 'exodus', 'crisis', 'case', 'coup', 'quit', 'exile'],
  jubilee: ['debt', 'revolt', 'famine'],
  custom: ['case', 'revenge']
};
// the event a law answers to: the latest in this village of the kinds that law is about, within ten years; failing that,
// the event that brought the present ruler to power
// the event that brought the present ruler to power. Quiet records in the archive count too (a reform nobody left over,
// a quarrel with the leader). Returns [id, via] where via is 'reason' or 'power'.
function lawCause(S, g, kind) {
  const types = LAW_CAUSE[kind] || [];
  for (const e of S.events) { if (S.tick - e.t > 360 * 10) break; if (e.gs && e.gs.includes(g.id) && types.includes(e.type)) return [e.id, 'reason']; }
  let best = null;
  for (const id in S.evArch || {}) { const e = S.evArch[id]; if (e.quiet && S.tick - e.t <= 360 * 10 && e.gs && e.gs.includes(g.id) && types.includes(e.type) && (!best || e.t > best.t)) best = e; }
  if (best) return [best.id, 'reason'];
  return g.powerEv && eventById(S, g.powerEv) ? [g.powerEv, 'power'] : [null, null];
}
// remember the event that brought a ruler to power: a law later may point to it
function powerEvent(S, g, id) { if (g && id) { g.powerEv = cite(S, id); instMark(S, g, id); } }
// a change in how the village is run (a law, a coup, a conquest, a revolt): the regime may shift with it (П4)
function instMark(S, g, id) { if (g && id) { g.instT = S.tick; g.instEv = cite(S, id); } }
const adultsOf = (S, g) => g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 18);
const topBy = (arr, f, n) => arr.slice().sort((a, b) => f(b) - f(a)).slice(0, n);
// the heads of the lines with two or more adults in the village
function lineHeads(S, g) { const out = []; for (const [l, n] of sidesOf(S, adultsOf(S, g))) { if (n < 2) continue; const h = linHead(S, g, l); if (h) out.push(h); } return out; }
const nameLine = (S, p) => `${p.name} (${clanName(S, linOf(S, p))})`;
// o: { type, kind, text, author, backers, against, why: [..], authorLine, lostLine(p), grudge, x, y, extra, cause }
function enact(S, g, o) {
  const A = o.author, against = (o.against || []).filter(p => p && p !== A).slice(0, 3), backers = (o.backers || []).filter(p => p && p !== A);
  const [cause, via] = o.cause !== undefined ? [o.cause, o.cause ? 'reason' : null] : lawCause(S, g, o.kind);
  const why = sent((o.why || []).concat([
    `${o.propose || 'предлагает'} ${nameLine(S, A)}`,
    backers.length ? `за — ${sidesTxt(S, backers)}` : '',
    against.length ? `против — ${against.map(p => nameLine(S, p)).join(', ')}` : 'открыто против никто не выступает'
  ]));
  const ev = log(S, o.type || 'law', o.text, o.x !== undefined ? o.x : g.home.x, o.y !== undefined ? o.y : g.home.y, g.hue, Object.assign({ why, who: [A.id, ...against.map(p => p.id)], gs: [g.id], causes: cause ? [cause] : undefined, author: A.id, against: against.map(p => p.id), backers: backers.slice(0, 10).map(p => p.id), law: o.kind, via }, o.extra || {}));
  if (o.authorLine) bio(S, A, 'law', o.authorLine, ev.id);
  for (const p of against) { bio(S, p, 'lawLost', o.lostLine(p), ev.id); bond(S, p, A, 'rival', o.grudge || `${fem(A, 'провёл', 'провела')} закон против меня`, 0.4, false, ev.id); }
  S.stats['law_' + o.kind] = (S.stats['law_' + o.kind] || 0) + 1;
  instMark(S, g, ev.id);
  return ev;
}
// does the ruler live off his own people (their shares) or off others (tribute, his own war band)? Blanton & Fargher:
// the first has to bargain and accepts a council; the second can do without one
function livesOffOthers(S, g, L) {
  const ret = g.members.filter(id => { const m = S._a.get(id); return m && L && m.patron === L.id; }).length / Math.max(1, g.members.length);
  // tribute from the conquered or the protected counts; the token share of one's own daughter village does not (a ramage, not a prey)
  return S.groups.some(o => o.lord === g.id && (o.tribRate || 0) >= 0.012) || ret > 0.2;
}
// who would call an assembly: a respected head of another line who values fairness; else the most respected such person
function assemblyAuthor(S, g, L) {
  const lin = L && linOf(S, L), heads = lineHeads(S, g).filter(h => h !== L && linOf(S, h) !== lin && h.norm > 0.45);
  const pool = heads.length ? heads : adultsOf(S, g).filter(m => m !== L && m.norm > 0.45);
  return topBy(pool, m => m.status * (0.5 + m.coop), 1)[0] || null;
}
// the heads of other lines who lose the hope of the office when it is fixed in one line: the strong ones first
function rivalHeads(S, g, lin) {
  const hs = lineHeads(S, g).filter(h => linOf(S, h) !== lin);
  const strong = hs.filter(h => linShare(S, g, linOf(S, h)) >= 0.1);
  return topBy(strong.length ? strong : hs, h => h.status, 2);
}
/* ---------- power in daily life (П3): the right to bread, the leader's share, the memory of tyranny ---------- */
// Scott 1976: people rise not because much is taken but because the ruler breaks the right to subsistence. In a hungry
// winter the leader either opens his store or keeps taking his share; both go to the chronicle with the famine as the cause.
function breadTest(S, g, L, mem, famEv) {
  const hungry = mem.filter(m => m !== L && m.wealth < 0 && !kin(m, L));
  if (!hungry.length) return;
  const avgW = mem.reduce((s, m) => s + Math.max(0, m.wealth), 0) / Math.max(1, mem.length);
  if (L.wealth > 6 && (L.coop > 0.55 || g.gov === 'assembly')) {
    const give = Math.min(L.wealth * 0.5, hungry.length * 3); L.wealth -= give;
    for (const m of hungry) { m.wealth += give / hungry.length; bump(m, L, 0.15); }
    L.rep = clamp((L.rep || 0) + 0.1, -1, 1); g.legit = clamp(g.legit + 0.1, 0, 1); L.status += 1;
    const ev = log(S, 'aid', `Голодная зима в «${g.name}»: вождь ${L.name} открывает свой амбар`, g.home.x, g.home.y, g.hue, { why: sent([`голодают ${hungry.length} ${pl(hungry.length, 'человек', 'человека', 'человек')}`, `${L.name} ${fem(L, 'раздаёт', 'раздаёт')} ${qty(give, 'food')} из своего запаса`, 'щедрость в голод — то, за что вождя и терпят']), who: [L.id, ...hungry.slice(0, 4).map(m => m.id)], gs: [g.id], causes: famEv ? [famEv] : undefined });
    bio(S, L, 'feedAll', `В голод открывает свой амбар для «${g.name}»`, ev.id);
    for (const m of topBy(hungry, m => m.status, 3)) bio(S, m, 'fedByLeader', `В голод получает зерно из амбара вождя ${nameCase(L, 'genitive')}`, ev.id);
    S.stats.breadKept = (S.stats.breadKept || 0) + 1;
    return;
  }
  if (g.take < 0.15 || L.wealth < Math.max(6, avgW * 3)) return;
  const ev = log(S, 'tyranny', `Голодная зима в «${g.name}», а вождь ${L.name} не уменьшает свою долю: ${P0(g.take)} общего хлеба`, g.home.x, g.home.y, g.hue, { why: sent([`голодают ${hungry.length} ${pl(hungry.length, 'человек', 'человека', 'человек')}`, `у ${nameCase(L, 'genitive')} запас ${Math.round(L.wealth)} — в ${Math.round(L.wealth / Math.max(0.5, avgW))} ${pl(Math.round(L.wealth / Math.max(0.5, avgW)), 'раз', 'раза', 'раз')} больше, чем у обычной семьи`, 'вождь, который берёт хлеб у голодных, нарушает право на пропитание; такое не прощают']), who: [L.id, ...hungry.slice(0, 4).map(m => m.id)], gs: [g.id], causes: famEv ? [famEv] : undefined });
  g.tyr = { t: S.tick, ev: cite(S, ev.id), L: L.id, lin: linOf(S, L), name: L.name };
  memPower(S, g, { ev: ev.id, tone: 'grief', w: 0.9, what: `голодную зиму, когда ${L.name} ${fem(L, 'брал', 'брала')} хлеб у голодных`, hero: L.id, villain: true, lin: L.lin });
  L.rep = clamp((L.rep || 0) - 0.15, -1, 1); g.legit = clamp(g.legit - 0.15, 0.1, 1);
  for (const m of hungry) { m.res = clamp(m.res + 0.25, 0, 1); m.trust[L.id] = clamp((m.trust[L.id] || 0) - 0.15, -1, 1); }
  const heads = topBy(hungry, m => m.status + (m.spouse ? 2 : 0), 4);
  for (const m of heads) bio(S, m, 'tyranny', `Голодает, пока вождь ${L.name} берёт свою долю хлеба`, ev.id);
  if (heads[0]) bond(S, heads[0], L, 'enemy', 'брал хлеб у голодных', 0.6, false, ev.id);
  S.stats.breadBroken = (S.stats.breadBroken || 0) + 1;
}
// the leader's share felt by families: the first time a ruler takes a third of the common harvest, the heads of the other
// lines note it (once per ruler)
function shareFelt(S, g, L) {
  if (g.take < 0.33 || g.taxL === L.id || !g.home || g.members.length < 8) return;
  g.taxL = L.id;
  const heads = lineHeads(S, g).filter(h => h !== L && linOf(S, h) !== linOf(S, L));
  if (!heads.length) return;
  const ev = (g.members.length >= 15 ? log : note)(S, 'tax', `Вождь ${L.name} забирает уже ${P0(g.take)} общего урожая «${g.name}»`, g.home.x, g.home.y, g.hue, { why: sent([`с каждой семьи — треть и больше`, `главы родов недовольны: ${heads.slice(0, 3).map(h => h.name).join(', ')}`]), who: [L.id, ...heads.slice(0, 3).map(h => h.id)], gs: [g.id], causes: g.powerEv && eventById(S, g.powerEv) ? [g.powerEv] : undefined });
  // only the chronicle: the grievance itself already grows every month from the unfair share (no double count)
  for (const h of heads.slice(0, 5)) bio(S, h, 'tax', `Отдаёт вождю ${nameCase(L, 'dative')} ${P0(g.take)} урожая своей семьи`, ev.id);
}
// a tyrant's line is remembered: its candidates lose votes for thirty years
const tyrantLine = (S, g, c) => (g.tyr && S.tick - g.tyr.t < 360 * 30 && linOf(S, c) === g.tyr.lin) || !!mythVillain(S, g, linOf(S, c)); // К2: or while the legend of the tyrant is told
// Hirschman 1970: exit is costly, and more so each time: whoever has already left a village or two puts up with the next
// one longer (a house, fields and kin to lose again). The first exit is as before: it is the repeats that become rarer
function exitCost(S, a, g) { const quits = (a.kc && a.kc.quit) || 0; return (linGraves(g, a.lin) >= 3 ? 0.8 : 1) / (1 + 2 * quits); } // К1: leaving the graves of one's line is harder
/* ---------- water: springs, river, wells, drought, dirty water ---------- */
function springsInit(S) {
  S.springs = [];
  const cand = [];
  for (let c = 0; c < N * N; c++) {
    const t = S.ter[c]; if (t === 'w' || t === 'h' || t === 's' || t === 'b') continue;
    const cx = c % N, cy = (c / N) | 0; let hill = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < N && y < N && S.ter[y * N + x] === 'h') hill++; }
    if (hill >= 2) cand.push(c);
  }
  for (let t = 0; t < 400 && S.springs.length < 9 && cand.length; t++) {
    const c = cand[Math.floor(rnd(S) * cand.length)], x = (c % N) * CS + 10, y = ((c / N) | 0) * CS + 10;
    if (S.springs.some(p => Math.hypot(p.x - x, p.y - y) < 140) || riverDist(S, x, y) < 120) continue;
    const big = rnd(S) < 0.35;
    const perennial = !S.river && S.springs.length < 3;
    S.springs.push({ id: S.nextId++, c, x, y, big: big || perennial, perennial, dry: false });
  }
  // Lowland aquifers can feed springs where the coarse grid has few hillside cells.
  const min = S.river ? 2 : 3;
  while (S.springs.length < min) {
    let c = -1, x, y, best = -Infinity;
    for (let i = 0; i < N * N; i++) {
      if (!'rfgm'.includes(S.ter[i])) continue;
      const px = (i % N) * CS + 10, py = ((i / N) | 0) * CS + 10;
      const spacing = Math.min(riverDist(S, px, py), ...S.springs.map(p => Math.hypot(p.x - px, p.y - py)));
      const score = Math.min(spacing, 350) - Math.hypot(px - S.isle.x, py - S.isle.y) * 0.3 + (S.ter[i] === 'r' ? 30 : 0);
      if (score <= best || spacing < 140) continue;
      best = score; c = i; x = px; y = py;
    }
    if (c < 0) break;
    S.springs.push({ id: S.nextId++, c, x, y, big: true, perennial: !S.river, dry: false });
  }
}
function wellOk(S, x, y) { const t = S.ter[cellAt(x, y)], rd = riverDist(S, x, y); return t === 'r' || t === 'm' || rd < 160 ? 0.95 : t === 'g' ? 0.6 : t === 'f' ? 0.55 : 0.25; }
function waterSrc(S, g) {
  const o = g.home; let best = null, bd = 1e9;
  for (const well of g._buildingViews.well) {
    if (well.dry) continue;
    const d = dist(o, well);
    if (d < bd) { bd = d; best = { x: well.x, y: well.y, kind: 'well', id: well.id }; }
  }
  for (const sp of S.springs || []) { if (sp.dry) continue; const d = Math.hypot(sp.x - o.x, sp.y - o.y); if (d < bd && reach(S, o.x, o.y, sp.x, sp.y)) { bd = d; best = { x: sp.x, y: sp.y, kind: 'spring', id: sp.id }; } }
  const r = S.river; if (r) { const k = clamp(Math.round((o.y + 20) / 20), 0, r.length - 1), rx = r[k][0], bx = rx + (o.x < rx ? -22 : 22), d = Math.abs(o.x - bx); if (d < bd && reach(S, o.x, o.y, bx, o.y)) { bd = d; best = { x: bx, y: o.y, kind: 'river' }; } }
  if (best) best.d = bd;
  return best;
}
function wellForCarrier(S, g, a) {
  const first = g.wsrc;
  if (first.kind !== 'well' || g._buildingViews.well.length < 2) return first;
  const home = houseOf(g, a.house) || g.home;
  let best = first, distance = dist(home, first);
  for (const well of g._buildingViews.well) {
    if (well.dry) continue;
    const d = dist(home, well);
    if (d < distance && reach(S, home.x, home.y, well.x, well.y)) { distance = d; best = well; }
  }
  return best;
}
function waterMonth(S) {
  const yr = Math.floor(S.tick / 360), dr = S.tick < (S.drought || 0) && seasonOf(S.tick, S.climate) >= 1;
  for (const sp of S.springs || []) { const was = sp.dry; sp.dry = dr && !sp.perennial && (!sp.big || sp.dry || rnd(S) < 0.08); if (!dr) sp.dry = false; sp.justDried = !was && sp.dry; }
  for (const g of S.groups) {
    if (!g.home || g.dead) continue;
    const wells = g._buildingViews.well;
    for (const well of wells) {
      well.dry = dr && well.depth < 1 && (well.dryRoll ??= rnd(S)) < 0.45;
      if (!dr) well.dryRoll = undefined;
    }
    const src = waterSrc(S, g), n = g.members.length;
    g.wsrc = src; g.wd = src ? src.d : 9999;
    g.wNeed = src ? Math.round(n * clamp((src.d - 30) / 480, 0, 0.35) * ((g.pots || 0) >= n * 0.5 ? 0.8 : 1)) : Math.ceil(n * 0.4);
    if (src && src.kind === 'river') { let up = 0; for (const o of S.groups) if (o !== g && o.home && o.wsrc && o.wsrc.kind === 'river' && o.home.y < g.home.y && g.home.y - o.home.y < 260 && Math.abs(o.home.x - g.home.x) < 200) up += o.members.length; g.dirty = Math.min(1.5, up / 90); }
    else if (src && src.kind === 'well') {
      const well = wells.find(b => b.id === src.id), available = wells.filter(b => !b.dry).length;
      g.dirty = Math.min(1.2, Math.max(0, (n / available - 22) / 40) + (S.tick - well.built) / (360 * 120));
    }
    else g.dirty = 0;
    if (!src || g.wd > 600) { g.thirst = (g.thirst || 0) + 1; if (g.thirst === 2 && (g.thirstLog || 0) < yr) { g.thirstLog = yr + 2; log(S, 'thirst', `В «${g.name}» нет воды`, g.home.x, g.home.y, g.hue, { why: sent([dr ? 'засуха: ближние родники пересохли' : 'поблизости нет ни реки, ни родника', g.well ? 'колодец пересох' : 'колодца нет', 'люди слабеют от жажды и думают, куда уйти']), gs: [g.id] }); } }
    else g.thirst = 0;
    if (g.wNeed > 0 && (g.wGot || 0) < g.wNeed) g.wShort = (g.wShort || 0) + 1; else g.wShort = 0;
    // wells
    if (!g.site && g.wood >= BUILD_KINDS.well.wood && (g.wTry || 0) < S.tick && constructionSeason(S, g) === 'open') {
      if (!wells.length && n >= 5 && g.wd > 110 && S._a.has(g.leader)) {
        if (beginSite(S, g, placeBy(S, g, 'well'))) {
          g.wTry = S.tick + 360 * 4;
          jobs(S, g, false);
        }
      } else if (wells.length === 1 && n >= 12) {
        const first = wells[0], houses = livingHouses(g);
        const far = houses.reduce((best, house) => dist(house, first) > dist(best, first) ? house : best, g.home);
        const crowded = n >= 28 && houses.length >= 4;
        if (dist(far, first) > 65 || crowded) {
          if (beginSite(S, g, placeBy(S, g, 'well', far))) {
            g.wTry = S.tick + 360 * 4;
            jobs(S, g, false);
          }
        }
      }
    }
  }
  // drought conflicts over shared springs
  if (dr) for (const sp of S.springs || []) { const users = S.groups.filter(g => g.wsrc && g.wsrc.id === sp.id); for (let i = 0; i < users.length; i++) for (let j = i + 1; j < users.length; j++) { const k = key(users[i].id, users[j].id); S.hostility[k] = Math.min(2, (S.hostility[k] || 0) + 0.06); } }
}
function droughtYear(S) {
  if (S.tick < (S.drought || 0)) return;
  if (rnd(S) < (S.climate === 'south' ? 0.17 : 0.07)) {
    S.drought = S.tick + 360; S.stats.droughts = (S.stats.droughts || 0) + 1;
    log(S, 'drought', 'Засушливый год: дождей нет, родники пересыхают', undefined, undefined, 30, { why: sent([
      'Малые родники уйдут до осени, мелкие колодцы тоже',
      S.river ? 'река обмелеет, броды станут безопаснее' : 'воду придётся носить от постоянных родников',
      'урожай упадёт, а деревни у одного родника могут ссориться из-за воды'
    ]) });
  }
}

/* ---------- fates: life chronicle, memory, motives ---------- */
const BW = { theft: 1.5, quit: 1.5, affair: 3, jealousy: 3, dispute: 2, wergild: 3, enemy: 2, sworn: 2, love: 2, betrayed: 3, reconcile: 2, born: 1, marry: 1.5, child: 0.3, childDied: 0.6, spouseDied: 2, move: 1, found: 3, leader: 4, deposed: 4, coup: 4, schism: 3, exiled: 3, master: 2, client: 2, retainer: 2, bond: 3, freed: 2, battleW: 2, battleL: 2, wounded: 1, feud: 3, revenge: 5, murder: 5, elope: 5, plague: 2, orphan: 2, inherit: 1, returned: 4, goal: 1, goalTurn: 1.5, goalEnd: 2, law: 2, lawLost: 1.5, temper: 1.5, tyranny: 2.5, tax: 1, feedAll: 2, fedByLeader: 1, tribute: 1.5, apprentice: 1, death: 1, heir: 3, drowned: 2, famine: 1 };
// Drama counts turns of fate, not events. Everyday lines (a child born, a move, a house of one's own) are part of the
// chronicle but weigh nothing; the same turn again over the whole life weighs 1/(n+1)² of the first, so repeats add up to
// at most 1.64 of one turn; a turn that undoes an
// earlier one (the fall after the rise, the return after the exile, freedom after bondage) weighs half as much again.
const EVERYDAY = new Set(['born', 'child', 'move', 'house', 'apprentice', 'inherit', 'inheritHouse', 'aidReceived', 'aidReturned', 'death', 'goal']);
const RISE = ['leader', 'heir', 'coup', 'found', 'schism'], LOW = ['bond', 'client', 'orphan', 'exiled', 'deposed'];
const REVERSAL = { deposed: RISE, exiled: RISE, returned: ['exiled', 'quit'], freed: ['bond', 'client'], reconcile: ['enemy', 'rival', 'betrayed'], revenge: ['feud'], wergild: ['feud'], battleW: ['battleL'], leader: LOW, heir: LOW, coup: LOW, found: LOW, betrayed: ['sworn'], spouseDied: ['marry'] };
const turnKind = k => !EVERYDAY.has(k);
function turnWeight(a, k) {
  if (EVERYDAY.has(k)) return 0;
  const kc = a.kc || (a.kc = {}), n = kc[k] || 0;
  const back = REVERSAL[k] && REVERSAL[k].some(x => kc[x]);
  return (BW[k] || 1) / ((1 + n) * (1 + n)) * (back ? 1.5 : 1);
}
// ref: id of the event this line refers to (see the linked chronicle in 00-core)
function bio(S, a, k, s, ref) {
  if (!a) return;
  const b = a.bio || (a.bio = []);
  a.drama = (a.drama || 0) + turnWeight(a, k);
  const kc = a.kc || (a.kc = {}); kc[k] = (kc[k] || 0) + 1;
  b.push(ref ? [S.tick, k, s, cite(S, ref)] : [S.tick, k, s]);
  if (b.length > 46) b.splice(6, b.length - 46);
  temper(S, a, k, ref); // a turn of fate may change the character (Д6)
}
// the lives the Fates tab shows: the living and the legends of the dead, by the weight of their turns
const FATE_MIN = 9;
function topFates(S, n) {
  const alive = S.agents.filter(a => a.bio && (a.drama || 0) >= FATE_MIN).map(a => ({ id: a.id, name: a.name, sex: a.sex, bio: a.bio, goals: a.goals, drama: a.drama, alive: true, born: a.bornT !== undefined ? a.bornT : S.tick - a.age * 360, g: a.group }));
  const dead = (S.legends || []).map(l => Object.assign({ alive: false }, l));
  return alive.concat(dead).sort((x, y) => y.drama - x.drama).slice(0, n);
}
// how good the drama of the top lives is: how varied their turns, how many lived an arc to its end, how much repeats
function dramaMeasure(lives) {
  let lines = 0, repeats = 0, kindSum = 0, arcs = 0; const all = {};
  for (const p of lives) {
    const seen = new Set();
    for (const b of p.bio) { if (!turnKind(b[1])) continue; lines++; if (seen.has(b[1])) repeats++; seen.add(b[1]); all[b[1]] = (all[b[1]] || 0) + 1; }
    kindSum += seen.size;
    if ((p.goals || []).some(x => x.end && x.out !== 'died')) arcs++;
  }
  const top = Object.entries(all).sort((x, y) => y[1] - x[1])[0];
  // loops: a turn that comes back three times or more in one life shows where the world goes round in circles
  const loops = {}; for (const p of lives) { const c = {}; for (const b of p.bio) if (turnKind(b[1])) c[b[1]] = (c[b[1]] || 0) + 1; for (const k in c) if (c[k] >= 3) loops[k] = (loops[k] || 0) + 1; }
  return { loops, lives: lives.length, kinds: lives.length ? kindSum / lives.length : 0, distinct: Object.keys(all).length, repeats: lines ? repeats / lines : 0, arcs: lives.length ? arcs / lives.length : 0, topKind: top ? top[0] : null, topShare: top && lines ? top[1] / lines : 0 };
}
// attach a reference once the event exists: to a chronicle line written this very tick, or to a tie
function refLast(S, a, kind, id) { if (!a || !a.bio || !id) return; for (let i = a.bio.length - 1; i >= 0 && a.bio[i][0] === S.tick; i--) if (a.bio[i][1] === kind && !a.bio[i][3]) { a.bio[i][3] = cite(S, id); return; } }
function refBond(S, a, b, id) { const x = a && b && a.bonds && a.bonds[b.id]; if (x && id && !x[5]) { x[4] = x[4] || 0; x[5] = cite(S, id); } }
// what recently happened to this village that people would blame: famine, a lost battle, a plague, debts, an exodus
function recentCauses(S, g) { return S.events.filter(e => e.gs && e.gs.includes(g.id) && S.tick - e.t < 360 * 5 && ['famine', 'battle', 'conquest', 'debt', 'exodus', 'revolt', 'plague', 'case'].includes(e.type)).slice(0, 2).map(e => e.id); }
function groupName(S, id) { const g = S._g.get(id); return g ? g.name : (S.arch && S.arch[id] ? S.arch[id].name : 'исчезнувшей деревни'); }
const AID_MEMORY_MIN = 2 * 360, AID_MEMORY_MAX = 15 * 360;
// ev: the id of the event in which the grain was given; the memory, the chronicle line and the tie all point to it
function rememberGrain(S, a, helper, ev) {
  const memories = (a.grainMemories || []).filter(m => S.tick - m.tick <= AID_MEMORY_MAX);
  if (memories.some(m => m.helper === helper.id)) return;
  memories.push(ev ? { helper: helper.id, tick: S.tick, ev: cite(S, ev) } : { helper: helper.id, tick: S.tick });
  a.grainMemories = memories.slice(-4);
  bio(S, a, 'aidReceived', `В голод получает зерно. Помогает ${helper.name}`, ev);
  bond(S, a, helper, 'debt', `${fem(helper, 'прислал', 'прислала')} зерно в голод`, 0.6, false, ev);
}
function rememberedGrain(S, witness, villageId, minAge) {
  for (const memory of witness.grainMemories || []) {
    const age = S.tick - memory.tick;
    if (age < minAge || age > AID_MEMORY_MAX) continue;
    const helper = S._a.get(memory.helper);
    if (helper && helper.group === villageId) return { witness, helper, memory };
  }
  return null;
}
function grainObligation(S, village, leader, neighbour) {
  const own = rememberedGrain(S, leader, neighbour.id, AID_MEMORY_MIN);
  if (own) return own;
  for (const id of village.members) {
    if (id === leader.id) continue;
    const obligation = rememberedGrain(S, S._a.get(id), neighbour.id, AID_MEMORY_MIN);
    if (obligation) return obligation;
  }
  return null;
}
function repayGrain(S, village, obligation) {
  for (const id of village.members) {
    const a = S._a.get(id);
    if (a.grainMemories) a.grainMemories = a.grainMemories.filter(m => m.helper !== obligation.helper.id);
  }
  const { witness, helper, memory } = obligation;
  bio(S, witness, 'aidReturned', `Деревня делится зерном в ответ на давнюю помощь. Тогда зерно присылает ${helper.name}`, memory && memory.ev);
}
function kinOf(S, a) { return S.agents.filter(o => o !== a && kin(o, a) && o.spouse !== a.id || o.id === a.spouse); }
function legend(S, a, why) {
  if ((a.drama || 0) < 14 || !a.bio) return;
  S.legends = S.legends || [];
  S.legends.push({ id: a.id, name: a.name, sex: a.sex, born: a.bornT !== undefined ? a.bornT : S.tick - a.age * 360, died: S.tick, why, bio: a.bio.slice(), goals: a.goals ? JSON.parse(JSON.stringify(a.goals)) : undefined, drama: a.drama, mother: a.mother, father: a.father, group: a.group ? groupName(S, a.group) : null });
  S.legends.sort((x, y) => y.drama - x.drama);
  if (S.legends.length > 40) S.legends.length = 40;
}
// a shade (Н1): a short record of anyone who leaves the world, kept for as long as some event still names them, so the
// observer can open the dead participant of an old quarrel. Legends keep the forty most dramatic lives in full; a shade
// keeps the key lines of everyone else: birth, marriage, power, quarrels, the lines with an event, the children
const SHADE_KEY = new Set(['born', 'marry', 'death', 'drowned', 'leader', 'deposed', 'coup', 'schism', 'found', 'exiled', 'feud', 'revenge', 'murder', 'elope', 'returned', 'heir', 'bond', 'freed', 'master', 'client', 'retainer', 'plague', 'orphan', 'spouseDied', 'enemy', 'sworn', 'love', 'betrayed', 'reconcile', 'affair', 'jealousy', 'quit', 'law', 'lawLost', 'child', 'childDied', 'move', 'temper']);
function shade(S, a, why) {
  const bio = (a.bio || []).filter(b => b[3] || SHADE_KEY.has(b[1])).slice(-40);
  (S.shades || (S.shades = {}))[a.id] = { id: a.id, name: a.name, sex: a.sex, born: a.bornT !== undefined ? a.bornT : S.tick - a.age * 360, died: S.tick, why,
    bio, mother: a.mother, father: a.father, spouse: a.spouse || null, group: a.group ? groupName(S, a.group) : null, lin: a.lin ? clanName(S, a.lin, true) : null, linId: a.lin || null };
}
// once a year with the archive: a shade lives while an event in the feed or the archive names the person
function shadesGC(S) {
  if (!S.shades) return;
  const named = new Set(), add = e => { for (const id of e.who || []) named.add(id); if (e.author) named.add(e.author); for (const id of e.against || []) named.add(id); };
  for (const e of S.events) add(e);
  for (const id in S.evArch || {}) add(S.evArch[id]);
  for (const id in S.shades) {
    if (!named.has(+id)) { delete S.shades[id]; continue; }
    for (const b of S.shades[id].bio) if (b[3] && !eventById(S, b[3])) b[3] = null;
  }
}
function feudFor(S, victim, killers, how, killer, ev) {
  if (!killers) return;
  for (const o of S.agents) {
    if (o === victim || o.group === killers.id) continue;
    const rel = o.mother === victim.id || o.father === victim.id ? (victim.sex === 'f' ? 'мать' : 'отца') : victim.spouse === o.id ? (victim.sex === 'f' ? 'жену' : 'мужа') : (victim.mother && o.mother === victim.mother) || (victim.father && o.father === victim.father) ? (victim.sex === 'f' ? 'сестру' : 'брата') : null;
    if (!rel) continue;
    if (o.feud && S.tick - o.feud.t < 360 * 30) continue;
    o.feud = { ev: cite(S, ev), g: killers.id, gname: killers.name, L: killers.leader, Lname: (S._a.get(killers.leader) || {}).name || '', t: S.tick, v: victim.name, rel };
    const NOM = { 'отца': 'отец', 'мать': 'мать', 'жену': 'жена', 'мужа': 'муж', 'брата': 'брат', 'сестру': 'сестра' };
    bio(S, o, 'feud', `${how} гибнет ${NOM[rel]} ${victim.name}${killer ? ` от руки ${nameCase(killer, 'genitive')}` : ''}. ${o.name} клянётся отомстить «${killers.name}»`, ev);
    if (killer) bond(S, o, killer, 'enemy', `${fem(killer, 'убил', 'убила')} ${rel} ${nameCase(victim, 'accusative')} в бою`, 0.8, false, ev);
  }
}
function feudVictim(f, padezh = 'accusative') {
  const sex = { мать: 'f', жену: 'f', сестру: 'f', отца: 'm', мужа: 'm', брата: 'm' }[f.rel];
  return sex ? nameCase({ name: f.v, sex }, padezh) : `погибшего человека (${f.v})`;
}
function feudKin(f) {
  return f.rel === 'родича' ? `родича (${f.v})` : `${f.rel} ${feudVictim(f)}`;
}
function revengeDone(S, a, how) {
  if (!a.feud || a.feud.done) return;
  a.feud.done = S.tick; a.feud.out = 'done';
  bio(S, a, 'revenge', how, a.feud.ev && eventById(S, a.feud.ev) ? a.feud.ev : undefined);
  const first = !S.firstRevenge; S.firstRevenge = true;
  const ev = log(S, 'revenge', `${a.name} мстит за ${feudKin(a.feud)}: ${how.charAt(0).toLowerCase() + how.slice(1)}`, a.x, a.y, (S._g.get(a.group) || {}).hue || 0, { first, why: `${yrs(Math.max(1, Math.round((S.tick - a.feud.t) / 360)))} назад «${a.feud.gname}» убили ${a.feud.rel} ${nameCase(a, 'genitive')}. С тех пор ${a.sex === 'f' ? 'она' : 'он'} ждал${a.sex === 'f' ? 'а' : ''} своего часа.`, who: [a.id], causes: a.feud.ev && eventById(S, a.feud.ev) ? [a.feud.ev] : undefined });
  a.feud.endEv = cite(S, ev.id);
  return ev;
}
function fatesMonth(S) {
  for (const g of S.groups) {
    if (!g.home || g.dead) continue;
    const L = S._a.get(g.leader); if (!L) continue;
    // feud pressure on group relations
    for (const id of g.members) {
      const m = S._a.get(id); if (!m || !m.feud || m.feud.done) continue;
      const T = S._g.get(m.feud.g); if (m.feud.personal && !S._a.has(m.feud.L)) { m.feud.done = S.tick; m.feud.out = 'lost'; continue; }
      if (!T || T.dead) { if (S.tick - m.feud.t > 360 * 3 && !m.feud.done) { m.feud.done = S.tick; m.feud.out = 'faded'; bio(S, m, 'feud', `Обидчики из «${m.feud.gname}» сошли со сцены, и месть остаётся неисполненной`, m.feud.ev && eventById(S, m.feud.ev) ? m.feud.ev : undefined); } continue; }
      const k = key(g.id, T.id), w = m === L ? 0.035 : 0.004 * Math.min(3, 0.5 + m.status / 6);
      if (T !== g && !allied(S, g.id, T.id)) S.hostility[k] = Math.min(2, (S.hostility[k] || 0) + w);
      // killer's leader lives in this very village: blood for blood
      const KL = S._a.get(m.feud.L);
      if (KL && KL.group === g.id && KL !== m && m.ambition > 0.4 && m.age > 17 && rnd(S) < (m.feud.personal ? 0.02 : 0.012)) {
        // the elders may still turn blood into blood money
        if (bloodOrWergild(S, g, m, KL)) break;
        const wasL = KL === L;
        bio(S, KL, 'death', `${KL.sex === 'f' ? 'Убита' : 'Убит'}: ${m.name} мстит за ${feudVictim(m.feud)}`);
        const rev = revengeDone(S, m, `Убивает ${nameCase(KL, 'accusative')}${wasL ? `, вождя «${g.name}»` : ''}`), revId = rev && rev.id;
        bio(S, m, 'murder', `Своими руками убивает ${nameCase(KL, 'accusative')}`);
        S.stats.murders = (S.stats.murders || 0) + 1;
        for (const o of kinOf(S, KL)) bond(S, o, m, 'enemy', `${fem(m, 'убил', 'убила')} ${nameCase(KL, 'accusative')}`, 0.9, false, revId);
        for (const o of kinOf(S, KL)) if (!o.feud || o.feud.done) { o.feud = { g: g.id, gname: g.name, L: m.id, Lname: m.name, t: S.tick, v: KL.name, rel: o.mother === KL.id || o.father === KL.id ? (KL.sex === 'f' ? 'мать' : 'отца') : 'родича', personal: m.id, ev: cite(S, revId) }; bio(S, o, 'feud', `${m.name} убивает ${nameCase(KL, 'accusative')}. ${o.name} клянётся отомстить`, revId); }
        removeAgent(S, KL, 'killed');
        if (g.dead) break;
        bloodShed(S, g, revId);
        if (!wasL && m.group === g.id && L.coop > 0.4 && rnd(S) < 0.6) { leave(S, m, 'move'); m.x += 50; bio(S, m, 'exiled', `За убийство ${m.sex === 'f' ? 'изгнана' : 'изгнан'} из «${g.name}»`, revId); m.exiledFrom = g.id; (m.exiled = m.exiled || {})[g.id] = S.tick; returnGoal(S, m, g, L, revId, 'exile'); }
        break;
      }
    }
    if (g.dead) continue;
    // personal vengeance inside the village (killer is a person, not a village)
  }
  // apprentices
  for (const a of S.agents) {
    if (a.age > 25 || !a.group || a.master || a.teacher) continue;
    const g = S._g.get(a.group); if (!g) continue;
    const t = g.members.map(id => S._a.get(id)).find(m => m && m.master && m.master === a.job && m !== a);
    if (t) { a.teacher = t.id; a.teacherName = t.name; bump(a, t, 0.25); bump(t, a, 0.15); bond(S, a, t, 'mentor', 'учит ремеслу', 0.6); bond(S, t, a, 'pupil', 'учится ремеслу', 0.5); bio(S, a, 'apprentice', `Учится ремеслу у ${nameCase(t, 'genitive')}`); }
  }
}
function elope(S, f, m) {
  const gf = S._g.get(f.group), gm = S._g.get(m.group);
  leave(S, f, 'move'); leave(S, m, 'move');
  f.spouse = m.id; m.spouse = f.id; bump(f, m, 0.6); bump(m, f, 0.6);
  const eev = note(S, 'marriage', `${f.name} и ${m.name} бегут вместе против воли родни`, (f.x + m.x) / 2, (f.y + m.y) / 2, 0, { who: [f.id, m.id] }).id; f.marryEv = m.marryEv = cite(S, eev);
  matchWedding(S, f, m, eev, true);
  bond(S, f, m, 'love', 'бежали вместе против воли родни', 0.9, false, eev); bond(S, m, f, 'love', 'бежали вместе против воли родни', 0.9, false, eev);
  const ng = createGroup(S, m.ambition >= f.ambition ? m : f, [m.ambition >= f.ambition ? f : m]);
  f.escape = m.escape = true;
  ng.x0 = (f.x + m.x) / 2;
  for (const g of [gf, gm]) if (g && !g.dead) S.hostility[key(g.id, ng.id)] = 0.5;
  const txt = `Бегут вместе: «${gf ? gf.name : '?'}» и «${gm ? gm.name : '?'}» враждуют, свадьбы им не дали`;
  bio(S, f, 'elope', `${txt}. С ${nameCase(m, 'instrumental')} ${f.sex === 'f' ? 'она' : 'он'} основывает свою семью`, eev); bio(S, m, 'elope', `${txt}. С ${nameCase(f, 'instrumental')} основывает свою семью`, eev);
  S.stats.elopes = (S.stats.elopes || 0) + 1;
  log(S, 'elope', `${f.name} из «${gf ? gf.name : '?'}» и ${m.name} из «${gm ? gm.name : '?'}» бегут вместе и уходят жить своим домом`, (f.x + m.x) / 2, (f.y + m.y) / 2, ng.hue, { first: !S.firstElope, why: sent([`между деревнями ${hostWord(S.hostility[key(gf ? gf.id : 0, gm ? gm.id : 0)] || 0)}`, 'вожди не отдают своих людей за врагов', `${f.name} и ${m.name} доверяют друг другу больше, чем своим деревням`]), who: [f.id, m.id], gs: [ng.id] });
  S.firstElope = true;
}

/* ---------- people: kin, families, children, plague, culture ---------- */
function kin(a, b) {
  if (!a || !b || a === b) return false;
  return a.spouse === b.id || a.mother === b.id || a.father === b.id || b.mother === a.id || b.father === a.id || (!!a.mother && a.mother === b.mother) || (!!a.father && a.father === b.father);
}
function popOf(S) { return S.agents.length + (S.kids ? S.kids.length : 0); }
function kidsOf(S, a) { let n = 0; for (const k of S.kids || []) if (k.mo === a.id || k.fa === a.id) n++; return n; }
function cdist(A, B) {
  return (A.faith && B.faith && A.faith !== B.faith ? 0.3 : 0) + ((A.gov || 'chief') !== (B.gov || 'chief') ? 0.2 : 0) + ((A.land || 'common') !== (B.land || 'common') ? 0.15 : 0) + (!!A.coin !== !!B.coin ? 0.1 : 0) + Math.abs(A.norm - B.norm) * 0.5;
}
function families(S) {
  S.kids = S.kids || [];
  const pop = popOf(S), crowd = pop > 650 ? 0.25 : pop > 520 ? 0.6 : 1;
  // marriages
  // a widow or widower keeps a year of mourning before marrying again (Ч4)
  const singles = S.agents.filter(a => !a.spouse && !a.vow && !a.captive && a.age >= 17 && a.age < 52 && S.tick - (a.widowT || -1e9) >= 360);
  const men = singles.filter(a => a.sex === 'm');
  for (const f of singles) {
    if (f.sex !== 'f' || f.spouse || rnd(S) > 0.14 || !men.length) continue;
    let best = null, bv = -9;
    for (let t = 0; t < 10; t++) {
      const m = men[Math.floor(rnd(S) * men.length)];
      if (m.spouse || Math.abs(m.age - f.age) > 14 || kin(m, f)) continue;
      const d = Math.hypot(m.x - f.x, m.y - f.y), gm = S._g.get(m.group), gf = S._g.get(f.group);
      if (m.group !== f.group && d > 320) continue;
      const v = peopleBond(S, f, m) + (m.group && m.group === f.group ? 0.8 : 0) + (f.trust[m.id] || 0) + bondW(f, m) + Math.min(0, bondW(S._a.get(f.father), m), bondW(S._a.get(f.mother), m)) + 0.3 * (m.rep || 0) + 0.02 * m.status + matchPull(S, f, m) + marriageWorth(S, f, m) + meetPull(S, f, m) - d / 600 - (gm && gf && gm !== gf ? cdist(gm, gf) * 0.6 : 0);
      if (v > bv) { bv = v; best = m; }
    }
    if (!best || bv < -0.4) continue;
    const gf0 = S._g.get(f.group), gm0 = S._g.get(best.group), hh = gf0 && gm0 && gf0 !== gm0 ? (S.hostility[key(gf0.id, gm0.id)] || 0) : 0;
    if (hh > 0.55) { if (f.trust[best.id] !== undefined && (f.trust[best.id] || 0) > -0.1 && f.age < 32 && best.age < 36 && f.role !== 'leader' && best.role !== 'leader' && rnd(S) < 0.35) elope(S, f, best); continue; }
    marry(S, f, best);
  }
  // births
  for (const a of S.agents) {
    if (a.sex !== 'f' || !a.spouse || a.age < 17 || a.age > 42) continue;
    if (a.preg || S.tick - (a.lastBirth || -1e9) < 450 - PREGNANCY) continue;
    const h = S._a.get(a.spouse); if (!h) { a.spouse = null; continue; }
    const g = S._g.get(a.group), store = g ? g.treasury / Math.max(1, g.members.length) : 1;
    const fert = clamp((a.wealth + h.wealth * 0.5 + store) / 8, 0.04, 1.6) * (a.wealth < 0.5 && store < 1 ? 0.25 : 1) * (g && g.home ? 1 : 0.55) * crowd * (g && g.sick ? 0.4 : 1);
    // conception: the child is born nine months later, on its own day (births() in 56-event-time.js)
    if (rnd(S) < 0.034 * fert) a.preg = { t: S.tick, due: S.tick + PREGNANCY + Math.floor(rnd(S) * 21) - 10, fa: h.id, lin: linOf(S, h), sex: rnd(S) < 0.5 ? 'f' : 'm' };
  }
  // children: cost, mortality, growing up
  const keep = [];
  for (const k of S.kids) {
    const mo = S._a.get(k.mo), fa = S._a.get(k.fa);
    let carer = mo || fa;
    if (!carer && S.tick % 90 === 0) { const sib = S.agents.find(o => (k.mo && o.mother === k.mo) || (k.fa && o.father === k.fa)); if (sib) { k.mo = sib.id; k.fa = sib.spouse || null; carer = sib; } }
    if (carer) { k.g = carer.group; k.x = carer.x; k.y = carer.y; }
    const g = S._g.get(k.g);
    let hungry = false;
    if (g && g.home && g.treasury > g.members.length * 1.5) g.treasury -= 0.33;
    else if (carer && carer.wealth > 0.5) carer.wealth -= 0.33;
    else if (g && g.treasury > 1) g.treasury -= 0.33;
    else hungry = true;
    const age = (S.tick - k.t) / 360;
    let pd = (age < 1 ? 0.013 : age < 5 ? 0.0035 : 0.0006) * (1 + 1.2 * ((g && g.dirty) || 0)) + (g && g.thirst ? 0.03 : 0) + (hungry ? (age < 5 ? 0.012 : 0.005) : 0) + (!carer ? 0.006 : 0) + (g && g.sick ? 0.04 : 0) + (g && g.home ? 0 : 0.0015);
    if (rnd(S) < pd) { S.stats.childDeaths = (S.stats.childDeaths || 0) + 1; const tx = `Умирает ${k.sex === 'f' ? 'дочь' : 'сын'}${age < 1 ? ' во младенчестве' : `, ${Math.floor(age)} ${pl(Math.floor(age), 'год', 'года', 'лет')}`}${g && g.sick ? ', от мора' : hungry ? ', от голода' : ''}`; if (mo) bio(S, mo, 'childDied', tx); if (fa) bio(S, fa, 'childDied', tx); continue; }
    if (age >= 15) { growUp(S, k, mo, fa, g); continue; }
    keep.push(k);
  }
  S.kids = keep;
}
function marry(S, f, m) {
  f.spouse = m.id; m.spouse = f.id; bump(f, m, 0.5); bump(m, f, 0.5);
  // the wedding is an event: the couple's house, the spurned suitor's grudge and an alliance of villages point to it
  const wev = note(S, 'marriage', `Свадьба: ${f.name} и ${m.name}`, f.x, f.y, (S._g.get(m.group) || {}).hue || 0, { who: [f.id, m.id], gs: [f.group, m.group].filter(Boolean) }).id; f.marryEv = m.marryEv = cite(S, wev);
  weddingFeast(S, f, m, wev);
  matchWedding(S, f, m, wev);
  marriagePayment(S, f, m, wev); // Б2: a bride price or a dowry, by the custom
  meetWedding(S, f, m); // Б5
  bio(S, f, 'marry', `Выходит замуж за ${nameCase(m, 'accusative')}${m.group && m.group !== f.group ? ` из «${groupName(S, m.group)}»` : ''}`, wev); bio(S, m, 'marry', `Женится на ${nameCase(f, 'accusative')}${f.group && f.group !== m.group ? ` из «${groupName(S, f.group)}»` : ''}`, wev);
  S.stats.marriages = (S.stats.marriages || 0) + 1;
  // the one who hoped for her: a spurned suitor turns rival to the groom
  let sp = null, sv = 0.35;
  for (const o of S.agents) if (o !== m && o.sex === 'm' && !o.spouse && o.age >= 17 && o.group === f.group && (o.trust[f.id] || 0) > sv && !kin(o, f)) { sv = o.trust[f.id]; sp = o; }
  if (sp) { bond(S, sp, f, 'love', `любит без ответа: ${f.name} выходит за другого`, 0.5, false, wev); bond(S, sp, m, 'rival', `${fem(m, 'женился', 'вышла')} на ${nameCase(f, 'accusative')}`, 0.6, false, wev); }
  const gf = S._g.get(f.group), gm = S._g.get(m.group);
  if (gf === gm) return;
  // wife moves to husband's side, unless she leads
  if (gm && f.role !== 'leader') join(S, f, gm, m.id);
  else if (gf && m.role !== 'leader') join(S, m, gf, f.id);
  if (!gf || !gm || gf.dead || gm.dead) return;
  const LF = S._a.get(gf.leader), LM = S._a.get(gm.leader);
  const royal = x => x && (x.role === 'leader' || (LF && (x.mother === LF.id || x.father === LF.id)) || (LM && (x.mother === LM.id || x.father === LM.id)));
  const k = key(gf.id, gm.id);
  S.hostility[k] = (S.hostility[k] || 0) * (royal(f) || royal(m) ? 0.4 : 0.85);
  if (LF && LM) { bump(LF, LM, royal(f) || royal(m) ? 0.3 : 0.05); bump(LM, LF, royal(f) || royal(m) ? 0.3 : 0.05); }
  S.kinTies = S.kinTies || {}; S.kinTies[k] = (S.kinTies[k] || 0) + 1;
  { const pa = gf, pb = gm; if (pa && pb && pa.people && pb.people) S.stats[pa.people === pb.people ? 'marPeopleSame' : 'marPeopleDiff'] = (S.stats[pa.people === pb.people ? 'marPeopleSame' : 'marPeopleDiff'] || 0) + 1; }
  if ((royal(f) || royal(m)) && gf.home && gm.home && (S.marLog || {})[k] === undefined || ((royal(f) || royal(m)) && S.tick - ((S.marLog || {})[k] || 0) > 360 * 6)) {
    S.marLog = S.marLog || {}; S.marLog[k] = S.tick;
    const al = allied(S, gf.id, gm.id);
    if (!al && (S.hostility[k] || 0) < 0.5) S.alliances.push({ a: gf.id, b: gm.id, since: S.tick, kin: true });
    const firstM = !S.firstMarriage; S.firstMarriage = true;
    log(S, 'marriage', `${firstM ? 'Первый в мире брачный союз' : 'Брачный союз'}: ${f.name} из «${gf.name}» выходит за ${nameCase(m, 'accusative')} из «${gm.name}»`, (gf.cx + gm.cx) / 2, (gf.cy + gm.cy) / 2, gm.hue, { why: sent([`${royal(f) && f.role !== 'leader' && (f.mother === (LF && LF.id) || f.father === (LF && LF.id)) ? `${f.name} — дочь вождя ${nameCase(LF, 'genitive')}` : royal(m) && m.role !== 'leader' ? `${m.name} — сын вождя ${LM ? nameCase(LM, 'genitive') : ''}` : 'жених или невеста из правящей семьи'}`, 'родство между правящими домами гасит вражду: вожди теперь доверяют друг другу больше', al ? 'союз деревень скреплён кровью' : 'деревни заключают союз', `всего браков между ними: ${S.kinTies[k]}`]), who: [f.id, m.id], gs: [gf.id, gm.id], first: firstM, causes: [wev] });
  }
}
function growUp(S, k, mo, fa, g) {
  const p = mo || fa;
  const a = spawn(S, 'child', { parent: p, mother: mo, father: fa, lin: k.lin, g, x: k.x, y: k.y });
  a.sex = k.sex; a.bornT = k.t; setHome0(S, a, g);
  if (k.riverFishSkill) {
    a.riverFishSkill = k.riverFishSkill;
    a.riverFishSeen = [{ id: k.riverFishHome, yield: 0.36 }];
  }
  // В1: the faith of the parents (the mother's, if they differ) and a devotion near theirs
  { const pf = (mo && mo.faith) || (fa && fa.faith); if (pf) { a.faith = pf; a.piety = clamp(((mo && mo.piety) || 0.5) * 0.5 + ((fa && fa.piety) || 0.5) * 0.5 + gauss(S) * 0.15, 0, 1); } }
  // К1: named after someone the village remembers
  const nm = memoryName(S, a, g); if (nm) { a.name = nm.name; a.namedFor = nm.hero; S.stats.namedFor = (S.stats.namedFor || 0) + 1; }
  const par = [S._a.get(k.mo0 || k.mo), S._a.get(k.fa)].filter(Boolean);
  a.bio = [[k.t, 'born', `Рождается${g ? ` в «${g.name}»` : ' в пути'}${mo || fa ? `, ${a.sex === 'f' ? 'дочь' : 'сын'} ${[mo, fa].filter(Boolean).map(x => nameCase(x, 'genitive')).join(' и ')}` : ''}`]]; a.drama = 1;
  if (nm) bio(S, a, 'named', `${fem(a, 'Назван', 'Названа')} ${nm.why}`, nm.ev);
  if (!mo && !fa) bio(S, a, 'orphan', 'Растёт сиротой: родителей уже нет в живых');
  if (k.plagueOrphan) bio(S, a, 'orphan', 'Родители умерли в мор');
  for (const o of S.agents) if (o !== a && ((a.mother && o.mother === a.mother) || (a.father && o.father === a.father))) { a.trust[o.id] = 0.4; o.trust[a.id] = 0.4; }
  inheritBonds(S, a, par);
  childhoodFriend(S, a);
}
function plagueMonth(S) {
  const sick = S.groups.filter(g => g.sick > 0);
  if (!sick.length) return;
  for (const g of sick) {
    let dead = 0;
    for (const id of g.members.slice()) { const m = S._a.get(id); if (!m) continue; if (rnd(S) < 0.04 * (m.age > 50 ? 1.8 : 1) * (m.energy < 0.4 ? 1.4 : 1)) { removeAgent(S, m, 'plague'); dead++; } }
    for (const n of S.agents) if (!n.group && Math.hypot(n.x - g.cx, n.y - g.cy) < 160 && rnd(S) < 0.03) { removeAgent(S, n, 'plague'); dead++; }
    g.plDead = (g.plDead || 0) + dead; S.plague.dead += dead;
    g.sick--;
    if (g.dead) continue;
    for (const o of S.groups) {
      if (o === g || o.sick > 0 || !o.home || !g.home || (o.immune || 0) > S.tick) continue;
      const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y), link = S.routes[key(o.id, g.id)] || (g.state && g.state === o.state) || allied(S, g.id, o.id);
      if ((d < 260 || link) && rnd(S) < (link ? 0.3 : 0.18) * (d < 260 ? 1 : 0.7)) { o.sick = 3 + Math.floor(rnd(S) * 4); o.plStart = S.tick; o.plPop = o.members.length; o.plDead = 0; S.plague.hit.push(o.id); }
    }
    if (g.sick <= 0) {
      g.immune = S.tick + 360 * 18; g.scarce = S.tick + 360 * 8;
      const share = g.plDead / Math.max(1, g.plPop);
      if (share >= 0.12 && g.members.length) {
        for (const id of g.members) bio(S, S._a.get(id), 'plague', `Переживает мор: в «${g.name}» умерли ${g.plDead} из ${g.plPop}`);
        for (const id of g.members) { const m = S._a.get(id); if (m && m.debt) { m.debt *= 0.4; if (m.bond && m.debt < 8) m.bond = false; } }
        const pev = log(S, 'plagueEnd', `Мор отступает от «${g.name}»: умерли ${g.plDead} из ${g.plPop}`, g.home.x, g.home.y, g.hue, { why: sent([`выжившим не хватает рук: поля стоят, а каждый работник теперь на счету`, 'простые люди требуют больших долей, и вождю приходится уступать', g.members.some(id => (S._a.get(id) || {}).debt) ? 'долги полегчали: многих кредиторов не стало' : '']), gs: [g.id] });
        memPlague(S, g, g.plDead, pev);
      }
    }
  }
  if (!S.groups.some(g => g.sick > 0)) {
    const p = S.plague;
    if (p.dead >= 6) log(S, 'plague', `Мор закончился: за ${yrs(Math.max(1, Math.round((S.tick - p.t) / 360)))} он прошёл через ${p.hit.length} ${pl(p.hit.length, 'деревню', 'деревни', 'деревень')} и унёс ${p.dead} ${pl(p.dead, 'жизнь', 'жизни', 'жизней')}`, undefined, undefined, 0, { why: 'Зараза шла по торговым дорогам и от деревни к соседке. Где умерли многие, выжившие стали дороже: доля вождя падает, долги прощаются.' });
    S.plague = null;
  }
}
function plagueYear(S) {
  if (S.plague) return;
  const pop = popOf(S), nr = Object.keys(S.routes).length;
  const p = 0.008 + 0.035 * clamp((pop - 160) / 320, 0, 1) + 0.01 * Math.min(1, nr / 10);
  if (rnd(S) > p) return;
  const vs = S.groups.filter(g => g.home && g.members.length >= 6 && (g.immune || 0) < S.tick);
  if (!vs.length) return;
  let tot = 0; const w = vs.map(g => { const v = (g.members.length + (g.trades || 0) * 0.2) * (1 + 2 * (g.dirty || 0)); tot += v; return v; });
  let r = rnd(S) * tot, g = vs[0]; for (let i = 0; i < vs.length; i++) { r -= w[i]; if (r <= 0) { g = vs[i]; break; } }
  g.sick = 4 + Math.floor(rnd(S) * 4); g.plStart = S.tick; g.plPop = g.members.length; g.plDead = 0;
  S.plague = { t: S.tick, dead: 0, hit: [g.id], from: g.id };
  S.stats.plagues = (S.stats.plagues || 0) + 1;
  log(S, 'plague', `Мор в «${g.name}»`, g.home.x, g.home.y, 0, { why: sent([`в мире ${pop} ${pl(pop, 'человек', 'человека', 'человек')}: чем теснее живут, тем легче заразе`, nr ? `${nr} ${pl(nr, 'торговая дорога', 'торговые дороги', 'торговых дорог')} разнесут её дальше` : '', `«${g.name}» — ${g.members.length} ${pl(g.members.length, 'человек', 'человека', 'человек')}${g.trades ? ` и ${g.trades} ${pl(g.trades, 'сделка', 'сделки', 'сделок')}` : ''}`]), gs: [g.id] });
}
function roomYear(S) {
  if (!S.own) return;
  for (const g of S.groups) {
    if (!g.home) continue;
    const hx = Math.floor(g.home.x / CS), hy = Math.floor(g.home.y / CS); let free = 0;
    for (let dy = -15; dy <= 15; dy++) for (let dx = -15; dx <= 15; dx++) {
      const x = hx + dx, y = hy + dy; if (x < 0 || y < 0 || x >= N || y >= N || dx * dx + dy * dy > 225) continue;
      const c = y * N + x; if (S.ter[c] === 'w' || S.ter[c] === 'h' || S.ter[c] === 's' || S.own[c] || S.occ[c]) continue; free++;
    }
    g.room = clamp((free - 40) / 160, 0, 1);
    let ps = 0, pn = 0; for (const o of S.groups) if (o !== g && o.home && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 400) { ps += o.pay * o.members.length; pn += o.members.length; }
    g.nbPay = pn ? ps / pn : g.pay;
  }
}
function imNote(S, g) {
  if (!g.imFrom) return;
  const e = S.events[0];
  if (e) { e.text += ` по примеру «${g.imFrom}»`; e.why = (e.why || '') + ` Это подражание, а не изобретение: «${g.imFrom}» рядом, многолюднее или богаче, и в «${g.name}» хотят жить так же.`; }
  g.imFrom = null;
}
function imitP(S, g, has, linkOnly) {
  if (!g.home) return { p: 0, from: null };
  let p = 0, from = null, fv = 0, cn = 0, cy = 0;
  for (const o of S.groups) {
    if (o === g || !o.home || o.dead) continue;
    const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y), link = S.routes[key(o.id, g.id)] || allied(S, o.id, g.id) || g.lord === o.id || (S.kinTies || {})[key(o.id, g.id)];
    if ((d > 380 || linkOnly) && !link) continue;
    cn++;
    if (!has(o)) continue;
    cy++;
    const pr = Math.sqrt(Math.max(0.2, o.members.length / Math.max(1, g.members.length))) * Math.sqrt(Math.max(0.2, (o.pay + 0.5) / (g.pay + 0.5)));
    const v = Math.min(1.6, pr) * (link ? 1.5 : 0.7);
    p += v; if (v > fv) { fv = v; from = o; }
  }
  const conform = cn ? cy / cn : 0;
  return { p: 0.012 * p * (0.6 + conform), from };
}

/* ---------- bonds: named personal ties with a cause and a memory ---------- */
// a.bonds[id] = [kind, tick, strength, why]. Trust stays the everyday feeling; a bond is what people remember and act on.
// kinds: friend, sworn (blood brothers), love, rival, enemy, debt (owes gratitude), mentor, pupil
const BOND_W = { friend: 0.4, sworn: 0.6, love: 0.3, rival: -0.3, enemy: -0.7, debt: 0.35, mentor: 0.25, pupil: 0.15 };
const BOND_DECAY = { friend: 0.997, sworn: 0.999, love: 0.99, rival: 0.995, enemy: 0.9985, debt: 0.997, mentor: 0.998, pupil: 0.998 };
const BOND_MAX = 8;
function bondOf(a, b) { return a && b && a.bonds ? a.bonds[b.id] || null : null; }
// how much a's bond to b pulls a towards b in a decision (negative: against)
// a bond that only names an existing grudge (x[4]) is a record, not an extra push: trust already carries it
function bondW(a, b) { const x = bondOf(a, b); return x && !x[4] ? BOND_W[x[0]] * Math.min(1, x[2] * 1.5) : 0; }
const fem = (a, m, f) => a.sex === 'f' ? f : m;
// ref: id of the event behind the tie (same format as in the chronicle), kept at index 5
function bond(S, a, b, k, why, s, named, ref) {
  if (!a || !b || a === b || !S._a.has(a.id) || !S._a.has(b.id)) return null;
  s = s === undefined ? 0.6 : s;
  const B = a.bonds || (a.bonds = {}), cur = B[b.id];
  if (cur && cur[0] === k) { cur[2] = Math.min(1, cur[2] + s * 0.5); cur[1] = S.tick; if (why) cur[3] = why; if (!named) { cur.length = 4; if (ref) cur[4] = 0, cur[5] = cite(S, ref); } return cur; }
  let said = false;
  if (cur && BOND_W[cur[0]] > 0.3 && BOND_W[k] < 0 && cur[2] > 0.25) {
    said = true;
    // a friend, a blood brother or a benefactor turning into a foe: a betrayal
    bio(S, a, 'betrayed', `${b.name}, ${cur[0] === 'sworn' ? fem(b, 'побратим', 'посестра') : cur[0] === 'debt' ? 'кому был' + fem(a, '', 'а') + ' обязан' + fem(a, '', 'а') : fem(b, 'друг', 'подруга')}, становится врагом: ${why}`);
    S.stats.betrayals = (S.stats.betrayals || 0) + 1;
  }
  if (cur && BOND_W[cur[0]] < 0 && BOND_W[k] > 0.3 && cur[2] > 0.3) bio(S, a, 'reconcile', `Мирится с ${nameCase(b, 'instrumental')}: ${why}`);
  B[b.id] = [k, S.tick, Math.min(1, s), why];
  if (named) B[b.id][4] = 1;
  if (ref) { B[b.id][4] = B[b.id][4] || 0; B[b.id][5] = cite(S, ref); }
  // enmities already have their own line in the chronicle (exile, coup, a kinsman killed); sworn brotherhood and love do not
  if (!said && (k === 'sworn' || k === 'love')) bio(S, a, k, k === 'sworn' ? `Братается с ${nameCase(b, 'instrumental')}: ${why}` : `Любит ${nameCase(b, 'accusative')}: ${why}`);
  bump(a, b, BOND_W[k] * 0.4);
  const ids = Object.keys(B);
  if (ids.length > BOND_MAX) { ids.sort((p, q) => B[p][2] - B[q][2]); delete B[ids[0]]; }
  S.stats.ties = (S.stats.ties || 0) + 1;
  return B[b.id];
}
function bondLabel(a, o, k) {
  return ({ friend: fem(o, 'друг', 'подруга'), sworn: fem(o, 'побратим', 'посестра'), love: 'любовь', rival: fem(o, 'соперник', 'соперница'), enemy: 'враг', debt: fem(a, 'обязан', 'обязана'), mentor: fem(o, 'учитель', 'учительница'), pupil: fem(o, 'ученик', 'ученица') })[k] || k;
}
function bondsMonth(S) {
  for (const a of S.agents) {
    // ties fade unless renewed; ties to the dead are kept only as memory in the chronicle
    if (a.bonds) for (const id in a.bonds) { const x = a.bonds[id]; x[2] *= BOND_DECAY[x[0]] || 0.997; if (x[2] < 0.08 || !S._a.has(+id)) delete a.bonds[id]; }
    // friendship: long mutual trust between neighbours who are not kin
    if (!a.group || a.age < 16 || Math.floor(S.tick / 30) % 3 !== a.id % 3) continue;
    // a grudge against one's own leader that has turned into enmity gets its reason written down
    const g0 = S._g.get(a.group), L0 = g0 && S._a.get(g0.leader);
    if (L0 && L0 !== a && (a.trust[L0.id] || 0) < -0.4 && !(a.bonds && a.bonds[L0.id])) {
      const nepo = g0.members.filter(id => { const m = S._a.get(id); return m && m !== L0 && kin(m, L0); }).length >= 2 && !kin(a, L0);
      const why = g0.take > 0.2 ? `${fem(L0, 'забирает', 'забирает')} себе ${Math.round(g0.take * 100)}% общего` : nepo ? 'раздаёт лучшее своей родне' : a.wealth < 0 ? 'при дележе оставляет голодным' : 'делит общее не по совести';
      bond(S, a, L0, 'rival', why, 0.4, true);
    }
    for (const id in a.trust) {
      // enmity with someone from a hostile village: the reason is the feud between the villages
      if (a.trust[id] < -0.4 && !(a.bonds && a.bonds[id])) {
        const o = S._a.get(+id), go = o && o.group && S._g.get(o.group);
        if (go && go.id !== a.group && (S.hostility[key(a.group, go.id)] || 0) > 0.4) bond(S, a, o, 'rival', `из враждебной «${go.name}»: стычки на промыслах`, 0.35, true);
        continue;
      }
      if (a.trust[id] < 0.45 || (a.bonds && a.bonds[id])) continue;
      const o = S._a.get(+id); if (!o || o.group !== a.group || o.age < 16 || kin(o, a) || (o.trust[a.id] || 0) < 0.45) continue;
      const g = S._g.get(a.group), same = o.job && o.job === a.job;
      const why = same ? `годами работают бок о бок${g ? ` в «${g.name}»` : ''}` : `давние соседи${g ? ` в «${g.name}»` : ''}`;
      bond(S, a, o, 'friend', why, 0.5); bond(S, o, a, 'friend', why, 0.5);
    }
  }
}
// children grow up into their parents' quarrels and friendships, a little weaker
function inheritBonds(S, a, parents) {
  for (const p of parents) {
    if (!p || !p.bonds) continue;
    for (const id in p.bonds) {
      const [k, , s, why, , ref] = p.bonds[id], o = S._a.get(+id); if (!o || o === a || kin(o, a)) continue;
      if (k === 'enemy' && s > 0.3) { a.bonds = a.bonds || {}; if (!a.bonds[id]) a.bonds[id] = ref ? ['enemy', S.tick, s * 0.5, `враг рода: ${why.replace(/меня/g, fem(p, 'отца', 'мать'))}`, 0, cite(S, ref)] : ['enemy', S.tick, s * 0.5, `враг рода: ${why.replace(/меня/g, fem(p, 'отца', 'мать'))}`]; }
      else if ((k === 'friend' || k === 'sworn' || k === 'debt') && s > 0.35 && !(a.bonds && a.bonds[id])) { a.bonds = a.bonds || {}; a.bonds[id] = ['friend', S.tick, s * 0.4, `друг семьи: ${fem(o, 'дружил', 'дружила')} с ${fem(p, 'отцом', 'матерью')}`]; }
    }
  }
}
// sworn brothers: two who fought side by side and won, and already trusted each other
function swornAfterBattle(S, band, place, ev) {
  let made = 0;
  for (let i = 0; i < band.length && made < 2; i++) for (let j = i + 1; j < band.length && made < 2; j++) {
    const a = band[i], b = band[j];
    if (kin(a, b) || bondOf(a, b) || (a.trust[b.id] || 0) < 0.3 || (b.trust[a.id] || 0) < 0.3 || rnd(S) > 0.35) continue;
    const why = `вместе бились у «${place}»`;
    bond(S, a, b, 'sworn', why, 0.7, false, ev); bond(S, b, a, 'sworn', why, 0.7, false, ev); made++;
  }
}
// childhood friends: a peer who grew up in the same village
function childhoodFriend(S, a) {
  if (!a.group) return;
  const g = S._g.get(a.group); if (!g) return;
  const peers = g.members.map(id => S._a.get(id)).filter(o => o && o !== a && !kin(o, a) && Math.abs(o.age - a.age) < 4 && o.age < 30);
  if (!peers.length || rnd(S) > 0.6) return;
  const o = peers[Math.floor(rnd(S) * peers.length)], why = `вместе росли в «${g.name}»`;
  bond(S, a, o, 'friend', why, 0.5); bond(S, o, a, 'friend', why, 0.4);
}
// two who go to sea in one boat
function boatFriends(S, g, fishers) {
  for (let i = 0; i + 1 < fishers.length; i += 2) {
    const a = fishers[i], b = fishers[i + 1];
    if (kin(a, b) || bondOf(a, b) || rnd(S) > 0.04) continue;
    const why = `вместе ходят в море из «${g.name}»`;
    bond(S, a, b, 'friend', why, 0.5); bond(S, b, a, 'friend', why, 0.5);
  }
}
/* ---------- households: a family lives in its own house ---------- */
// A family is a married couple living in the same village with their unmarried children. A widowed parent lives with a
// married child; a grown child who is not married lives with the parents; whoever has nobody keeps a household of their own.
// Each house has an id and an owner; a person has a.house (the house they live in), a.lodger when living in someone else's.
function houseOf(g, id) { if (!g || !id) return null; for (const h of g.houses) if (h.id === id) return h; return null; }
const livingHouses = g => g.houses.filter(h => !h.ruined);
// group members into families: returns Map familyKey -> [members]; the key is the head's id (husband first)
function familiesOf(S, g) {
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean), here = new Set(g.members), head = new Map();
  const coupled = a => a.spouse && here.has(a.spouse);
  for (const a of mem) if (coupled(a)) { const sp = S._a.get(a.spouse); head.set(a.id, a.sex === 'm' ? a.id : sp.id); }
  const kidHead = a => { for (const pid of [a.father, a.mother]) if (pid && here.has(pid)) { const p = S._a.get(pid); if (head.has(p.id)) return head.get(p.id); } return null; };
  // unmarried grown children stay with their parents
  for (const a of mem) if (!head.has(a.id)) { const h = kidHead(a); if (h) head.set(a.id, h); }
  // a widowed parent moves in with a married child
  for (const a of mem) if (!head.has(a.id)) { const c = mem.find(o => (o.mother === a.id || o.father === a.id) && coupled(o)); if (c) head.set(a.id, head.get(c.id)); }
  // a lone parent heads a household with their unmarried children
  for (const a of mem) if (!head.has(a.id)) { head.set(a.id, a.id); for (const o of mem) if ((o.mother === a.id || o.father === a.id) && !head.has(o.id)) head.set(o.id, a.id); }
  const fam = new Map();
  for (const a of mem) { const k = head.get(a.id); if (!fam.has(k)) fam.set(k, []); fam.get(k).push(a); }
  return fam;
}
// the event of a house owner's death, for the heir's chronicle to point at
function ownerDeath(S, g, o) { return note(S, 'death', `Умирает ${o.name}, ${fem(o, 'хозяин', 'хозяйка')} дома в «${g.name}»`, o.x, o.y, g.hue, { who: [o.id], gs: [g.id] }).id; }
function householdsMonth(S) {
  for (const g of S.groups) {
    if (!g.home || g.dead) continue;
    for (const h of g.houses) if (!h.id) h.id = S.nextId++;
    const fam = familiesOf(S, g), live = livingHouses(g);
    // a household of one with no spouse and no children does not set up house: such people live as hands or lodgers in
    // someone else's home (unless they already own one, like a widow who stays)
    const kidsOf1 = new Set((S.kids || []).flatMap(k => [k.mo, k.fa]));
    const ownsHouse = new Set(live.map(h => h.owner));
    const settled = ms => ms.length > 1 || kidsOf1.has(ms[0].id) || ownsHouse.has(ms[0].id);
    g.wantH = [...fam.values()].filter(settled).length;
    // houses whose owner is gone: the widow keeps it, else the eldest child in the village, else it stands empty
    for (const h of live) {
      const ow = h.owner && S._a.get(h.owner);
      if (ow && ow.group === g.id) { h.spouseOf = ow.spouse || null; continue; }
      if (!h.owner) continue;
      const prevOwner = h.owner, o = S._a.get(h.owner), dead = !o, oname = h.oname || 'хозяина';
      const inside = g.members.map(id => S._a.get(id)).filter(m => m && m.house === h.id && !m.lodger);
      const widow = inside.find(m => m.spouse === h.owner || (h.spouseOf && m.id === h.spouseOf));
      const heirs = inside.filter(m => m.mother === h.owner || m.father === h.owner).sort((a, b) => b.age - a.age);
      let next = widow || heirs[0] || inside.sort((a, b) => b.age - a.age)[0], claimed = false;
      // the one who lost this house in a dispute may take it back now that its owner is gone
      const cl = houseClaimant(S, g, h);
      if (cl && cl !== next && cl.id !== h.owner && (!widow || rnd(S) < 0.3)) { next = cl; claimed = true; }
      // only the death of this very owner, and only once: a stale mark from an earlier owner must not be reused
      const ref = dead && h.deathEv && h.deathOwner === h.owner && eventById(S, h.deathEv) ? h.deathEv : null;
      h.deathEv = null; h.deathOwner = null;
      if (next) {
        h.owner = next.id; h.oname = next.name; h.spouseOf = null;
        if (dead && next === widow) bio(S, next, 'inheritHouse', `${fem(next, 'Вдовец', 'Вдова')} остаётся в доме`, ref);
        else if (dead && heirs.includes(next)) {
          const owner = { name: oname, sex: oname === 'хозяина' ? null : next.mother === prevOwner ? 'f' : 'm' };
          bio(S, next, 'inheritHouse', `Наследует дом ${nameCase(owner, 'genitive')}`, ref);
          inheritDispute(S, g, h, next, owner, ref);
        } else if (dead) bio(S, next, 'inheritHouse', 'Наследует освободившийся дом', ref);
        if (claimed) { next.house = h.id; next.lodger = false; }
      } else { h.owner = null; h.oname = null; h.emptyT = S.tick; }
      houseSettled(S, g, h, prevOwner, next, claimed, ref);
    }
    // everyone checks their place: a house that burned or that they left no longer counts
    for (const id of g.members) { const a = S._a.get(id); const h = houseOf(g, a.house); if (!h || h.ruined) { a.house = null; a.lodger = false; } }
    // each family keeps the house its head (or anyone of them) already owns; others take a free house or lodge with kin
    const owned = new Set(live.filter(h => h.owner && S._a.has(h.owner) && S._a.get(h.owner).group === g.id).map(h => h.id));
    const homeless = [], roofless = [];
    for (const [k, ms] of fam) {
      let h = live.find(x => x.owner && ms.some(m => m.id === x.owner));
      if (h) { for (const m of ms) { m.house = h.id; m.lodger = false; } continue; }
      homeless.push([k, ms]);
    }
    for (const [k, ms] of homeless) {
      const H = S._a.get(k);
      let h = settled(ms) ? live.find(x => !owned.has(x.id) && !x.owner && x.forH === H.id) || live.find(x => !owned.has(x.id) && !x.owner) : null;
      if (h) {
        owned.add(h.id); h.owner = H.id; h.oname = H.name; h.emptyT = null;
        const sp = H.spouse && S._a.get(H.spouse); h.spouseOf = sp ? sp.id : null;
        for (const m of ms) { m.house = h.id; m.lodger = false; }
        const wed = H.marryEv && eventById(S, H.marryEv) ? H.marryEv : undefined;
        bio(S, H, 'house', `Получает свой дом в «${g.name}»${sp ? ` и живёт там с ${fem(sp, 'мужем', 'женой')} ${nameCase(sp, 'instrumental')}` : ''}`, sp ? wed : undefined);
        if (sp) bio(S, sp, 'house', `Переезжает с ${fem(H, 'мужем', 'женой')} ${nameCase(H, 'instrumental')} в свой дом в «${g.name}»`, wed);
        continue;
      }
      // no free house: lodge with the husband's parents, else the wife's, else any kin, else wherever there is room
      const kinHome = m => { for (const pid of [m.father, m.mother]) { const p = pid && S._a.get(pid); if (p && p.group === g.id && p.house) return p.house; } return null; };
      const sp = H.spouse && S._a.get(H.spouse);
      let hid = kinHome(H) || (sp && kinHome(sp));
      if (!hid) { const kn = ms.length ? g.members.map(id => S._a.get(id)).find(o => o && o.house && !o.lodger && kin(o, H)) : null; hid = kn ? kn.house : null; }
      if (!hid) { const room = live.map(x => [x, g.members.filter(id => S._a.get(id).house === x.id).length]).sort((p, q) => p[1] - q[1])[0]; hid = room ? room[0].id : null; }
      for (const m of ms) { m.house = hid; m.lodger = !!hid; }
      if (!hid) roofless.push([k, ms]);
    }
    if (roofless.length || g.shelters) sheltersMonth(S, g, roofless); // a lean-to till the house stands
    // a house nobody has lived in for years falls into ruin
    for (const h of live) if (!h.owner && h.emptyT && S.tick - h.emptyT > 360 * 4 && !g.members.some(id => S._a.get(id).house === h.id)) { h.ruined = true; h.rotted = true; h.ruinT = S.tick; h.ruin = 'empty'; h.emptyT = null; }
    yardsMonth(S, g, fam); // Б1: the house fits its family, ages, is mended and rebuilt
  }
}
// call from removeAgent: remember the owner's death so the heir's line can point to it
function houseOwnerDies(S, a) {
  const g = a.group && S._g.get(a.group); if (!g || !g.home) return;
  const h = houseOf(g, a.house); if (h && h.owner === a.id) { h.deathEv = ownerDeath(S, g, a); h.deathOwner = a.id; h.oname = a.name; }
}
// who shares a's house, for the person card
function housemates(S, a) {
  const g = a.group && S._g.get(a.group), h = houseOf(g, a.house); if (!h) return null;
  const with_ = g.members.map(id => S._a.get(id)).filter(o => o && o !== a && o.house === h.id);
  const kids = (S.kids || []).filter(k => with_.concat([a]).some(o => o.id === k.mo || o.id === k.fa)).length;
  const owner = S._a.get(h.owner);
  return { house: h, owner, with: with_, kids };
}
/* ---------- Б8 (Claude): what plan a village keeps and who settles where in it ---------- */
// The shape of a village follows its people and its place (Roberts 1996, *Landscapes of Settlement*; Hamerow 2002):
// a street along a road or a river; a row along the shore where people live by their boats; a cluster round a well and
// a green where one kin holds together; a ring with an open middle where danger is near and cattle is penned at night
// (the Rundling); scattered farmsteads where land is private and the times are quiet. Within it, who lives where is
// social: the ruler's kin by the middle, kin next to kin, newcomers on the edge, people of another folk or faith at their
// own end, fishers by the boats. Б8б supplies the plots; this file keeps the rules for choosing between them.
const PLAN_KIND = {
  street: { word: 'улица', how: 'дворы встают вдоль дороги' },
  shore: { word: 'ряд вдоль берега', how: 'рыбаки ставят дома вдоль берега, у своих лодок' },
  cluster: { word: 'кучевая деревня', how: 'род держится вместе: дворы теснятся вокруг колодца и луга' },
  ring: { word: 'круговая деревня', how: 'опасно и есть скот: дворы встают кругом, скот на ночь загоняют в середину' },
  hamlets: { word: 'хутора', how: 'земля своя и вокруг мирно: семьи ставят дворы порознь, у своих полей' }
};
const QUARTER_WORD = { center: 'у середины деревни, рядом с вождём', kin: 'рядом с родней', edge: 'на краю: пришлые', people: 'на своём конце, среди своего народа', shore: 'у берега, у лодок', any: '' };
function quarterStats(S) { return S.stats.quarter || (S.stats.quarter = { plans: {}, changes: 0, zone: {}, kinDist: [0, 0], randDist: [0, 0] }); }
// how strongly each plan fits the village now, with the reasons
function planScores(S, g) {
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean), n = mem.length || 1, adults = mem.filter(a => a.age >= 16);
  // how much one kin holds the village: the share of adults from its biggest line
  const lines = new Map(); for (const a of adults) { const l = linOf(S, a); if (l) lines.set(l, (lines.get(l) || 0) + 1); }
  const founders = adults.length >= 3 ? Math.max(0, ...lines.values()) / adults.length : 0;
  const shoreNear = g.landing && Math.hypot(g.landing.x - g.home.x, g.landing.y - g.home.y) < 110;
  const riverNear = riverDist(S, g.home.x, g.home.y) < 120, threat = g.threat || 0, herd = (g.goats || 0) / n;
  const sc = {
    street: [0.6 + (riverNear ? 0.3 : 0) + (g.plan && g.plan.toward ? 0.2 : 0) + (g.origin === 'colonists' || g.origin === 'traders' ? 0.4 : 0) + (n >= 40 ? 0.3 : 0), riverNear ? 'вдоль реки' : 'вдоль дороги'],
    shore: [(g.origin === 'fishers' ? 1.6 : 0) + (shoreNear ? 0.8 : -9) + Math.min(1, (g.fboats || 0) / 3), 'деревня живёт морем'],
    cluster: [(founders >= 0.4 ? 1.2 : founders >= 0.25 ? 0.6 : 0) + (g.origin === 'exiles' ? 0.4 : 0) + (g.land !== 'private' ? 0.3 : 0) + (n < 30 ? 0.2 : 0), `${Math.round(founders * 100)} % взрослых — из одного рода`],
    ring: [(threat > 0.5 ? 1.2 : threat > 0.3 ? 0.5 : 0) + (herd >= 0.5 ? 0.8 : herd >= 0.25 ? 0.3 : 0) + (g.origin === 'refugees' ? 0.9 : 0), threat > 0.3 ? 'соседи опасны' : g.origin === 'refugees' ? 'беглецы помнят войну' : 'скота много'],
    hamlets: [g.land === 'private' && threat < 0.2 && n >= 10 ? 1 + (g.room === undefined ? 0.2 : g.room * 0.6) : 0, 'земля поделена, вокруг мирно']
  };
  return sc;
}
function bestPlan(sc, g) {
  let best = null; for (const k of Object.keys(PLAN_KIND)) {
    if (k === 'hamlets' && g.town) continue; // Ж4: a village laid out in streets does not break up into farmsteads
    const v = sc[k][0] + hash01(g.id * 7 + k.length) * 0.05; if (!best || v > best[1]) best = [k, v];
  }
  return best;
}
// the first plan at founding; later the village changes its plan only for a real and lasting reason (three years)
function planYear(S, g) {
  if (!g.home) return;
  const sc = planScores(S, g), [k, v] = bestPlan(sc, g), Q = quarterStats(S);
  if (!g.planType) {
    g.planType = k; g.planSince = S.tick; g.planWhy = sc[k][1]; Q.plans[k] = (Q.plans[k] || 0) + 1;
    note(S, 'plan', `«${g.name}» строится: ${PLAN_KIND[k].word}`, g.home.x, g.home.y, g.hue, { why: sent([PLAN_KIND[k].how, sc[k][1]]), gs: [g.id] });
    return;
  }
  if (k === g.planType || v < sc[g.planType][0] + 1) { g.planNext = null; return; }
  if (!g.planNext || g.planNext.k !== k) { g.planNext = { k, t: S.tick }; return; }
  if (S.tick - g.planNext.t < 360 * 3) return;
  const old = g.planType; g.planType = k; g.planSince = S.tick; g.planWhy = sc[k][1]; g.planNext = null; Q.changes++;
  log(S, 'plan', `«${g.name}» перестраивается: была ${PLAN_KIND[old].word}, новые дворы встают иначе — ${PLAN_KIND[k].word}`, g.home.x, g.home.y, g.hue, { why: sent([PLAN_KIND[k].how, sc[k][1], 'старые дворы стоят, где стояли']), gs: [g.id] });
}
// where a family wants its new yard: returns { zone, anchor (a house id), why }
function quarterFor(S, g, ms, H) {
  const L = S._a.get(g.leader), houseOfA = a => { const h = a && a.group === g.id && houseOf(g, a.house); return h && !h.ruined ? h : null; };
  if (L && ms.some(m => m === L || kin(m, L))) return { zone: 'center', why: QUARTER_WORD.center };
  // kin: the parents' or a sibling's house, else anyone of the same line
  for (const m of ms) {
    for (const pid of [m.father, m.mother]) { const h = houseOfA(S._a.get(pid)); if (h) return { zone: 'kin', anchor: h.id, why: QUARTER_WORD.kin }; }
  }
  for (const m of ms) {
    const sib = g.members.map(id => S._a.get(id)).find(o => o && o !== m && !ms.includes(o) && ((m.father && o.father === m.father) || (m.mother && o.mother === m.mother)) && houseOfA(o));
    if (sib) return { zone: 'kin', anchor: houseOfA(sib).id, why: QUARTER_WORD.kin };
  }
  // another people or faith than most of the village: their own end, by those like them
  const own = peopleOfA(S, H), faithful = H.faith && g.faith && H.faith !== g.faith;
  if ((own && g.people && own !== g.people) || faithful) {
    const like = g.members.map(id => S._a.get(id)).find(o => o && !ms.includes(o) && houseOfA(o) && (faithful ? o.faith === H.faith : peopleOfA(S, o) === own));
    if (like) return { zone: 'people', anchor: houseOfA(like).id, why: QUARTER_WORD.people };
  }
  if (ms.some(m => m.job === 'fish') && g.landing) return { zone: 'shore', why: QUARTER_WORD.shore };
  // newcomers: came in the last five years and have nobody here
  if (H.joined && S.tick - H.joined < 360 * 5 && !(H.home0 && H.home0.g === g.id)) return { zone: 'edge', why: QUARTER_WORD.edge };
  const line = linOf(S, H), sameLine = line && g.members.map(id => S._a.get(id)).find(o => o && !ms.includes(o) && o.lin === line && houseOfA(o));
  if (sameLine) return { zone: 'kin', anchor: houseOfA(sameLine).id, why: QUARTER_WORD.kin };
  return { zone: 'any', why: '' };
}
// The family's quarter ranks the sites available in the current village plan.
function plotChoice(S, g, q, depth) {
  const anchor = q && q.anchor && houseOf(g, q.anchor), Q = quarterStats(S);
  const live = livingHouses(g), cands = plotCandidates(S, g);
  if (!cands.length) return null;
  const dHome = p => Math.hypot(p.x - g.home.x, p.y - g.home.y), nearest = p => live.reduce((m, h) => Math.min(m, dist(h, p)), 1e9);
  const score = p => {
    let v = 0;
    const z = q ? q.zone : 'any';
    if (z === 'center') v -= dHome(p);
    else if (z === 'edge') v += dHome(p) * 0.6;
    else if ((z === 'kin' || z === 'people') && anchor) v -= dist(anchor, p) * 1.2;
    else if (z === 'shore' && g.landing) v -= dist(g.landing, p);
    else v -= dHome(p) * 0.3; // otherwise the next free place from the middle, as before
    const t = g.planType;
    if (t === 'cluster' && live.length) v -= nearest(p) * 0.5;
    else if (t === 'hamlets' && live.length) v += Math.min(60, nearest(p)) * 0.5;
    else if (t === 'shore' && g.landing && z !== 'shore') v -= dist(g.landing, p) * 0.4;
    return v;
  };
  let best = cands[0], bv = score(best); for (const p of cands.slice(1)) { const v = score(p); if (v > bv) { bv = v; best = p; } }
  // for the audit: how close to its kin a family settles, against a place picked blindly from the same list
  if (anchor && q.zone === 'kin') { Q.kinDist[0] += dist(anchor, best); Q.kinDist[1]++; const r = cands[Math.floor(hash01(S.tick + g.id) * cands.length) % cands.length]; Q.randDist[0] += dist(anchor, r); Q.randDist[1]++; }
  return { kind: 'house', ...best, prog: 0, need: BUILD_KINDS.house.need, zone: q ? q.zone : 'any', plotPlan: g.planType || 'street' };
}
// for the observer
function planView(S, g) {
  if (!g || !g.planType) return null;
  return { type: g.planType, word: PLAN_KIND[g.planType].word, how: PLAN_KIND[g.planType].how, why: g.planWhy, since: g.planSince, next: g.planNext ? g.planNext.k : null, town: townView(S, g) };
}
/* ---------- Ж2: what a house is roofed with ---------- */
// An early medieval roof is laid with what is at hand and what the family can afford. Straw comes from the village's own
// fields; a dugout and a yard with no straw are covered with turf. Riven shingles (дранка) and sawn boards (тёс) need
// straight timber from mature forest the village may fell, or a stock of it, and the labour to split and hew it, so they
// are for the well-off: shingles for a yard half again as rich as the middle one, boards for the ruler, the hall and the
// very rich (Hamerow 2002; Zimmermann 1998 on roof materials of early medieval long houses; Rybakov on Novgorod yards).
// A thatch is re-laid about once a generation: the roof is laid anew when the house is mended, rebuilt or put back up
// after a fire, and then the family's wealth and the forest decide again — a richer family covers its house with boards,
// a village that has felled its forest goes back to straw, a house burnt in a raid is covered quickly with straw or turf.
// The roof is a record of the house and of the village's means; it changes nothing else in the world.
const ROOF = Object.freeze({ turf: 'дёрн', thatch: 'солома', shingle: 'дранка', plank: 'тёс' });
const ROOF_RANK = { turf: 0, thatch: 1, shingle: 2, plank: 3 };
const ROOF_LOG = 6;
const ROOF_TIMBER_REACH = 170; // how far the village goes for roof timber, the same reach as for building timber
function roofStats(S) { return S.stats.roof || (S.stats.roof = { laid: 0, relaid: 0, up: 0, down: 0, fire: 0, noTimber: 0 }); }
// straight timber within reach that the village may fell, or a stock of it in the village
function roofTimber(S, g) { return (g.wood || 0) >= 8 || (!!g.home && matureNear(S, g, ROOF_TIMBER_REACH) > 0); }
// what this family would cover its house with now, and why
function roofFor(S, g, h, ms, mid, hurry) {
  const straw = g.fields.length > 0;
  const soft = straw ? 'thatch' : 'turf';
  if (h.kind === 'hut') return { roof: 'turf', why: 'hut' };
  if (h.earth) return { roof: soft, why: straw ? 'earth' : 'noStraw' };
  if (hurry) return { roof: soft, why: 'fire' };
  const wr = ms.length ? hhWealth(ms) / Math.max(1, mid) : 1;
  const ruler = ms.some(m => m.id === g.leader) || h.kind === 'hall';
  const want = ruler || wr >= 3 ? 'plank' : wr >= 1.3 ? 'shingle' : soft;
  if (want === soft) return { roof: soft, why: straw ? 'means' : 'noStraw' };
  if (!roofTimber(S, g)) return { roof: soft, why: 'noTimber' };
  return { roof: want, why: ruler ? 'ruler' : 'wealth' };
}
// lay the roof: when (t), with what, why, and on which occasion (start, build, rebuild, mend, repair)
function layRoof(S, g, h, ms, mid, at, hurry) {
  const R = roofStats(S), was = h.roof, { roof, why } = roofFor(S, g, h, ms, mid, hurry);
  h.roof = roof; h.roofT = S.tick;
  const rec = [S.tick, roof, at, why], L = h.roofs || (h.roofs = []);
  L.push(rec); if (L.length > ROOF_LOG) L.splice(0, L.length - ROOF_LOG);
  if (!was) R.laid++; else R.relaid++;
  if (was && ROOF_RANK[roof] > ROOF_RANK[was]) R.up++;
  if (was && ROOF_RANK[roof] < ROOF_RANK[was]) R.down++;
  if (why === 'fire') R.fire++;
  if (why === 'noTimber') R.noTimber++;
}
// the family that lives in the house, for a roof laid outside the monthly look over the yards
function roofFamily(S, g, h) {
  const fam = familiesOf(S, g), mid = midWealth(fam);
  for (const [, ms] of fam) if (h.owner && ms.some(m => m.id === h.owner)) return { ms, mid };
  return { ms: [], mid };
}
// for the observer: the roof now and how it was laid before
const ROOF_WHY = {
  hut: 'землянку кроют дёрном', earth: 'мазанку кроют соломой', noStraw: 'своих полей нет, соломы взять негде',
  fire: 'после пожара кроют наспех', means: 'на дранку и тёс достатка нет', noTimber: 'строевого леса рядом не осталось',
  ruler: 'двор правителя кроют тёсом', wealth: 'двор богат, кроют деревом'
};
const ROOF_AT = { start: 'крыша', build: 'новый дом', rebuild: 'новый дом на старом дворе', mend: 'перекрыли крышу', repair: 'дом подняли из руин' };
function roofView(h) {
  if (!h || !h.roof) return null;
  return {
    kind: h.roof, word: ROOF[h.roof], since: h.roofT,
    history: (h.roofs || []).map(([t, roof, at, why]) => ({ t, kind: roof, word: ROOF[roof], at, atWord: ROOF_AT[at] || '', why, whyWord: ROOF_WHY[why] || '' }))
  };
}
/* ---------- shelters: lean-tos of the families still without a roof (from householdsMonth) ---------- */
// The first families of a new village, and any family that has no house and nobody to lodge with, sleep in a lean-to of
// poles, branches and turf (шалаш) until their house stands: at the back of the yard they will build on, else at the edge
// of the village. It is pulled down when the family has a roof. (Early medieval settlers' temporary shelters: the
// sunken and post-built huts of the first years at West Stow and Mucking.) A shelter changes where the family sleeps and
// starts its day; it adds no cold or sickness.
const SHELTER = { width: 4, depth: 3 };

function sheltersMonth(S, g, roofless) {
  const list = g.shelters || [];
  const heads = new Map(roofless.map(([k, ms]) => [k, ms]));
  // pulled down when the family has a roof (its own house or a place with kin) or has gone
  const keep = list.filter(sh => heads.has(sh.head));
  const blocked = shelterBlocks(S, g);
  for (const sh of keep) if (blocked(sh)) Object.assign(sh, shelterSpot(S, g, sh.head, keep, blocked) || {}); // a site began over it
  let made = 0;
  for (const [k, ms] of heads) {
    let sh = keep.find(x => x.head === k);
    if (!sh) {
      const at = shelterSpot(S, g, k, keep, blocked); if (!at) continue;
      sh = { id: (S.shelterId = (S.shelterId || 0) + 1), head: k, t: S.tick, ...at };
      keep.push(sh); made++;
    }
    for (const m of ms) m.shelter = sh.id;
  }
  for (const id of g.members) { const a = S._a.get(id); if (a && a.house) a.shelter = null; }
  g.shelters = keep.length ? keep : undefined;
  if (!made) return;
  const Z = shelterStats(S); Z.made += made; Z.most = Math.max(Z.most, keep.length);
  // the chronicle: once, when a village first lives in lean-tos
  if (!g.shelterNote) {
    g.shelterNote = S.tick;
    const p = keep[0], n = keep.length;
    note(S, 'house', `${n > 1 ? `${n} ${pl(n, 'семья', 'семьи', 'семей')}` : 'Семья'} в «${g.name}» ${n > 1 ? 'живут' : 'живёт'} в шалашах, пока ставят дома`, p.x, p.y, g.hue,
      { why: sent(['изба строится месяцами, а спать надо сегодня', 'шалаш из жердей, ветвей и дёрна ставят за день в глубине будущего двора']), gs: [g.id] });
  }
}
function shelterStats(S) { return S.stats.shelters || (S.stats.shelters = { made: 0, most: 0 }); }
// what a lean-to must keep off: houses, yards' buildings, buildings and the site being built
function shelterBlocks(S, g) {
  const taken = fpTaken(S), site = g.site && Number.isFinite(g.site.x) && BUILD_KINDS[g.site.kind] ? buildContours(g.site, 1) : [];
  return sh => { const R = fpRect(sh.x, sh.y, SHELTER.width, SHELTER.depth, sh.angle, 1); return !fpClear(S, [R], { taken }) || site.some(Q => fpOverlap(R, Q)); };
}
// where: behind the house being built for this family; else at the back of a free lot; else on free dry ground at the
// edge of the village. Never on a lot's front, a street or in the water.
function shelterSpot(S, g, head, others, blocked) {
  const dry = siteApproach(S), near = p => others.some(o => o.head !== head && dist(o, p) < 7);
  const ok = p => siteLand(S, p.x, p.y) && !near(p) && !blocked({ ...p }) && dry(g.home, p);
  const behind = (p, back) => { const d = backDir(p), r = { x: p.x + d.x * back, y: p.y + d.y * back, angle: p.angle || 0, why: 'двор' }; return ok(r) ? r : null; };
  const site = g.site && g.site.kind === 'house' && g.site.forH === head ? g.site : null;
  if (site) { const r = behind(site, ((site.footprint?.depth) || 10) / 2 + 9); if (r) return r; }
  const T = g.town;
  if (T && T.streets.length) {
    const taken = fpTakenCached(S);
    const free = T.lots.filter(l => townLotFree(g, l)).sort((a, b) => townRank(a) - townRank(b) || a.id - b.id);
    // families take the lots in turn from the square, one lean-to to a lot
    for (const l of free) {
      const p = townLotSite(S, g, T, l, 10, 10, taken); if (!p) continue;
      const r = behind(p, 5 + 9); if (r) return r;
    }
  }
  for (let ring = 0; ring < 3; ring++) for (let k = 0; k < 12; k++) {
    const a = (k + (head % 12)) / 12 * 2 * Math.PI + ring * 0.26, r = 26 + ring * 10;
    const p = { x: g.home.x + Math.cos(a) * r, y: g.home.y + Math.sin(a) * r, angle: a + Math.PI / 2, why: 'край' };
    if (!(g.town && townLotHit(g, p, 3)) && ok(p)) return p;
  }
  return null;
}
// where a person sleeps and starts the day: the house, else the family's lean-to, else the middle of the village
function roofOf(g, a, h) {
  if (h && !h.ruined) return h;
  const sh = a.shelter && g.shelters?.find(s => s.id === a.shelter);
  return sh || g.home;
}
// for the page: the lean-tos of a village, who sleeps in each and since when
function sheltersView(S, g) {
  return (g?.shelters || []).map(sh => {
    const H = S._a.get(sh.head), people = g.members.map(id => S._a.get(id)).filter(m => m && m.shelter === sh.id);
    return { id: sh.id, x: sh.x, y: sh.y, angle: sh.angle, width: SHELTER.width, depth: SHELTER.depth, since: sh.t, where: sh.why,
      head: H ? H.name : null, headId: sh.head, people: people.map(m => ({ id: m.id, name: m.name, age: Math.floor(m.age) })) };
  });
}
/* ---------- Б1: the yard and the house — a house fits its family, ages, is mended, rebuilt and divided ---------- */
// A house is built for a family: a dugout for the poor and the lone, a cottage for a couple with children, a longhouse with
// the byre under one roof for a big household, a hall for the ruler's family in a big village. A post-built house rots at the
// ground in one or two generations (Hamerow 2002; Wharram Percy): it is mended, and when it is old it is built anew on the
// same yard, a few steps aside, to fit the family as it is then. A family that has grown builds on an extra room. Wealthy
// yards add a store-room, a byre where there is a herd, a wattle fence where land is private. Where the village's custom is
// to share an inheritance, a married child builds in the parents' yard, and the yards of a line stand together.
// Sizes are a width along the street and a depth away from it, in the plan's steps (a cottage is 10 × 10).
const { max: MEND_MAX, gain: MEND_GAIN, before: MEND_BEFORE, grace: ROT_GRACE } = HOUSE_MEND;
const EARTH_LIFE = 20, EXT_MAX = 2, EXT_DEPTH = 4;
const strHash = s => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const houseKind = h => HOUSE_KIND[h.kind] || HOUSE_KIND.house;
const houseWord = h => !h ? '' : h.earth && (h.kind || 'house') === 'house' ? 'мазанка' : houseKind(h).word;
function houseLife(h) { const base = h.earth && (h.kind || 'house') === 'house' ? EARTH_LIFE : houseKind(h).life; return base * (0.75 + 0.5 * hash01(strHash(h.id) ^ (h.gen || 0))); }
function yardStats(S) { return S.stats.yard || (S.stats.yard = { rebuild: 0, collapse: 0, mend: 0, extend: 0, store: 0, barn: 0, fence: 0, hall: 0, inYard: 0, upgrade: 0, downgrade: 0, split: 0 }); }
// the household: its members, the children under 15 who live with them, their wealth
function hhSize(ms, kidsBy) { let n = ms.length; for (const m of ms) n += kidsBy.get(m.id) || 0; return n; }
const hhWealth = ms => ms.reduce((s, m) => s + Math.max(0, m.wealth || 0) + 0.5 * GOAT_VALUE * (m.herd || 0), 0); // Б2: cattle is wealth, though a house is built from what is at hand, not from the herd
// which house this family would build now
// wealth is measured against the village: rich is half again the middle household, poor is under half of it
function kindFor(S, g, ms, kidsBy, mid) {
  const size = hhSize(ms, kidsBy), wr = hhWealth(ms) / Math.max(1, mid);
  if (ms.some(m => m.id === g.leader) && g.members.length >= 20 && wr >= 1.5) return 'hall';
  if (size >= 6 || (size >= 4 && wr >= 1.5) || (size >= 3 && hhHerd(ms) >= 8)) return 'long'; // Б2: a big herd winters under the same roof
  if (size <= 2 && wr < 0.5) return 'hut';
  return 'house';
}
// the middle household's wealth in the village
function midWealth(fam) { const ws = [...fam.values()].map(hhWealth).sort((a, b) => a - b); return ws.length ? ws[Math.floor(ws.length / 2)] : 0; }
// children under 15 by parent (both parents count, a child is counted once in a household through either)
function kidsByParent(S, g) {
  const by = new Map();
  for (const k of S.kids || []) if (k.g === g.id) { const p = k.mo || k.fa; if (p) by.set(p, (by.get(p) || 0) + 1); }
  return by;
}
function setFootprint(h, kind, ext) { const [w, d] = HOUSE_KIND[kind].fp; h.footprint = { width: w, depth: d + (ext || 0) * EXT_DEPTH }; }
// the direction from the street into the yard
function backDir(h) {
  const f = h.frontage || h.entrance; if (!f) return { x: 0, y: 1 };
  const dx = h.x - f.x, dy = h.y - f.y, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l };
}
function shiftPlace(p, d, k) { const o = { ...p, x: p.x + d.x * k, y: p.y + d.y * k }; if (p.entrance) o.entrance = { x: p.entrance.x + d.x * k, y: p.entrance.y + d.y * k }; return o; }
function landOk(S, g, p, r, skip) {
  for (const [dx, dy] of [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]) { const x = p.x + dx * r, y = p.y + dy * r; if (!siteLand(S, x, y) || S.occ[cellAt(x, y)]) return false; }
  for (const h of g.houses) if (h !== skip && dist(h, p) < r + 5) return false;
  return true;
}
/* ---------- the monthly look over the yards (from householdsMonth) ---------- */
function yardsMonth(S, g, fam) {
  const kidsBy = kidsByParent(S, g), live = livingHouses(g), Y = yardStats(S), mid = midWealth(fam);
  if (g.home && (!g.planType || S.tick % 360 < 30)) {
    planYear(S, g); // Б8а: decide which plan the village keeps
    villageLayout(S, g);
    if (g.town) townElder(S, g); // Ж4: who keeps the plan this year
  }
  for (const h of g.houses) {
    if (!h.kind) h.kind = 'house';
    if (h.built === undefined) h.built = S.tick;
    if (h.yard0 === undefined) h.yard0 = h.built;
    if (!h.footprint) setFootprint(h, h.kind, h.ext);
    if (h.due === undefined) h.due = h.built + Math.round(houseLife(h) * 360);
  }
  // who lives in each house, and the house's family
  const famOf = new Map();
  for (const [, ms] of fam) { const h = ms.map(m => houseOf(g, m.house)).find(x => x && !x.ruined && x.owner && ms.some(m => m.id === x.owner)); if (h) famOf.set(h.id, ms); }
  // Ж2: a house that has stood since before roofs were recorded gets the roof its family would lay
  for (const h of live) if (!h.roof) layRoof(S, g, h, famOf.get(h.id) || [], mid, 'start');
  // ruins in a living village do not stand for ever: an empty or fallen house that no family needs is taken apart for
  // its timber after two years (more willingly when timber is short), a burnt one is cleared after a year
  if (!(g.site && g.site.kind === 'repair')) {
    const need = Math.max(0, (g.wantH || 0) - live.length);
    let spare = g.houses.filter(h => h.ruined).length - need;
    for (let i = g.houses.length - 1; i >= 0 && spare > 0; i--) {
      const h = g.houses[i]; if (!h.ruined) continue;
      const age = S.tick - (h.ruinT ?? h.built ?? 0), burnt = h.ruin === 'burnt' || (!h.rotted && h.ruin !== 'empty');
      if (age < (burnt ? 360 : 720)) continue;
      if (!burnt) g.wood = (g.wood || 0) + ({ hut: 0.5, long: 4, hall: 6 }[h.kind] ?? 2.5) * (h.earth ? 0.3 : 1);
      g.houses.splice(i, 1); spare--; Y.salvage = (Y.salvage || 0) + 1;
    }
  }
  g.barns = 0;
  const todo = [];
  let brews = live.filter(h => h.out && h.out.brew).length;
  let hives = live.filter(h => h.out && h.out.hives).length;
  // effects for the people inside: a dugout is cramped and damp; a store-room keeps the family's grain safe
  for (const id of g.members) { const m = S._a.get(id), h = m && houseOf(g, m.house); if (!m) continue; m.hut = !!(h && h.kind === 'hut'); m.store = !!(h && h.out && h.out.store); }
  for (const h of live) {
    const ms = famOf.get(h.id) || [], rot = S.tick > h.due;
    // effects for the people inside: a dugout is cramped and damp; a store-room keeps the family's grain safe
    if (h.kind === 'long' || h.kind === 'hall' || (h.out && h.out.barn)) g.barns++;
    if (rot && !h.rot) h.rot = S.tick;
    if (!rot) h.rot = 0;
    // an old house left unrebuilt falls in
    if (h.rot && S.tick - h.rot > ROT_GRACE * 360) {
      h.ruined = true; h.rotted = true; h.ruinT = S.tick; h.ruin = 'rot'; Y.collapse++;
      const ow = h.owner && S._a.get(h.owner);
      const ev = note(S, 'house', `${ow ? `Обрушается от старости дом ${nameCase(ow, 'genitive')}` : 'Обрушается от старости пустой дом'} в «${g.name}»`, h.x, h.y, g.hue, { why: sent([`дом стоял с ${Math.floor(h.built / 360)} года`, 'новый поставить не успели']), who: ow ? [ow.id] : [], gs: [g.id] });
      for (const m of ms) bio(S, m, 'house', 'Дом обрушился от старости, семья ищет приюта у родни', ev.id);
      continue;
    }
    if (!ms.length || !h.owner || (g.site && g.site.hid === h.id)) continue;
    let want = kindFor(S, g, ms, kidsBy, mid); if (want === 'hall' && live.some(o => o !== h && o.kind === 'hall')) want = 'long';
    const size = hhSize(ms, kidsBy), wr = hhWealth(ms) / Math.max(1, mid);
    if (h.rot) todo.push({ urgent: true, kind: 'rebuild', hid: h.id, hk: want, hall: want === 'hall' && h.kind !== 'hall', wood: HOUSE_KIND[want].wood, need: HOUSE_KIND[want].need });
    else if (want === 'hall' && h.kind !== 'hall' && !live.some(o => o.kind === 'hall')) todo.push({ kind: 'rebuild', hid: h.id, hk: 'hall', hall: true, wood: HOUSE_KIND.hall.wood, need: HOUSE_KIND.hall.need });
    else if (S.tick > h.due - MEND_BEFORE * 360 && (h.mends || 0) < MEND_MAX) todo.push({ kind: 'mend', hid: h.id, wood: 1, need: 18 });
    else if (size > houseKind(h).room && (h.ext || 0) < EXT_MAX && h.kind !== 'hut') todo.push({ kind: 'extend', hid: h.id, wood: 3, need: 30 });
    else if (wr >= 1.5 && !(h.out && h.out.store)) todo.push({ kind: 'yardOut', part: 'store', hid: h.id, ...YARD_OUT.store });
    // Б3а: a wealthy yard in a village of fields with grain to spare sets up a brewhouse, one for every forty people
    else if (wr >= 1.5 && !(h.out && h.out.brew) && g.members.length >= 12 && g.fields.length >= 4 && (g.grain || 0) >= g.members.length && brews < 1 + Math.floor(g.members.length / 40) && ms.some(m => m.sex === 'f' && m.age >= 16)) { todo.push({ kind: 'yardOut', part: 'brew', hid: h.id, ...YARD_OUT.brew }); brews++; }
    // Б3б: log hives by a wealthy yard in a quiet village of fields, one for every twenty-five people
    else if (wr >= 1.2 && !(h.out && h.out.hives) && (g.threat || 0) < 0.3 && g.fields.length >= 3 && hives < 1 + Math.floor(g.members.length / 25)) { todo.push({ kind: 'yardOut', part: 'hives', hid: h.id, ...YARD_OUT.hives }); hives++; }
    else if (hhHerd(ms) >= 4 && h.kind !== 'long' && h.kind !== 'hall' && !(h.out && h.out.barn) && g.barns < (g.goats || 0) / 6) todo.push({ kind: 'yardOut', part: 'barn', hid: h.id, ...YARD_OUT.barn });
    else if (g.land === 'private' && !(h.out && h.out.fence)) todo.push({ kind: 'yardOut', part: 'fence', hid: h.id, ...YARD_OUT.fence });
  }
  g.yardTodo = todo.slice(0, 6);
  // the next new house is for the largest family still without one; under a sharing custom (or by chance where there is
  // none yet) a married child builds in the parents' yard
  let next = null;
  for (const [k, ms] of fam) {
    if (ms.some(m => { const h = houseOf(g, m.house); return h && !h.ruined && !m.lodger && h.owner && ms.some(x => x.id === h.owner); })) continue;
    if (ms.length < 2 && !kidsBy.get(ms[0].id)) continue;
    const s = hhSize(ms, kidsBy); if (!next || s > next.size) next = { head: k, size: s, ms };
  }
  if (next) {
    const H = S._a.get(next.head), custom = (g.customs || {}).inherit;
    let parent = null;
    const sp = H.spouse && S._a.get(H.spouse);
    if (custom !== 'eldest' && (custom === 'share' || hash01(next.head) < 0.5)) for (const pid of [H.father, H.mother, sp && sp.father, sp && sp.mother]) { const p = pid && S._a.get(pid); const ph = p && p.group === g.id && houseOf(g, p.house); if (ph && !ph.ruined && ph.owner === p.id) { parent = ph; break; } }
    g.yardNext = { head: next.head, hk: kindFor(S, g, next.ms, kidsBy, mid), parent: parent ? parent.id : null, q: quarterFor(S, g, next.ms, H) };
  } else g.yardNext = null;
}
/* ---------- choosing the works (from jobs) ---------- */
// a new house for the family next in line: its kind, cost and place
function newHouseSite(S, g) {
  const nx = g.yardNext, cost = k => HOUSE_KIND[k].wood - (k !== 'hut' && g.workshop ? 1 : 0);
  // a family with no roof does not wait for timber for a big house: it gets a cottage now and builds bigger later
  let hk = nx ? nx.hk : 'house';
  if ((hk === 'long' || hk === 'hall') && g.wood < cost(hk)) hk = 'house';
  const K = HOUSE_KIND[hk], wood = cost(hk);
  if (g.wood < wood) return null;
  const parent = nx && nx.parent && houseOf(g, nx.parent);
  let site = parent ? yardSpot(S, g, parent, hk) : null, inYard = !!site;
  if (!site) {
    const p = plotChoice(S, g, nx && nx.q) || houseSpot(S, g); if (!p) return null; // Б8: the family's quarter
    site = p;
    // a longer house reaches back into the yard; if it does not fit, a cottage is built
    const extra = (K.fp[1] - 10) / 2;
    if (extra > 0 && p.frontage) {
      const q = shiftPlace(p, backDir(p), extra); q.entrance = p.entrance;
      if (landOk(S, g, q, K.fp[1] / 2) && plotOk(S, g, q, 6) && !houseForestBlocked(S, g, q, hk)
          && fpClear(S, [fpRect(q.x, q.y, K.fp[0], K.fp[1], q.angle ?? 0, FP_GAP)])) site = q;
      else return { ...p, hk: 'house', wood: HOUSE_KIND.house.wood - (g.workshop ? 1 : 0), need: HOUSE_KIND.house.need, forH: nx && nx.head, zone: nx && nx.q ? nx.q.zone : 'any' };
    }
  }
  return { ...site, kind: 'house', hk, wood, need: K.need, forH: nx && nx.head, inYard, parentH: inYard ? parent.id : undefined, zone: inYard ? 'kin' : nx && nx.q ? nx.q.zone : 'any' };
}
// a place behind the parents' house, sharing its gate to the street
function yardSpot(S, g, ph, hk) {
  const d = backDir(ph), K = HOUSE_KIND[hk], pd = (ph.footprint && ph.footprint.depth) || 10;
  const p = shiftPlace({ x: ph.x, y: ph.y, angle: ph.angle, frontage: ph.frontage }, d, pd / 2 + K.fp[1] / 2 + 4);
  p.entrance = { x: p.x - d.x * (K.fp[1] / 2 + 1), y: p.y - d.y * (K.fp[1] / 2 + 1) };
  if (!plotOk(S, g, p, Math.max(6, K.fp[1] / 2)) || !landOk(S, g, p, K.fp[1] / 2) || houseForestBlocked(S, g, p, hk)) return null;
  if (!fpClear(S, [fpRect(p.x, p.y, K.fp[0], K.fp[1], p.angle ?? 0, FP_GAP)], { skipYard: ph })) return null; // Ф4: in the parents' own yard, clear of their outbuildings
  p.prog = 0; return p;
}
function yardSite(S, g, urgent, season) {
  // an old house is not left to rot while timber for a bigger one is gathered: it is rebuilt as a cottage
  if (urgent) for (const x of g.yardTodo || []) if (x.urgent && x.kind === 'rebuild' && !x.hall && (x.hk === 'long' || x.hk === 'hall') && g.wood < x.wood) Object.assign(x, { hk: 'house', wood: HOUSE_KIND.house.wood, need: HOUSE_KIND.house.need });
  const t = (g.yardTodo || []).find(x => !!x.urgent === urgent && g.wood >= x.wood);
  if (!t || !buildAllowed(S, g, t, season, buildingPhases(t.kind)?.[0][0])) return null;
  const h = houseOf(g, t.hid); if (!h || h.ruined) { g.yardTodo = g.yardTodo.filter(x => x !== t); return null; }
  g.yardTodo = g.yardTodo.filter(x => x !== t);
  const st = { ...t, x: h.x, y: h.y, angle: h.angle, footprint: t.kind === 'rebuild' ? { width: HOUSE_KIND[t.hk].fp[0], depth: HOUSE_KIND[t.hk].fp[1] } : h.footprint, prog: 0 };
  // Ф4: a new house goes a few steps aside on its yard, or where the old one stood; a room or an outbuilding that would
  // run into a neighbour or the water is not built; a house that cannot grow is rebuilt as large as the yard allows
  const taken = fpTaken(S);
  if (st.kind === 'rebuild') {
    // only an old house that must come down is rebuilt smaller; a hall that does not fit is simply not built
    const kinds = [st.hk, ...(st.urgent ? ['house', 'hut'].filter(k => HOUSE_KIND[k].fp[1] * HOUSE_KIND[k].fp[0] < HOUSE_KIND[st.hk].fp[1] * HOUSE_KIND[st.hk].fp[0]) : [])];
    for (const hk of kinds) {
      const p = rebuildPlace(h, hk);
      for (const at of [p, h]) {
        const c = { ...st, hk, nx: at.x, ny: at.y, ne: at.entrance, footprint: { width: HOUSE_KIND[hk].fp[0], depth: HOUSE_KIND[hk].fp[1] } };
        if (hk !== st.hk) Object.assign(c, { hall: false, wood: Math.min(st.wood, HOUSE_KIND[hk].wood), need: HOUSE_KIND[hk].need });
        if (siteClear(S, g, c, taken) && yardKeepsReach(S, g, h, c)) return c;
      }
    }
    return null;
  }
  return siteClear(S, g, st, taken) && yardKeepsReach(S, g, h, st) ? st : null;
}
// m73: a rebuilt or longer house moves its outbuildings deeper into the yard; the work is not begun if the house or one
// of them would then be cut off on foot (a palisade raised since behind the yard, the water)
function yardKeepsReach(S, g, h, st) {
  if (st.kind === 'mend') return true;
  const hyp = { ...h, out: { ...(h.out || {}) } };
  if (st.kind === 'rebuild') {
    if (st.nx !== undefined) Object.assign(hyp, { x: st.nx, y: st.ny, entrance: st.ne || h.entrance });
    Object.assign(hyp, { kind: st.hk, ext: 0 }); setFootprint(hyp, st.hk, 0);
  } else if (st.kind === 'extend') {
    hyp.ext = (h.ext || 0) + 1; setFootprint(hyp, h.kind, hyp.ext);
    const p = shiftPlace(h, backDir(h), EXT_DEPTH / 2); hyp.x = p.x; hyp.y = p.y;
  } else if (st.kind === 'yardOut') hyp.out[st.part] = S.tick;
  const dry = siteApproach(S);
  return dry(g.home, hyp.entrance || hyp) && yardLayout(hyp).out.every(o => dry(g.home, o));
}
// where a rebuilt house stands: a few steps aside from the old one along the street, reaching back as far as it needs
function rebuildPlace(h, hk) {
  const d = backDir(h), gen = (h.gen || 0) + 1, side = { x: -d.y, y: d.x }, k = gen % 2 ? 3 : -3;
  const back = (HOUSE_KIND[hk].fp[1] - ((h.footprint && h.footprint.depth) || 10)) / 2;
  let p = shiftPlace(h, side, k); const door = p.entrance; p = shiftPlace(p, d, back); p.entrance = door;
  return p;
}
// wood the yards wait for: an old house to rebuild, or the ruler's hall
function yardWood(g) { const t = (g.yardTodo || []).find(x => x.urgent || x.hall); return t ? t.wood : 0; }
const YARD_WORKS = new Set(['rebuild', 'mend', 'extend', 'yardOut']);
/* ---------- a work is done (from finishSite) ---------- */
function yardFinish(S, g, st) {
  const Y = yardStats(S);
  if (st.kind === 'house') {
    const h = g.houses[g.houses.length - 1], hk = st.hk || 'house';
    h.kind = hk; h.built = S.tick; h.yard0 = S.tick; h.gen = 0; setFootprint(h, hk, 0);
    h.due = h.built + Math.round(houseLife(h) * 360);
    if (st.forH) h.forH = st.forH;
    // Б8: where in the village the family settled, and for the audit how far that is from the middle
    if (st.zone) { h.zone = st.zone; const Q = quarterStats(S), z = Q.zone[st.zone] || (Q.zone[st.zone] = [0, 0]); z[0]++; z[1] += Math.hypot(h.x - g.home.x, h.y - g.home.y); }
    // for the audit: the family's size and wealth (against the village's middle) at the time the house is built for it
    const H = st.forH && S._a.get(st.forH);
    if (H) { const fam = familiesOf(S, g), ms = fam.get(H.id) || [H], kb = kidsByParent(S, g), b = (Y.byKind ||= {})[hk] || (Y.byKind[hk] = [0, 0, 0]); b[0]++; b[1] += hhSize(ms, kb); b[2] += hhWealth(ms) / Math.max(1, midWealth(fam)); }
    if (st.inYard) { h.parentH = st.parentH; Y.inYard++; }
    { const fam = familiesOf(S, g); layRoof(S, g, h, (st.forH && fam.get(st.forH)) || [], midWealth(fam), 'build'); } // Ж2
    if (H) raising(S, g, H, h);
    return;
  }
  // the same work may still wait in the list made while it was being built
  g.yardTodo = (g.yardTodo || []).filter(t => t.hid !== st.hid);
  const h = houseOf(g, st.hid); if (!h || h.ruined) return;
  const ow = h.owner && S._a.get(h.owner), inside = g.members.map(id => S._a.get(id)).filter(m => m && m.house === h.id);
  if (st.kind === 'rebuild') {
    const old = h.kind, oldBuilt = h.built, gen = (h.gen || 0) + 1, d = backDir(h);
    // the new house stands a few steps aside from the old one, along the street, and reaches back as far as it needs
    let p = st.nx !== undefined ? { x: st.nx, y: st.ny, entrance: st.ne } : rebuildPlace(h, st.hk); // Ф4: chosen when the work began
    if (st.nx === undefined && !landOk(S, g, p, HOUSE_KIND[st.hk].fp[1] / 2, h)) p = h;
    Object.assign(h, { x: p.x, y: p.y, entrance: p.entrance || h.entrance, kind: st.hk, built: S.tick, gen, mends: 0, ext: 0, rot: 0, rotted: false, prevBuilt: oldBuilt, by: ow ? ow.id : h.by, byName: ow ? ow.name : h.byName });
    if (st.hk !== 'house') delete h.earth;
    setFootprint(h, st.hk, 0); h.due = h.built + Math.round(houseLife(h) * 360);
    { const { ms, mid } = roofFamily(S, g, h); layRoof(S, g, h, ms, mid, 'rebuild'); } // Ж2
    Y.rebuild++; const rank = { hut: 0, house: 1, long: 2, hall: 3 };
    if (rank[st.hk] > rank[old]) Y.upgrade++; else if (rank[st.hk] < rank[old]) Y.downgrade++;
    if (st.hall) {
      Y.hall++;
      const ev = log(S, 'milestone', `${ow ? `${ow.name} ставит` : 'Ставят'} зал в «${g.name}»`, h.x, h.y, g.hue, { why: sent([`в деревне ${g.members.length} человек`, ow ? `${fem(ow, 'хозяин', 'хозяйка')} — ${ow.id === g.leader ? fem(ow, 'вождь', 'вождь') : 'из рода вождя'}, богат${fem(ow, '', 'а')}` : '', 'в зале пируют с дружиной, судят и собирают сход в непогоду']), who: ow ? [ow.id] : [], gs: [g.id] });
      for (const m of inside) bio(S, m, 'house', m === ow ? `Ставит зал на месте старого дома` : 'Семья переезжает в новый зал', ev.id);
      return;
    }
    const word = HOUSE_KIND[st.hk].word, was = old !== st.hk ? ` (был${old === 'hut' ? 'а' : ''} ${HOUSE_KIND[old].word})` : '';
    const ev = note(S, 'house', `${ow ? ow.name : 'Семья'} ставит новый дом — ${word}${was} — на старом дворе в «${g.name}»`, h.x, h.y, g.hue, { why: sent([`старый дом стоял с ${Math.floor(oldBuilt / 360)} года и прогнил`, gen > 1 ? `это ${gen}-й дом на этом дворе` : '']), who: ow ? [ow.id] : [], gs: [g.id] });
    for (const m of inside) bio(S, m, 'house', m === ow ? `Ставит новый дом на месте старого: ${word}` : `Семья перебирается в новый дом: ${word}`, ev.id);
    if (ow) raising(S, g, ow, h, ev.id);
  } else if (st.kind === 'mend') {
    h.mends = (h.mends || 0) + 1; h.due += Math.round(houseLife(h) * MEND_GAIN * 360); Y.mend++;
    { const { ms, mid } = roofFamily(S, g, h); layRoof(S, g, h, ms, mid, 'mend'); } // Ж2: the roof is laid anew
  } else if (st.kind === 'extend') {
    h.ext = (h.ext || 0) + 1; setFootprint(h, h.kind, h.ext);
    const p = shiftPlace(h, backDir(h), EXT_DEPTH / 2); h.x = p.x; h.y = p.y; Y.extend++;
    if (ow) bio(S, ow, 'house', 'Пристраивает к дому прируб: семья выросла');
  } else if (st.kind === 'yardOut') {
    (h.out ||= {})[st.part] = S.tick;
    Y[st.part] = (Y[st.part] || 0) + 1;
    if (ow && st.part !== 'fence') bio(S, ow, 'house', st.part === 'store' ? 'Ставит во дворе клеть для запасов' : st.part === 'brew' ? 'Ставит во дворе пивоварню' : st.part === 'hives' ? 'Ставит у двора колоды-ульи' : 'Ставит во дворе хлев для скота');
  }
}
// Б3а: the house-raising — the family treats those who built the house to beer
function raising(S, g, H, h, ev) {
  const guests = g.members.map(id => S._a.get(id)).filter(m => m && (m.job === 'build' || m.house === h.id || (m.age >= 16 && kin(m, H))));
  if (guests.length >= 3) beerAt(S, g, guests.slice(0, 14), 'raising', H, ev);
}
// a ruin put back up by the village (the repair work): it starts its life again
function yardRepaired(S, h, g) {
  if (g) { const { ms, mid } = roofFamily(S, g, h); layRoof(S, g, h, ms, mid, 'repair', h.ruin === 'burnt' || (!h.rotted && h.ruin !== 'empty')); } // Ж2: after a fire, a quick roof
  h.built = S.tick; h.rot = 0; h.mends = 0;
  if (h.rotted) { h.rotted = false; h.gen = (h.gen || 0) + 1; }
  h.due = h.built + Math.round(houseLife(h) * 360);
}
// the fields of the dead under a sharing custom are split among the children in the village; otherwise the eldest takes them
function fieldHeirs(S, g, a) {
  const kids = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && (m.mother === a.id || m.father === a.id)).sort((x, y) => y.age - x.age);
  if ((g.customs || {}).inherit !== 'share' || kids.length < 2) return kids.length ? [kids[0]] : [];
  return kids.filter(m => m.age >= 16).length >= 2 ? kids.filter(m => m.age >= 16) : [kids[0]];
}
// for the drawing: where the outbuildings stand and where the fence runs. The house's width runs along the street, its
// depth into the yard; the store-room and the byre stand in a row behind the house, the brewhouse behind them; the fence
// closes the yard from the street line to behind the last building. All points are on the island's plan.
function yardLayout(h) {
  if (!h) return null;
  const d = backDir(h), s = { x: -d.y, y: d.x }, W = (h.footprint && h.footprint.width) || 10, D = (h.footprint && h.footprint.depth) || 10;
  const at = (side, back) => ({ x: h.x + s.x * side + d.x * back, y: h.y + s.y * side + d.y * back });
  const angle = h.angle !== undefined ? h.angle : Math.atan2(s.y, s.x), out = [], has = (h.out || {});
  let back = D / 2 + 5;
  if (has.store) out.push({ kind: 'store', word: YARD_OUT.store.word, ...at(has.barn ? -4 : 0, back), width: BUILD_KINDS.store.fp[0], depth: BUILD_KINDS.store.fp[1], angle });
  if (has.barn) out.push({ kind: 'barn', word: YARD_OUT.barn.word, ...at(has.store ? 4 : 0, back), width: BUILD_KINDS.barn.fp[0], depth: BUILD_KINDS.barn.fp[1], angle });
  if (has.store || has.barn) back += 8;
  if (has.brew) { out.push({ kind: 'brew', word: YARD_OUT.brew.word, ...at(0, back), width: BUILD_KINDS.brew.fp[0], depth: BUILD_KINDS.brew.fp[1], angle }); back += 8; }
  const half = Math.min(9, W / 2 + 3.5), front = -D / 2 - 3, rear = Math.max(back - 2, D / 2 + 8);
  const fence = has.fence ? [at(-half, front), at(half, front), at(half, rear), at(-half, rear)] : null;
  // the gate: the middle of the street side of the fence
  return { out, fence, gate: fence ? at(0, front) : null };
}
// for the observer: what the yard is and how long the family has lived on it
function yardView(S, g, h) {
  if (!h) return null;
  const by = h.by && (S._a.get(h.by) || (S.legends || []).find(p => p.id === h.by));
  return {
    kind: h.kind || 'house', word: houseWord(h), built: h.built, yard0: h.yard0 !== undefined ? h.yard0 : h.built, gen: h.gen || 0,
    rot: !!h.rot, worn: S.tick > (h.due || 0) - 5 * 360, ext: h.ext || 0, out: Object.keys(h.out || {}).map(k => YARD_OUT[k].word),
    builder: by ? by.name : h.byName || null, parentYard: !!h.parentH, footprint: h.footprint, roof: roofView(h)
  };
}
/* ---------- disputes and customs: a village remembers its cases, and a repeated ruling becomes a custom ---------- */
// g.cases: last rulings [kind, outcome, tick, eventId]; g.customs[kind] = outcome the village now holds to.
// Kinds: 'inherit' (heirs quarrel over a house: 'eldest' or 'share') and 'blood' (a killing: 'revenge' or 'wergild').
const CASE_LABEL = { inherit: { eldest: 'дом старшему', share: 'поделиться с младшими' }, blood: { revenge: 'кровь за кровь', wergild: 'выкуп вместо мести' }, theft: { fine: 'вор возвращает вдвое', ban: 'вору закрыты ворота' } };
function elders(S, g) { return g.members.map(id => S._a.get(id)).filter(m => m && m.age > 55).length / Math.max(1, g.members.length); }
// record a ruling; when the same ruling keeps coming back, it becomes the village's custom
function ruling(S, g, kind, outcome, ev) {
  g.cases = g.cases || []; g.cases.push([kind, outcome, S.tick, ev]); if (g.cases.length > 16) g.cases.shift();
  const cu = (g.customs || {})[kind]; if (cu) { const k = 'under_' + kind + '_' + cu + '_' + outcome; S.stats[k] = (S.stats[k] || 0) + 1; }
  S.stats['case_' + kind + '_' + outcome] = (S.stats['case_' + kind + '_' + outcome] || 0) + 1;
  g.customs = g.customs || {};
  if (g.customs[kind]) return;
  if (kind === 'blood' && outcome === 'revenge') return; // after bloodshed the elders choose the custom themselves (see bloodShed)
  const last = g.cases.filter(c => c[0] === kind).slice(-4), same = last.filter(c => c[1] === outcome);
  if (same.length >= 2 && same.length >= last.length - 1) setCustom(S, g, kind, outcome, same.map(c => c[3]).filter(Boolean), `решали так ${same.length} ${pl(same.length, 'раз', 'раза', 'раз')} из ${last.length}`);
}
function setCustom(S, g, kind, outcome, causes, how) {
  causes = (causes || []).filter(id => eventById(S, id)); // only rulings whose events are still known
  g.customs = g.customs || {}; g.customs[kind] = outcome; S.stats.customs = (S.stats.customs || 0) + 1;
  const L = S._a.get(g.leader);
  g.customEv = g.customEv || {};
  const text = kind === 'blood' && outcome === 'wergild' ? `«${g.name}» вводит обычай виры: за кровь платят, а не мстят` : kind === 'inherit' ? `В «${g.name}» складывается обычай наследства: ${CASE_LABEL.inherit[outcome]}` : `В «${g.name}» складывается обычай: ${CASE_LABEL[kind][outcome]}`;
  const A = L || topBy(adultsOf(S, g), m => m.age, 1)[0]; if (!A) return null;
  const ev = enact(S, g, { kind: 'custom', author: A, against: customLosers(S, g, kind, outcome, causes, A), cause: causes[0] || null, propose: g.gov === 'assembly' ? 'на вече обычай объявляет' : 'обычай объявляет', text,
    why: [how, 'теперь так решают и дальше, пока сход или новый вождь не переменят'], authorLine: `Объявляет обычай «${g.name}»: ${CASE_LABEL[kind][outcome]}`, lostLine: p => `Обычай «${g.name}» — ${CASE_LABEL[kind][outcome]} — против ${fem(p, 'него', 'неё')}`, grudge: 'объявил обычай против меня', extra: { causes: causes.length ? causes : undefined } });
  g.customEv[kind] = cite(S, ev.id);
  return ev;
}
// who loses by a custom: in an inheritance custom the side the cases went against; under blood money those who took
// blood and want it still; under blood for blood an old peacemaker; for theft the thieves
function customLosers(S, g, kind, outcome, causes, A) {
  const out = [];
  for (const id of causes || []) {
    const e = eventById(S, id); if (!e || !e.who) continue;
    let p = null;
    if (kind === 'inherit') p = S._a.get(outcome === 'eldest' ? e.who[1] : e.who[0]);
    else if (kind === 'blood' && outcome === 'wergild' && e.type === 'revenge') p = S._a.get(e.who[0]);
    else if (kind === 'theft') p = S._a.get(e.who[e.who.length - 1]);
    if (p && p !== A && p.group === g.id && !out.includes(p)) out.push(p);
  }
  if (out.length) return out;
  // nobody from the cases is left: whoever the custom works against by their place in the family or their grudge
  const ad = adultsOf(S, g).filter(m => m !== A), sib = (m, older) => ad.some(o => o !== m && ((m.father && o.father === m.father) || (m.mother && o.mother === m.mother)) && (older ? o.age > m.age : o.age < m.age));
  const pick = kind === 'inherit' ? (outcome === 'eldest' ? topBy(ad.filter(m => sib(m, true)), m => m.ambition, 1) : topBy(ad.filter(m => sib(m, false) && !sib(m, true)), m => m.status, 1))
    : kind === 'blood' ? (outcome === 'wergild' ? topBy(ad.filter(m => m.feud && !m.feud.done).concat(ad.filter(m => m.age < 35)), m => m.ambition, 1) : topBy(ad.filter(m => m.age > 45), m => m.coop, 1))
    : topBy(ad, m => outcome === 'ban' ? m.coop : 1 - m.coop, 1);
  return pick.filter(Boolean);
}
// who judges: the leader, or the assembly; returns the ruling the judge leans to without a custom
function judge(S, g, kind) {
  const L = S._a.get(g.leader), assembly = g.gov === 'assembly';
  if (kind === 'inherit') return rnd(S) < (assembly ? 0.6 : 0.15 + 0.5 * ((L && L.norm) || 0.5)) ? 'share' : 'eldest';
  return null;
}
/* heirs quarrel over the house: called from households when the eldest child inherits */
function inheritDispute(S, g, house, heir, owner, deathEv) {
  const sibs = g.members.map(id => S._a.get(id)).filter(m => m && m !== heir && m.age >= 16 && ((heir.mother && m.mother === heir.mother) || (heir.father && m.father === heir.father)));
  if (!sibs.length) return;
  const c = sibs.map(m => [m, m.ambition + (bondW(m, heir) < 0 ? 0.3 : 0) + (m.spouse ? 0.15 : 0)]).sort((p, q) => q[1] - p[1])[0];
  if (c[1] < 0.6 || rnd(S) > 0.6) return;
  const sib = c[0], L = S._a.get(g.leader), custom = (g.customs || {}).inherit;
  const outcome = custom && rnd(S) < 0.85 ? custom : judge(S, g, 'inherit');
  const byCustom = custom === outcome;
  const who = g.gov === 'assembly' ? `вече «${g.name}»` : L && L !== heir && L !== sib ? `вождь ${L.name}` : 'старейшины';
  const ownerName = nameCase(owner, 'genitive');
  let text, why;
  if (outcome === 'eldest') {
    text = `Спор за дом ${ownerName} в «${g.name}»: ${who} ${byCustom ? 'по обычаю ' : ''}отдаёт дом ${fem(heir, 'старшему', 'старшей')}, ${nameCase(heir, 'dative')}`;
    why = sent([`${sib.name} считает, что ${fem(sib, 'имеет', 'имеет')} на дом не меньше прав`, byCustom ? 'так решают здесь давно' : 'судья держится старшинства', `${sib.name} уходит ни с чем и затаивает обиду`]);
    sib.res = clamp(sib.res + 0.3, 0, 1);
  } else {
    const part = Math.max(3, heir.wealth * 0.3); heir.wealth -= part; sib.wealth += part;
    text = `Спор за дом ${ownerName} в «${g.name}»: ${who} ${byCustom ? 'по обычаю ' : ''}велит ${nameCase(heir, 'dative')} поделиться с ${nameCase(sib, 'instrumental')}`;
    why = sent([`дом остаётся старшему, но ${sib.name} получает долю зерна: ${qty(part, 'food')}`, byCustom ? 'так решают здесь давно' : 'судья не хочет ссоры в деревне', 'обида меньше, но и старший недоволен']);
  }
  const ev = log(S, 'case', text, house.x, house.y, g.hue, { why, who: [heir.id, sib.id].concat(L ? [L.id] : []), gs: [g.id], causes: deathEv ? [deathEv] : undefined });
  if (outcome === 'eldest') { bond(S, sib, heir, 'rival', `${fem(heir, 'забрал', 'забрала')} дом ${ownerName} себе`, 0.6, false, ev.id); houseGoal(S, sib, heir, g, house, owner, ev.id); }
  else bond(S, heir, sib, 'rival', `${fem(sib, 'отсудил', 'отсудила')} долю отцовского добра`, 0.3, false, ev.id);
  bio(S, sib, 'dispute', outcome === 'eldest' ? `Спорит с ${nameCase(heir, 'instrumental')} за дом ${ownerName} и проигрывает` : `Спорит с ${nameCase(heir, 'instrumental')} за дом ${ownerName} и получает долю`, ev.id);
  bio(S, heir, 'dispute', outcome === 'eldest' ? `Отстаивает дом ${ownerName} в споре с ${nameCase(sib, 'instrumental')}` : `Отдаёт ${nameCase(sib, 'dative')} долю за дом ${ownerName}`, ev.id);
  ruling(S, g, 'inherit', outcome, ev.id);
}
/* the moment of revenge inside a village: elders and the leader may talk the killer's kin into paying blood money.
   Returns true if the feud is settled and the killing does not happen. */
function bloodOrWergild(S, g, avenger, killer) {
  const L = S._a.get(g.leader), custom = (g.customs || {}).blood === 'wergild';
  const kinK = kinOf(S, killer).filter(o => o.group === g.id);
  // blood money is a bargain: the killer's kin pay what they can, the community adds from the common store
  // (by custom it must); by custom even a token price closes the feud, without one it must be a real price
  const kinPurse = Math.max(0, killer.wealth) + kinK.reduce((s, o) => s + Math.max(0, o.wealth - 2), 0) + GOAT_VALUE * [killer, ...kinK].reduce((s, o) => s + Math.floor(herdOf(o)), 0); // Б2: cattle pays too
  const help = custom || (L && L.coop > 0.5) ? Math.max(0, Math.min(12 - kinPurse, g.treasury * (custom ? 0.5 : 0.25))) : 0;
  const price = Math.min(12, kinPurse + help);
  const vendetta = (g.customs || {}).blood === 'revenge'; // where blood for blood is the custom, taking money is shameful
  const p = price < (custom ? 4 : 7) ? 0 : custom ? 0.8 : vendetta ? 0.05 : clamp(0.2 + 0.4 * elders(S, g) + 0.25 * ((L && L.coop) || 0.4) - 0.15 * avenger.ambition, 0, 0.6);
  const pr = g.cult && g.cult.pride; // К3: a people proud of peace takes blood money more readily, one proud of honour less
  if (rnd(S) > clamp(p + (pr === 'peace' ? 0.15 : pr === 'honor' ? -0.15 : 0), 0, 0.95)) return false;
  // pay: the killer first, then the kin
  let due = price; const take = (o, cap) => { const x = Math.min(due, Math.max(0, cap)); o.wealth -= x; due -= x; };
  take(killer, killer.wealth); for (const o of kinK) if (due > 0) take(o, o.wealth - 2);
  due = herdWergild(S, [killer, ...kinK], avenger, due);
  const common = Math.min(due, help); g.treasury -= common; due -= common;
  avenger.wealth += price - due;
  const f = avenger.feud, src = f.ev;
  f.done = S.tick; f.settled = true; f.out = 'settled';
  const text = `${killer.name} платит виру за ${feudVictim(f)}: ${avenger.name} принимает выкуп и не мстит`;
  const why = sent([`${avenger.name} ${yrs(Math.max(1, Math.round((S.tick - f.t) / 360)))} ${fem(avenger, 'ждал', 'ждала')} мести за ${feudKin(f)}`, custom ? `в «${g.name}» обычай: за кровь платят` : `старейшины и ${L ? (L.sex === 'f' ? 'вождь ' : 'вождь ') + L.name : 'община'} уговаривают взять выкуп`, `родня ${nameCase(killer, 'genitive')} собирает ${qty(price - due - common, 'food')}`, common >= 1 ? `община добавляет из амбара ${qty(common, 'food')}` : '', 'цепочка мести обрывается, но обида остаётся']);
  const ev = log(S, 'case', text, avenger.x, avenger.y, g.hue, { why, who: [avenger.id, killer.id].concat(L ? [L.id] : []), gs: [g.id], causes: src ? [src] : undefined });
  f.endEv = cite(S, ev.id);
  bio(S, avenger, 'wergild', `Принимает виру за ${feudKin(f)} от ${nameCase(killer, 'genitive')}`, ev.id);
  bio(S, killer, 'wergild', `Платит виру родне ${feudVictim(f, 'genitive')}, чтобы оборвать месть`, ev.id);
  bond(S, avenger, killer, 'rival', `${fem(killer, 'заплатил', 'заплатила')} виру за ${feudKin(f)}`, 0.4, false, ev.id);
  ruling(S, g, 'blood', 'wergild', ev.id);
  return true;
}
// after a revenge killing: a ruling 'revenge'. Two bloody turns force the elders to choose: blood money (it breaks the chain)
// or blood for blood as the custom; the more the old and the leader value peace, the likelier blood money
function bloodShed(S, g, ev) {
  ruling(S, g, 'blood', 'revenge', ev);
  if ((g.customs || {}).blood) return;
  const recent = (g.cases || []).filter(c => c[0] === 'blood' && c[1] === 'revenge' && S.tick - c[2] < 360 * 30);
  if (recent.length < 2) return;
  const L = S._a.get(g.leader), causes = recent.map(c => c[3]).filter(Boolean), span = yrs(Math.max(1, Math.round((S.tick - recent[0][2]) / 360)));
  if (rnd(S) < 0.2 + 0.35 * ((L && L.coop) || 0.4) + 0.5 * elders(S, g))
    setCustom(S, g, 'blood', 'wergild', causes, `за ${span} кровь пролилась ${recent.length} ${pl(recent.length, 'раз', 'раза', 'раз')}, и каждая месть рождает новую; старейшины решают платить, а не мстить`);
  else setCustom(S, g, 'blood', 'revenge', causes, `за ${span} кровь пролилась ${recent.length} ${pl(recent.length, 'раз', 'раза', 'раз')}; в деревне решают, что выкуп — позор, а за кровь платят кровью`);
}
// customs spread the way other institutions do: a village takes up a neighbour's custom (trade, alliance, marriages)
function customsYear(S) {
  for (const g of S.groups) {
    if (!g.home || g.dead || g.members.length < 5) continue;
    for (const kind of ['blood', 'inherit']) {
      if ((g.customs || {})[kind]) continue;
      const im = imitP(S, g, o => !!(o.customs || {})[kind]);
      if (!im.from || rnd(S) > im.p * 6) continue;
      const o = im.from, outcome = o.customs[kind];
      const text = kind === 'blood' ? `«${g.name}» перенимает у «${o.name}» ${outcome === 'wergild' ? 'обычай виры: за кровь платят' : 'обычай мести: кровь за кровь'}` : `«${g.name}» перенимает у «${o.name}» обычай наследства: ${CASE_LABEL.inherit[outcome]}`;
      g.customs = g.customs || {}; g.customs[kind] = outcome; S.stats.customs = (S.stats.customs || 0) + 1; S.stats.customsCopied = (S.stats.customsCopied || 0) + 1;
      const L = S._a.get(g.leader);
      const A = L || topBy(adultsOf(S, g), m => m.age, 1)[0]; if (!A) continue;
      const src = (o.customEv || {})[kind] ? [o.customEv[kind]] : undefined;
      const old = topBy(adultsOf(S, g).filter(m => m !== A), m => m.age, 1);
      const ev = enact(S, g, { kind: 'custom', author: A, against: old, cause: src && src[0] ? src[0] : null, text, propose: 'чужой обычай вводит', extra: { gs: [g.id, o.id] },
        why: [`у «${o.name}» так заведено, и соседи видят, что это работает`, `связи между деревнями: торговля, союз или браки`], authorLine: `Вводит в «${g.name}» обычай, перенятый у «${o.name}»`, lostLine: p => `Старики «${g.name}» не хотят чужого обычая, но их не слушают`, grudge: 'ввёл чужой обычай' });
      g.customEv = g.customEv || {}; g.customEv[kind] = cite(S, ev.id);
    }
  }
}
/* ---------- time and movement within a simulated day ---------- */
const DAY_MINUTES = 24 * 60;
const CELL_METRES = 240;
const METRES_PER_UNIT = CELL_METRES / CS;
const WALK_SPEED = 4000 / 60 / METRES_PER_UNIT;
const LOAD_SPEED = 3000 / 60 / METRES_PER_UNIT;
const LONG_WALK = 24000 / METRES_PER_UNIT;
const CAMP_WALK = WALK_SPEED * 25;
const RETURN_LOAD = new Set(['farm', 'gather', 'wood', 'stone', 'water', 'fish', 'hay']);
const boatMinutes = (a, b) => Math.ceil(moveDistance(b.x - a.x, b.y - a.y) * METRES_PER_UNIT / (5500 / 60));

function daylightHours(tick) {
  const halfDay = 6 - 2 * Math.cos((tick % 360 - 45) * Math.PI / 180);
  return { sunrise: 12 - halfDay, sunset: 12 + halfDay };
}

// The committed world is the one at the start of the displayed day. An
// observed day can be calculated ahead from that same world, including its RNG.
function prepareDay(S) {
  const end = restore(serialize(S)), plans = new Map();
  step(end, plans);
  dayLife(end, plans); // Ж3: errands, meals, visits, evenings and children of the watched day (55-day-life.js)
  preparedDayEnds.set(S, { end, params: JSON.stringify(S.params) });
  return { end, plans };
}

function advanceMinutes(S, elapsed) {
  if (!Number.isSafeInteger(elapsed) || elapsed < 0) throw new RangeError('Expected nonnegative whole minutes');
  const total = S.minute + elapsed;
  for (let days = Math.floor(total / DAY_MINUTES); days > 0; days--) advanceDay(S);
  S.minute = total % DAY_MINUTES;
}

function eventTime(ev) {
  // An untimed event belongs to the midnight at which its day's outcome commits.
  return Number.isInteger(ev.minute) && ev.minute >= 0 && ev.minute < DAY_MINUTES
    ? Math.max(0, ev.t - 1) * DAY_MINUTES + ev.minute
    : ev.t * DAY_MINUTES;
}

function wallBetween(walls, a, b) {
  const from = cellAt(a.x, a.y), to = cellAt(b.x, b.y);
  const cuts = segment => lineCrossing(a, b, segment.a, segment.b) !== null;
  if (walls[from]?.some(cuts) || (from !== to && walls[to]?.some(cuts))) return true;
  const x = to % N - from % N, y = Math.floor(to / N) - Math.floor(from / N);
  return !!(x && y && (walls[from + x]?.some(cuts) || walls[to - x]?.some(cuts)));
}

function cellCenter(c) {
  return { x: (c % N + 0.5) * CS, y: (Math.floor(c / N) + 0.5) * CS };
}

function walkingRoute(S, a, x0, y0, x1, y1) {
  const saved = a._walkRoute;
  const same = saved && saved.x0 === x0 && saved.y0 === y0 && saved.x1 === x1 && saved.y1 === y1;
  if (same && saved.nav === S.navV && saved.wall === S.wallV) return saved.route;

  const c0 = cellAt(x0, y0), c1 = cellAt(x1, y1);
  const costs = navigationCosts(S), walls = wallCells(S);
  const direct = c0 === c1 && !!costs[c0] && S.ter[c0] !== 'w' && !walls[c0];
  let route;
  // A dry same-tile walk is independent of changes to remote tiles.
  if (direct) {
    if (same && saved.direct) {
      saved.nav = S.navV; saved.wall = S.wallV;
      return saved.route;
    }
    const length = moveDistance(x1 - x0, y1 - y0);
    route = { points: [{ x: x0, y: y0 }, { x: x1, y: y1 }],
      distances: [0, length], length, crossings: [], backCrossings: [] };
  } else {
    let shared = S._walkRoutes;
    if (!shared || shared.nav !== S.navV || shared.wall !== S.wallV) {
      shared = S._walkRoutes = { nav: S.navV, wall: S.wallV, routes: new Map() };
    }
    const key = x0 + ',' + y0 + ',' + x1 + ',' + y1;
    route = shared.routes.get(key);
    if (route === undefined) {
      const points = walkPoints(S, { x: x0, y: y0 }, { x: x1, y: y1 });
      route = points && measureWalk(S, points);
      if (shared.routes.size >= 4096) shared.routes.clear();
      shared.routes.set(key, route);
    }
  }
  a._walkRoute = { nav: S.navV, wall: S.wallV, x0, y0, x1, y1, route, direct };
  return route;
}

function positionOnRoute(route, distance, position) {
  const { points, distances, length } = route;
  if (distance <= 0) {
    position.x = points[0].x;
    position.y = points[0].y;
    return;
  }
  if (distance >= length) {
    position.x = points[points.length - 1].x;
    position.y = points[points.length - 1].y;
    return;
  }
  let i = 1;
  while (distances[i] < distance) i++;
  const f = (distance - distances[i - 1]) / (distances[i] - distances[i - 1]);
  position.x = points[i - 1].x + f * (points[i].x - points[i - 1].x);
  position.y = points[i - 1].y + f * (points[i].y - points[i - 1].y);
}

function followRoute(S, a, route, distance, reverse, wear, fordRisk, loaded, purpose, activity, depart, speed) {
  let traveled = distance, safe = true;
  const crossings = reverse ? route.backCrossings : route.crossings;
  for (const f of crossings) {
    if (f >= distance) break;
    const g = S._groupsById[a.group];
    if (g) g.cross = (g.cross || 0) + 1;
    if (rnd(S) >= fordRisk * (loaded ? 3 : 1) * (a.age > 55 ? 1.5 : 1)) continue;
    traveled = f;
    positionOnRoute(route, reverse ? route.length - traveled : traveled, a);
    const minute = depart + Math.ceil(f / speed);
    const light = daylightHours(S.tick);
    const crossing = S.riverPassage;
    const atNight = minute < light.sunrise * 60 || minute >= light.sunset * 60;
    (S._drown || (S._drown = [])).push({ a, crossing, loaded, atNight, activity, minute });
    safe = false;
    break;
  }
  if (safe && !reverse) positionOnRoute(route, Math.min(distance, route.length), a);
  if (wear && traveled > 0) leaveTracks(S, a, route, traveled, reverse, wear, purpose);
  return safe;
}

function walkedNear(a, place, radius) {
  const trip = a._travel;
  if (!trip?.route || !trip.distance) return within(a.x - place.x, a.y - place.y, radius);
  const { points, distances } = trip.route;
  for (let i = 1; i < points.length; i++) {
    const partial = distances[i] >= trip.distance;
    if (distanceToSegment(place, points[i - 1], partial ? a : points[i]) < radius) return true;
    if (partial) return false;
  }
  return false;
}

function planMovement(S, a, tx, ty, trip, shelter, house, light, fordRisk, plans, outing, resting = false) {
  const x = a.x, y = a.y;
  const originX = shelter?.x ?? x, originY = shelter?.y ?? y;
  const route = walkingRoute(S, a, originX, originY, tx, ty);
  const start = Math.ceil(light.sunrise * 60 + a.id % 11 * 2) + (outing?.child?.minutes || 0);
  const finish = Math.floor(light.sunset * 60) - (outing?.child?.minutes || 0);
  const laden = !!(a.haul || a.car);
  const carryBack = !resting && !a.haul && (!!outing || RETURN_LOAD.has(a.job));
  const speed = outing?.child ? FISH_CHILD_SPEED : laden ? LOAD_SPEED : WALK_SPEED;
  const backSpeed = outing?.child ? FISH_CHILD_SPEED : carryBack ? LOAD_SPEED : WALK_SPEED;
  const outMinutes = route ? Math.ceil(route.length / speed) : 0;
  const backMinutes = route && shelter ? Math.ceil(route.length / backSpeed) : 0;
  const local = !!shelter;
  if (local && route && !route.crossings.length && !plans && start + outMinutes + backMinutes <= finish) {
    a._workBlocked = false;
    a.commute = outMinutes + backMinutes;
    a._travel = null;
    const distance = route.length;
    const point = distance ? route.points[route.points.length - 1] : route.points[0];
    a.x = point.x; a.y = point.y;
    if (distance && (S.tick + a.id) % 3 === 0) {
      leaveTracks(S, a, route, distance, false, 3, outing ? 5 : trailPurpose(a, trip), 2);
    }
    return;
  }
  a._workBlocked = !route || (local && start + outMinutes + backMinutes > finish);
  a.commute = local ? (a._workBlocked ? null : outMinutes + backMinutes) : 0;
  a._travel = null;

  let distance = 0;
  // Observe ordinary commutes on one of every three days, staggered by walker.
  // Unusual journeys and wet crossings leave a trace on each day they occur.
  const regular = local && route && !route.crossings.length;
  const wear = regular ? ((S.tick + a.id) % 3 === 0 ? 3 : 0) : a.car ? 7 : a.war ? 3 : 1;
  if (!a._workBlocked) {
    distance = local ? route.length : Math.min(route.length, trip ? LONG_WALK : CAMP_WALK, (finish - start) * speed);
    const purpose = outing ? 5 : trailPurpose(a, trip);
    let safe = true;
    if (local && !route.crossings.length) {
      const point = distance ? route.points[route.points.length - 1] : route.points[0];
      a.x = point.x; a.y = point.y;
      if (wear && distance) leaveTracks(S, a, route, distance, false, wear, purpose, 2);
    } else {
      const activity = outing ? 'riverFish' : trip || (a.haul ? 'delivery' : a.job || 'wander');
      const leave = outing ? Math.min(finish - backMinutes, start + outMinutes + 180) : finish - backMinutes;
      safe = followRoute(S, a, route, distance, false, wear, fordRisk, laden, purpose, activity, start, speed);
      if (safe && local) followRoute(S, a, route, distance, true, wear, fordRisk, carryBack, purpose, activity, leave, backSpeed);
    }
    if (safe && distance === route.length) {
      if (trip === 'relocation') delete a.relocation;
      if (trip === 'escape') delete a.escape;
    }
  } else if (local && navigationCosts(S)[cellAt(originX, originY)]) {
    a.x = originX;
    a.y = originY;
  }

  if (trip) a._travel = { route, distance, arrived: !!route && distance === route.length };
  if (plans) {
    plans.set(a.id, {
      kind: outing ? 'riverFish' : trip || (resting || a._workBlocked ? 'home' : a.haul ? 'delivery' : a.rite && S.tick < a.rite.until ? 'rite' : a.job || 'gather'),
      home: house && !house.ruined ? house.id : null,
      origin: { x: originX, y: originY },
      destination: { x: a.x, y: a.y },
      route: distance > 0 ? { points: route.points, distances: route.distances, length: route.length } : null,
      distance, depart: start, arrive: start + Math.ceil(distance / speed),
      leave: local && distance > 0 ? (outing ? Math.min(finish - backMinutes, start + outMinutes + 180) : finish - backMinutes) : null,
      finish: outing ? Math.min(finish, start + outMinutes + 180 + backMinutes) : finish,
      ...(outing ? { fishing: { spot: outing.spot.id, ...(outing.child ? {
        child: { born: outing.child.k.t, mother: outing.child.k.mo, father: outing.child.k.fa, relation: outing.child.role,
          minutes: outing.child.minutes, approach: { points: outing.child.approach.points, distances: outing.child.approach.distances, length: outing.child.approach.length } }
      } : {}) } } : {}),
      commuteMinutes: a.commute,
      blocked: a._workBlocked
    });
  }
}

function routinePosition(plan, minute, position) {
  if (plan.visits && visitPosition(plan.visits, minute, position)) return;
  if (plan.sea) {
    if (seaBoatPosition(plan.sea, minute, position)) return;
    if (plan.sea.lost && minute >= plan.sea.lossAt) {
      const p = plan.sea.water.at(-1); position.x = p.x; position.y = p.y; return;
    }
    const f = minute <= plan.atPier ? clamp((minute - plan.depart) / Math.max(1, plan.atPier - plan.depart), 0, 1)
      : clamp((plan.finish - minute) / Math.max(1, plan.finish - plan.land), 0, 1);
    positionOnRoute(plan.route, plan.route.length * f, position);
    return;
  }
  if (!plan.route || minute <= plan.depart) {
    position.x = plan.origin.x;
    position.y = plan.origin.y;
    return;
  }
  let progress = Math.min(1, (minute - plan.depart) / (plan.arrive - plan.depart));
  if (plan.leave !== null && minute > plan.leave) {
    progress = Math.max(0, (plan.finish - minute) / (plan.finish - plan.leave));
  }
  positionOnRoute(plan.route, progress * plan.distance, position);
}
/* ---------- Ж3: people live in plain view — the errands, meals, visits and evenings of a watched day ---------- */
// The world decides each day where a person works; this module only fills the hours around that work with what a
// village did in between, so that a watched day looks lived in. A worker whose field is a few minutes away comes home
// to eat at noon; one who works farther off gets his meal brought out by his wife (obed v pole). The youngest woman of a
// household fetches water from the well in the morning and towards evening. Old people sit at the gate of their yard;
// people resting at home go to see their parents, children or brothers and sisters. On the village's own day of the
// month the men meet at the assembly stones in the morning; once a week a village with a bath heats it and the
// households go in turn after work; men drink in the tavern in the evening; in winter the young women spin together.
// Small children stay in the yard, a baby goes everywhere with its mother; children of seven to eleven play together on
// the green, girls go with their mother to the well; from twelve a child works beside the father or the mother.
// At a funeral the mourners walk to the burial ground at the hour of the funeral and come back after it; wedding guests
// come to the feast before sunset. (Ethnography of the Russian and Scandinavian village day: Gromyko 1986 on youth
// gatherings and the bath; Hanawalt 1986 on the medieval peasant household's day; Rybakov on the vecha.)
// Nothing here is part of the world: it is computed only for a watched day (prepareDay), from the day's plans, by hashes
// of the day and the person, without the world's random stream; it leaves no tracks and changes no state.
const LIFE_WORD = {
  home: 'дома', work: 'за работой', walk: 'в пути', meal: 'обедает дома', lunch: 'несёт обед в поле', water: 'по воду',
  kin: 'в гостях у родни', bench: 'сидит у ворот', thing: 'на сходе', bath: 'в бане', tavern: 'в корчме', inn: 'на постоялом дворе',
  spin: 'на посиделках', yard: 'во дворе', play: 'играет с ребятами', carried: 'на руках у матери', beside: 'работает со старшими',
  funeral: 'на похоронах', wedding: 'на свадьбе', feast: 'на празднике'
};
// how one sits or stands at a place: for the drawing
const LIFE_POSE = { kin: 'sit', bench: 'sit', thing: 'stand', bath: 'inside', tavern: 'sit', inn: 'sit', spin: 'sit', meal: 'inside', water: 'stand', lunch: 'sit', play: 'play', yard: 'play' };
const LIFE_TRIPS = new Set(['war', 'caravan', 'scout', 'pilgrim', 'relocation', 'escape', 'riverFish', 'delivery']);
const LIFE_NOON = new Set(['farm', 'wood', 'build', 'stone', 'craft', 'hay', 'gather', 'pray', 'water']);
const LIFE_REACH = 90; // a well, a kin's house or the green farther than this is not an errand of a day

function lifeHash(a, b, c) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35) ^ Math.imul((c | 0) + 0x27d4eb2f, 0x165667b1);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
// a walking route for an errand; routes that wade a river are not taken on an errand
function lifeRoute(S, from, to) {
  let cache = S._lifeRoutes;
  if (!cache || cache.nav !== S.navV || cache.wall !== S.wallV) cache = S._lifeRoutes = { nav: S.navV, wall: S.wallV, routes: new Map() };
  const key = from.x + ',' + from.y + ',' + to.x + ',' + to.y;
  let route = cache.routes.get(key);
  if (route === undefined) {
    const points = walkPoints(S, { x: from.x, y: from.y }, { x: to.x, y: to.y }), m = points && measureWalk(S, points);
    route = m && !m.crossings.length ? { points: m.points, distances: m.distances, length: m.length } : null;
    if (cache.routes.size >= 8192) cache.routes.clear();
    cache.routes.set(key, route);
  }
  return route;
}
const lifeLand = (S, p) => p.x > 4 && p.y > 4 && p.x < 996 && p.y < 996 && !!navigationCosts(S)[cellAt(p.x, p.y)] && S.ter[cellAt(p.x, p.y)] !== 'w';
// a point near a place, on land, the same for the same person and place
function lifeNear(S, p, r, seed) {
  if (!r) return { x: p.x, y: p.y };
  const ang = lifeHash(seed, 11, 0) * Math.PI * 2, d = r * Math.sqrt(lifeHash(seed, 13, 0));
  const q = { x: Math.round((p.x + Math.cos(ang) * d) * 10) / 10, y: Math.round((p.y + Math.sin(ang) * d) * 10) / 10 };
  return lifeLand(S, q) ? q : { x: p.x, y: p.y };
}
// the gate of a yard faces the middle of the village; the yard itself lies behind the house
function lifeGate(S, g, h, out) {
  const c = g.geometry?.center || g.home, dx = c.x - h.x, dy = c.y - h.y, d = Math.hypot(dx, dy);
  const ux = d > 1 ? dx / d : 1, uy = d > 1 ? dy / d : 0, r = out ? 7 : -6;
  const p = { x: Math.round((h.x + ux * r) * 10) / 10, y: Math.round((h.y + uy * r) * 10) / 10 };
  return lifeLand(S, p) ? p : { x: h.x, y: h.y };
}
// the still parts of a plan: at home before leaving, at work, at home after coming back; work a stone's throw from
// the house (the cattle in the yard, the loom) counts as being at home
function lifeStays(plan) {
  if (!plan.route) return [{ from: 0, to: DAY_MINUTES, at: plan.origin, where: 'home' }];
  if (plan.sea) return plan.sea.lost ? [{ from: 0, to: plan.depart, at: plan.origin, where: 'home' }]
    : [{ from: 0, to: plan.depart, at: plan.origin, where: 'home' }, { from: plan.finish, to: DAY_MINUTES, at: plan.origin, where: 'home' }];
  if (plan.leave === null) return [];
  return [{ from: 0, to: plan.depart, at: plan.origin, where: 'home' }, { from: plan.arrive, to: plan.leave, at: plan.destination, where: plan.distance < 15 ? 'home' : 'work' },
    { from: plan.finish, to: DAY_MINUTES, at: plan.origin, where: 'home' }];
}
// put an errand into a plan: be at the place at minute t for `stay` minutes, walking there from wherever the plan has
// the person stand at that hour and back; nothing is added if it does not fit the day or the route is not walkable
function addVisit(S, plan, kind, place, t, stay, where) {
  const stays = plan._stays || (plan._stays = lifeStays(plan));
  for (const s of stays) {
    if (where && s.where !== where) continue;
    const near = Math.hypot(place.x - s.at.x, place.y - s.at.y) < 0.5;
    const route = near ? null : lifeRoute(S, s.at, place);
    if (!near && !route) continue;
    const out = route ? Math.max(1, Math.ceil(route.length / WALK_SPEED)) : 0;
    const go = Math.round(t) - out, end = Math.round(t) + stay + out;
    if (go < s.from || end > s.to || go < 0 || end >= DAY_MINUTES) continue;
    const V = plan.visits || [];
    if (V.some(v => go < v.end + 2 && end > v.go - 2)) return null;
    const v = { kind, place: { x: place.x, y: place.y }, go, at: go + out, back: go + out + stay, end, route, pose: LIFE_POSE[kind] || 'stand' };
    V.push(v); V.sort((x, y) => x.go - y.go); plan.visits = V;
    return v;
  }
  return null;
}
// a child walks along with a grown-up: to the same place at the same time, from the child's own spot in the yard
const copyVisit = (S, plan, v) => addVisit(S, plan, v.kind, v.place, v.at, v.back - v.at, 'home');
const nearestBuild = (g, kind, p, reach) => {
  let best = null, bd = reach;
  for (const b of g.builds || []) if (b.kind === kind && b.state !== 'ruin' && !b.dry && !b.closed) { const d = Math.hypot(b.x - p.x, b.y - p.y); if (d < bd) { bd = d; best = b; } }
  return best;
};

// rites: the hour of the funeral or the feast decides when the mourners and the guests walk
function riteHours(S, plan, a, light) {
  const r = (S.rites || []).find(x => x.g === a.group && x.until > S.tick && Math.hypot(x.x - plan.destination.x, x.y - plan.destination.y) < 16);
  if (!r) return;
  plan.rite = r.kind;
  if (!plan.route || plan.leave === null) return;
  const out = plan.arrive - plan.depart, back = plan.finish - plan.leave;
  const hour = r.kind === 'funeral' ? 11 * 60 + Math.round((lifeHash(r.t, r.g, 1) - 0.5) * 60) : Math.round(light.sunset * 60) - 60;
  const stay = r.kind === 'funeral' ? (S.tick - r.t <= 1 ? 90 : 40) : 240;
  const depart = hour - out - Math.floor(lifeHash(a.id, S.tick, 2) * 8), leave = Math.min(DAY_MINUTES - 1 - back, hour + stay);
  if (depart < 0 || leave <= depart + out) return;
  plan.depart = depart; plan.arrive = depart + out; plan.leave = leave; plan.finish = leave + back;
  plan._stays = null;
}

function dayLife(S, plans) {
  const light = daylightHours(S.tick), season = seasonOf(S.tick, S.climate), winter = season === 0;
  const kind = S.weather?.kind, wet = kind === 'rain' || kind === 'storm';
  const rise = Math.ceil(light.sunrise * 60), set = Math.floor(light.sunset * 60), day = S.tick;
  const kidsBy = new Map();
  for (let i = 0; i < (S.kids || []).length; i++) { const k = S.kids[i]; if (k.g == null) continue; (kidsBy.get(k.g) || kidsBy.set(k.g, []).get(k.g)).push(k); }
  const ord = new Map();
  for (const g of S.groups) {
    if (g.dead || !g.home) continue;
    const people = [], byId = new Map();
    for (const id of g.members) {
      const a = S._a.get(id), plan = a && plans.get(id);
      if (!plan) continue;
      if (plan.kind === 'rite') { riteHours(S, plan, a, light); continue; }
      if (LIFE_TRIPS.has(plan.kind) || (plan.route && plan.leave === null)) continue;
      const P = { a, plan, house: houseOf(g, a.house) };
      people.push(P); byId.set(id, P);
    }
    const homeOf = P => P.house && !P.house.ruined ? P.house : null;
    // the assembly: on the village's own day of the month the men meet at the stones in the morning
    const thing = buildOf(g, 'thing');
    if (thing && monthDay(g) === day % 30) {
      const meet = rise + 150 + Math.round((lifeHash(g.id, day, 3) - 0.5) * 40);
      for (const P of people) if (P.a.sex === 'm' && P.a.age >= 16 && !P.a.captive && !P.a.thrall)
        addVisit(S, P.plan, 'thing', lifeNear(S, thing, 6, P.a.id * 7 + 1), meet + Math.floor(lifeHash(P.a.id, day, 4) * 10), 90);
    }
    // the bath day: once a week, households in turn after work
    const bath = buildOf(g, 'bath'), bathDay = bath && (day + g.id) % 7 === 0;
    const houses = g.houses.filter(h => !h.ruined), slot = new Map(houses.map((h, i) => [h.id, i]));
    if (bathDay) for (const P of people) {
      const h = homeOf(P); if (!h) continue;
      addVisit(S, P.plan, 'bath', lifeNear(S, bath, 4, P.a.id * 7 + 2), set + 20 + (slot.get(h.id) % 8) * 25, 45, 'home');
    }
    // noon: a meal at home, or brought out to the field by the wife or, if she is out at work too, by a child
    const hungry = new Map();
    if (!winter) for (const P of people) {
      const { a, plan } = P;
      if (!plan.route || plan.sea || !LIFE_NOON.has(plan.kind) || plan.distance < 15) continue;
      const out = plan.arrive - plan.depart, noon = 12 * 60 + Math.round((lifeHash(a.id, day, 5) - 0.5) * 40);
      if (out <= 12) { addVisit(S, plan, 'meal', plan.origin, noon, 40, 'work'); continue; }
      const w = a.spouse && byId.get(a.spouse);
      if (out > 45 || lifeHash(a.id, day, 6) >= 0.7) continue;
      const v = w && w.a.sex === 'f' && a.sex === 'm' && addVisit(S, w.plan, 'lunch', lifeNear(S, plan.destination, 3, a.id * 7 + 3), noon, 30, 'home');
      if (!v) hungry.set(a.id, { at: lifeNear(S, plan.destination, 3, a.id * 7 + 3), noon });
    }
    // water: the youngest grown woman of each household goes to the well in the morning and towards evening
    const women = new Map();
    for (const P of people) {
      const h = homeOf(P); if (!h || P.a.sex !== 'f' || P.a.age < 16 || P.a.age >= 60) continue;
      const cur = women.get(h.id); if (!cur || P.a.age < cur.a.age) women.set(h.id, P);
    }
    const water = new Map();
    for (const [hid, P] of women) {
      const h = homeOf(P), well = nearestBuild(g, 'well', h, LIFE_REACH); if (!well) continue;
      const spot = lifeNear(S, well, 5, P.a.id * 7 + 4), u = lifeHash(hid, day, 7);
      const am = addVisit(S, P.plan, 'water', spot, rise + 60 + Math.round(u * 90), 8, 'home') || addVisit(S, P.plan, 'water', spot, rise - 20, 8, 'home');
      const pm = addVisit(S, P.plan, 'water', spot, set - 120 + Math.round(u * 60), 8, 'home') || addVisit(S, P.plan, 'water', spot, P.plan.finish + 15 + Math.round(u * 20), 8, 'home');
      water.set(hid, [am, pm].filter(Boolean));
    }
    // visits to kin: people at home for the day go to see their parents, children, brothers and sisters
    const houseOfPerson = id => { const o = S._a.get(id); return o && o.group === g.id ? houseOf(g, o.house) : null; };
    const children = new Map();
    for (const P of people) for (const p of [P.a.mother, P.a.father]) if (p) (children.get(p) || children.set(p, []).get(p)).push(P.a.id);
    for (const P of people) {
      const { a, plan } = P, h = homeOf(P);
      if (!h || a.age < 16) continue;
      if (lifeHash(a.id, day, 8) >= (wet ? 0.08 : a.age >= 55 ? 0.3 : 0.2)) continue;
      const kin = [];
      for (const id of [a.mother, a.father, ...(children.get(a.id) || [])]) { const k = id && houseOfPerson(id); if (k && !k.ruined && k.id !== h.id) kin.push(k); }
      if (a.mother) for (const o of g.members) { const s = S._a.get(o); if (s && s !== a && s.mother === a.mother) { const k = houseOf(g, s.house); if (k && !k.ruined && k.id !== h.id) kin.push(k); } }
      const uniq = [...new Map(kin.map(k => [k.id, k])).values()].filter(k => Math.hypot(k.x - h.x, k.y - h.y) < LIFE_REACH * 1.5);
      if (!uniq.length) continue;
      const k = uniq[Math.floor(lifeHash(a.id, day, 9) * uniq.length)];
      const t = 14 * 60 + Math.round(lifeHash(a.id, day, 10) * 120);
      addVisit(S, plan, 'kin', lifeGate(S, g, k, true), Math.min(t, set - 90), 60 + Math.round(lifeHash(a.id, day, 11) * 40), 'home');
    }
    // old people sit at the gate in the morning and in the afternoon, when it is warm and dry
    if (!wet && !(winter && kind !== 'clear')) for (const P of people) {
      const { a, plan } = P, h = homeOf(P);
      if (!h || a.age < 55) continue;
      const gate = lifeNear(S, lifeGate(S, g, h, true), 1.5, a.id * 7 + 5), u = lifeHash(a.id, day, 12);
      addVisit(S, plan, 'bench', gate, Math.max(rise + 120, 10 * 60) + Math.round(u * 40), winter ? 45 : 90, 'home');
      addVisit(S, plan, 'bench', gate, Math.min(set - 100, 16 * 60) + Math.round(u * 40), winter ? 40 : 80, 'home');
    }
    // a summer evening: after work people sit out at their gates and talk with the neighbours
    if (!wet && !winter) for (const P of people) {
      const { a, plan } = P, h = homeOf(P);
      if (!h || a.age < 16 || lifeHash(a.id, day, 19) >= 0.3) continue;
      const from = Math.max(set - 30, plan.route && !plan.sea ? plan.finish : set - 30) + 10 + Math.round(lifeHash(a.id, day, 20) * 30);
      addVisit(S, plan, 'bench', lifeNear(S, lifeGate(S, g, h, true), 2, a.id * 7 + 8), from, 40 + Math.round(lifeHash(a.id, day, 21) * 40), 'home');
    }
    // the evening: men in the tavern, young women spinning together in winter
    const tavern = tavernOf(g) || innOf(g);
    if (tavern) for (const P of people) {
      const { a, plan } = P;
      if (a.sex !== 'm' || a.age < 18 || a.age >= 60 || a.captive || a.thrall) continue;
      if (lifeHash(a.id, day, 13) >= (winter ? 0.25 : 0.15)) continue;
      const from = Math.max(set, plan.route ? plan.finish : set) + 30 + Math.round(lifeHash(a.id, day, 14) * 40);
      addVisit(S, plan, tavern.kind === 'inn' ? 'inn' : 'tavern', lifeNear(S, tavern, 6, a.id * 7 + 6), from, 80 + Math.round(lifeHash(a.id, day, 15) * 60), 'home');
    }
    if (houses.length && spinningBee(S, g)) {
      const host = houses[Math.floor(lifeHash(g.id, day, 16) * houses.length)], spot = lifeGate(S, g, host, true);
      for (const P of people) {
        const { a, plan } = P;
        if (a.sex !== 'f' || a.age < 16 || a.age >= 30 || lifeHash(a.id, day, 17) >= 0.7) continue;
        addVisit(S, plan, 'spin', lifeNear(S, spot, 3, a.id * 7 + 7), Math.max(set, plan.route ? plan.finish : set) + 30, 180, 'home');
      }
    }
    // children
    const common = (g.geometry?.common?.kind === 'green' && g.geometry.common) || nearestBuild(g, 'well', g.geometry?.center || g.home, LIFE_REACH) || g.home;
    for (const k of kidsBy.get(g.id) || []) {
      const n = (ord.get(k.mo + ':' + k.t) || 0); ord.set(k.mo + ':' + k.t, n + 1);
      const carer = S._a.get(k.mo) || S._a.get(k.fa); if (!carer) continue;
      const age = (day - k.t) / 360, mother = byId.get(k.mo), father = byId.get(k.fa), parent = mother || father;
      const h = houseOf(g, carer.house), home = roofOf(g, carer, h), seed = (k.mo || 0) * 31 + k.t * 7 + n;
      const yard = lifeNear(S, lifeGate(S, g, home, false), 3, seed);
      const base = { kind: 'yard', home: h ? h.id : null, origin: yard, destination: yard, route: null, distance: 0, depart: 0, arrive: 0, leave: null, finish: DAY_MINUTES,
        kid: { born: k.t, mother: k.mo || null, father: k.fa || null, sex: k.sex, age: Math.floor(age) } };
      const fishing = [k.mo, k.fa].map(id => id && plans.get(id)).find(p => p?.fishing?.child?.born === k.t);
      let plan = base;
      if (fishing) plan = { ...fishing, kind: 'riverFish', with: fishing === plans.get(k.mo) ? k.mo : k.fa, kid: base.kid };
      else if (age < 2 && mother && !mother.plan.sea) plan = { ...mother.plan, visits: mother.plan.visits?.map(v => ({ ...v })), kind: 'carried', with: k.mo, kid: base.kid, _stays: null };
      else if (age >= 12) {
        const elder = (k.sex === 'm' ? father : mother) || parent;
        if (elder && elder.plan.kind !== 'home' && !elder.plan.sea) plan = { ...elder.plan, visits: elder.plan.visits?.filter(v => !['thing', 'tavern', 'inn', 'spin', 'lunch'].includes(v.kind)).map(v => ({ ...v })), kind: 'beside', work: elder.plan.kind, with: elder.a.id, kid: base.kid, _stays: null };
      }
      if (plan === base) {
        if (parent && h) {
          for (const v of parent.plan.visits || []) if (v.kind === 'bath' || (v.kind === 'kin' && age < 7)) copyVisit(S, plan, v);
          if (k.sex === 'f' && age >= 8 && mother) for (const v of water.get(h.id) || []) if (mother.plan.visits?.includes(v)) copyVisit(S, plan, v);
        }
        const worker = age >= 8 && [father, mother].find(p => p && hungry.has(p.a.id));
        if (worker) { const m = hungry.get(worker.a.id); if (addVisit(S, plan, 'lunch', m.at, m.noon, 30)) hungry.delete(worker.a.id); }
        if (age >= 6 && !wet && !(winter && kind === 'storm')) {
          const spot = lifeNear(S, common, (common.radius || 8) * 0.7, seed + 1), u = lifeHash(seed, day, 18);
          const t = (winter ? 11 * 60 + 30 : 10 * 60 + 30) + Math.round(u * 60), stay = winter ? 90 + Math.round(u * 60) : 240 + Math.round(u * 90);
          addVisit(S, plan, 'play', spot, Math.min(t, set - stay - 20), stay);
        }
      }
      delete plan._stays;
      plans.set('kid:' + (k.mo || 0) + ':' + k.t + ':' + n, plan);
    }
    for (const P of people) delete P.plan._stays;
  }
}
// the key of a child's plan in the day's plans, in the order of S.kids (twins are told apart by their order)
function kidPlanKeys(S) {
  const ord = new Map();
  return (S.kids || []).map(k => { const id = (k.mo || 0) + ':' + k.t, n = ord.get(id) || 0; ord.set(id, n + 1); return 'kid:' + id + ':' + n; });
}
// where a person on an errand is at this minute; false if the minute is not within one
function visitPosition(visits, minute, position) {
  for (const v of visits) {
    if (minute <= v.go || minute >= v.end) continue;
    if (!v.route) { position.x = v.place.x; position.y = v.place.y; return true; }
    const f = minute < v.at ? (minute - v.go) / Math.max(1, v.at - v.go) : minute <= v.back ? 1 : (v.end - minute) / Math.max(1, v.end - v.back);
    positionOnRoute(v.route, f * v.route.length, position);
    return true;
  }
  return false;
}
// what the person is doing at this minute: the key of LIFE_WORD
function routineDoing(plan, minute) {
  for (const v of plan.visits || []) if (minute > v.go && minute < v.end) return minute < v.at || minute > v.back ? 'walk' : v.kind;
  const k = plan.kind, carried = k === 'carried';
  const at = carried ? 'carried' : k === 'yard' ? 'yard' : k === 'beside' ? 'beside' : k === 'rite' ? plan.rite || 'feast' : k === 'home' ? 'home' : 'work';
  if (!plan.route) return at;
  if (plan.sea) return minute <= plan.depart || minute >= plan.finish ? 'home' : minute < plan.atPier || minute > plan.land ? 'walk' : 'work';
  if (minute <= plan.depart || (plan.leave !== null && minute >= plan.finish)) return carried ? 'carried' : 'home';
  if (minute < plan.arrive || (plan.leave !== null && minute > plan.leave)) return carried ? 'carried' : 'walk';
  return at;
}
/* River angling is an outing on foot, not a sea voyage. A spot is a
   bank position with its own stock; no agents stand in a river cell to fish. */
const RIVER_FISH_WORD = { pool: 'заводь', mouth: 'устье', riffle: 'перекат' };
const RIVER_FISH_DISTANCE = 165;
const FISH_CHILD_SPEED = 2700 / 60 / METRES_PER_UNIT;

function riverFishInit(S) {
  const spots = [];
  if (!S.river) return spots;
  for (let c = 0; c < N * N; c++) {
    if (S.ter[c] !== 'w') continue;
    const x = c % N, y = c / N | 0;
    const adjacent = [x > 0 ? c - 1 : -1, x < N - 1 ? c + 1 : -1, y > 0 ? c - N : -1, y < N - 1 ? c + N : -1];
    const mouth = adjacent.some(i => S.ter[i] === 's');
    for (const bank of adjacent) {
      if (bank < 0 || !'bgrfm'.includes(S.ter[bank])) continue;
      const point = cellCenter(bank);
      if (spots.some(p => p.id === bank || (p.side === Math.sign(bank % N - x) && dist(p, point) < 55))) continue;
      const water = cellCenter(c), calm = hash01(bank + S.seed * 17);
      const kind = mouth ? 'mouth' : calm < 0.48 ? 'pool' : 'riffle';
      const cap = kind === 'mouth' ? 2.4 : kind === 'pool' ? 1.65 : 0.65;
      spots.push({ id: bank, x: point.x * 0.7 + water.x * 0.3, y: point.y * 0.7 + water.y * 0.3,
        side: Math.sign(bank % N - x), kind, cap, stock: cap });
    }
  }
  return spots;
}

function riverFisherHome(g, a) {
  const h = houseOf(g, a.house);
  return h && !h.ruined ? h : g.home;
}

function fishingRelatives(S) {
  const kinByAdult = new Map(), agents = S._agentsById, groups = S._groupsById;
  for (const k of S.kids) {
    const age = S.tick - k.t;
    if (age < 6 * 360 || age >= 15 * 360) continue;
    const father = agents[k.fa], mother = agents[k.mo], carer = mother || father;
    const g = carer && groups[carer.group];
    if (!g?.home) continue;
    const home = riverFisherHome(g, carer), seen = [];
    const add = a => {
      if (!a || a.group !== g.id || seen.includes(a)) return;
      seen.push(a);
      const adultHome = riverFisherHome(g, a);
      if (adultHome !== home && dist(adultHome, home) > 45) return;
      let list = kinByAdult.get(a.id);
      if (!list) kinByAdult.set(a.id, list = []);
      list.push({ k, home, role: a === father || a === mother ? 'parent' : 'grandparent' });
    };
    // Keep the original parent-and-grandparent iteration order.
    if (father) { add(father); add(agents[father.father]); add(agents[father.mother]); }
    if (mother) { add(mother); add(agents[mother.father]); add(agents[mother.mother]); }
  }
  return kinByAdult;
}

const riverSpotsByHome = new WeakMap();
function nearRiverSpots(spots, home) {
  let cached = riverSpotsByHome.get(home);
  if (!cached || cached.spots !== spots || cached.x !== home.x || cached.y !== home.y) {
    cached = { spots, x: home.x, y: home.y, near: spots.filter(p => dist(p, home) < RIVER_FISH_DISTANCE + 50) };
    riverSpotsByHome.set(home, cached);
  }
  return cached.near;
}

function planRiverFishing(S, light) {
  const spots = S.riverFish ||= riverFishInit(S);
  if (!spots.length) return null;
  for (const p of spots) p.stock += (p.cap - p.stock) * (S.frozen ? 0.005 : 0.022);
  const day = S.tick % 360;
  if (S.frozen || (day >= 90 && day < 150) || S.weather?.kind === 'storm') return null;
  const outings = new Map(), assignedKids = new Set();
  let relatives;
  for (const g of S.groups) {
    if (!g.home || (S.tick + g.id) % 3) continue;
    const near = nearRiverSpots(spots, g.home);
    if (!near.length) continue;
    const familyDay = (S.tick + g.id * 7) % 9 < 4;
    if (familyDay) relatives ||= fishingRelatives(S);
    let best, bestScore = -1;
    for (const id of g.members) {
      const a = S._agentsById[id];
      if (a.age < 15 || a.energy < 0.35 || a.captive || a.role === 'leader' || a.haul || a.car || a.war ||
          a.relocation || a.escape || a.pilgrim || a.scout || (a.rite && S.tick < a.rite.until) ||
          (a.job !== 'gather' && a.job !== 'home' && a.job !== 'fish')) continue;
      // Sea fishers keep their own schedule.
      if (a.job === 'fish' && g.fboats) continue;
      const score = (a.rod > 0 ? 0.3 : 0) + (a.riverFishSkill || 0) * 0.3 +
        hash01(Math.imul(a.id, 31) + Math.imul(S.tick, 131)) +
        (familyDay && relatives.has(a.id) ? 0.4 : 0);
      if (score > bestScore) { best = a; bestScore = score; }
    }
    if (!best) continue;
    const home = riverFisherHome(g, best);
    const memories = best.riverFishSeen || [];
    let child = null;
    if (familyDay) {
      for (const candidate of relatives.get(best.id) || []) {
        if (assignedKids.has(candidate.k)) continue;
        const { x, y } = candidate.home;
        const path = walkingRoute(S, best, x, y, home.x, home.y);
        if (!path || path.crossings.length || path.length > 55) continue;
        child = { ...candidate, approach: path, minutes: Math.ceil(path.length / FISH_CHILD_SPEED) };
        break;
      }
    }
    const candidates = [];
    for (const p of near) {
      const d = dist(home, p);
      if (d > RIVER_FISH_DISTANCE || !reach(S, home.x, home.y, p.x, p.y)) continue;
      const known = memories.find(m => m.id === p.id);
      const estimated = known ? 0.65 * known.yield + 0.35 * (p.cap * 0.25) : p.cap * 0.21;
      const explore = (S.tick + best.id) % 7 < 2;
      const score = (estimated + (explore && !known ? 0.25 : 0)) / (1 + d / 100) +
        hash01(Math.imul(best.id + p.id, 97) + Math.imul(S.tick, 53)) * 0.11 + (child && p.kind === 'pool' ? 0.22 : 0);
      candidates.push({ p, score });
    }
    if (!candidates.length) continue;
    candidates.sort((a, b) => b.score - a.score || a.p.id - b.p.id);
    const minutes = Math.floor((light.sunset - light.sunrise) * 60);
    const found = candidates.find(({ p }) => {
      const route = walkingRoute(S, best, home.x, home.y, p.x, p.y);
      return route && !route.crossings.length && route.length <= RIVER_FISH_DISTANCE * 1.4 &&
        2 * Math.ceil(route.length / FISH_CHILD_SPEED) + 2 * (child?.minutes || 0) + 200 < minutes;
    });
    if (!found) continue;
    if (!(best.rod > 0)) {
      // A straight sapling, twisted fibre and a bone/wood hook are made together.
      // The small wood cost comes from stored timber, with no iron or workshop gate.
      if (g.wood < 0.2) continue;
      g.wood -= 0.2;
      best.rod = 24;
      S.stats.riverRods = (S.stats.riverRods || 0) + 1;
      continue;
    }
    const spot = found.p;
    if (spot.kind !== 'pool') child = null;
    if (child) assignedKids.add(child.k);
    outings.set(best.id, { spot, child, g });
  }
  return outings.size ? outings : null;
}

function finishRiverFishing(S, a, trip, budget) {
  const p = trip.spot, g = trip.g;
  const rate = { pool: 0.14, mouth: 0.2, riffle: 0.075 }[p.kind];
  const luck = 0.55 + 0.75 * hash01(Math.imul(S.tick, 67) + Math.imul(a.id, 211) + p.id * 17);
  const amount = Math.min(p.stock, rate * Math.min(3, budget.work) * (0.12 + 0.88 * p.stock / p.cap) *
    (0.8 + 0.35 * (a.riverFishSkill || 0)) * luck);
  p.stock -= amount;
  a.rod--;
  a.riverFishSkill = Math.min(1, (a.riverFishSkill || 0) + 0.025);
  const seen = a.riverFishSeen ||= [];
  const old = seen.findIndex(m => m.id === p.id);
  const yieldEstimate = old < 0 ? amount : 0.7 * amount + 0.3 * seen[old].yield;
  if (old >= 0) seen.splice(old, 1);
  seen.push({ id: p.id, yield: yieldEstimate });
  if (seen.length > 6) seen.shift();
  if (trip.child) {
    const k = trip.child.k;
    k.riverFishSkill = Math.min(0.6, (k.riverFishSkill || 0) + 0.04);
    k.riverFishHome = p.id;
    S.stats.riverFamilyTrips = (S.stats.riverFamilyTrips || 0) + 1;
    if (trip.child.role === 'grandparent') S.stats.riverGrandparentTrips = (S.stats.riverGrandparentTrips || 0) + 1;
  }
  animalFoodIn(g, amount);
  S.stats.riverTrips = (S.stats.riverTrips || 0) + 1;
  S.stats.riverCatch = (S.stats.riverCatch || 0) + amount;
  S.stats.riverSpotsUsed ||= {};
  S.stats.riverSpotsUsed[p.id] = (S.stats.riverSpotsUsed[p.id] || 0) + 1;
}

function riverFishingView(S) {
  return (S.riverFish || []).map(({ id, x, y, kind, stock, cap }) =>
    ({ id, x, y, kind, label: RIVER_FISH_WORD[kind], stock, cap }));
}

// The observer can project a child along the same outing as the adult, including
// the short approach if they meet at the adult's house instead of living together.
function riverFishingChildPosition(plan, minute, position) {
  const child = plan.fishing?.child;
  if (!child) return false;
  const path = child.approach;
  if (path.length && minute < plan.depart) {
    const f = clamp(1 - (plan.depart - minute) / child.minutes, 0, 1);
    positionOnRoute(path, path.length * f, position);
  } else if (path.length && minute > plan.finish) {
    const f = clamp(1 - (minute - plan.finish) / child.minutes, 0, 1);
    positionOnRoute(path, path.length * f, position);
  } else routinePosition(plan, minute, position);
  return true;
}
/* Л7б: one day, one boat, one crew. The world commits at midnight;
   prepareDay exposes the very same voyage and its timed legs to observers. */
const SEA_RANGE = 10, SEA_WORK = 165, SEA_CAPACITY = 2;

function seaNeighbours(c) {
  return [c % N > 0 ? c - 1 : -1, c % N < N - 1 ? c + 1 : -1,
    c >= N ? c - N : -1, c < N * (N - 1) ? c + N : -1].filter(i => i >= 0);
}

function realFishingBoats(g) {
  // Old saves and arrivals carry a fleet count; nothing is added to that count here.
  const boats = g.fishingBoats ||= [];
  while (boats.length < (g.fboats || 0)) {
    const num = g.nextFishingBoat = (g.nextFishingBoat || 0) + 1;
    boats.push({ id: g.id + ':boat:' + num, capacity: SEA_CAPACITY, built: null });
  }
  return boats;
}

function launchPoint(S, g) {
  const pier = g.builds.find(b => b.kind === 'pier' && b.state !== 'ruin');
  if (pier && reach(S, g.home.x, g.home.y, pier.x, pier.y) && S.ter[pier.water] === 's')
    return { x: pier.x, y: pier.y, water: pier.water, pier: pier.id };
  if (!g.landing) return null;
  const { x, y } = g.landing, base = cellAt(x, y);
  const candidates = [base, ...seaNeighbours(base)];
  for (const c of candidates) {
    const p = cellCenter(c), water = seaNeighbours(c).find(i => S.ter[i] === 's');
    if (S.ter[c] === 'b' && water !== undefined && reach(S, g.home.x, g.home.y, p.x, p.y))
      return { ...p, water, pier: null };
  }
  return null;
}

function fishingPierSite(S, g) {
  const p = launchPoint(S, g);
  if (!p || p.pier) return null;
  // Ф4: the pier starts at the water's edge of the beach and runs out over its sea cell, not back into the yards; if the
  // landing's own beach is built up, a beach cell next to it is taken
  const base = cellAt(p.x, p.y), taken = fpTaken(S);
  for (const c of [base, ...seaNeighbours(base)]) {
    if (S.ter[c] !== 'b') continue;
    const at = cellCenter(c);
    if (c !== base && !reach(S, g.home.x, g.home.y, at.x, at.y)) continue;
    for (const water of seaNeighbours(c)) {
      if (S.ter[water] !== 's') continue;
      const sea = cellCenter(water), l = Math.hypot(sea.x - at.x, sea.y - at.y) || 1;
      const site = { x: at.x + (sea.x - at.x) / l * 8, y: at.y + (sea.y - at.y) / l * 8, water, pier: null, kind: 'pier',
        angle: Math.atan2(sea.y - at.y, sea.x - at.x) - Math.PI / 2, prog: 0, need: BUILD_KINDS.pier.need };
      if (siteClear(S, g, site, taken)) return site;
    }
  }
  return null;
}

function seaPaths(S, base) {
  const routes = (S._seaPaths ||= new Map());
  if (routes.has(base.water)) return routes.get(base.water);
  const prev = new Int16Array(N * N).fill(-1), depths = new Uint8Array(N * N);
  const queue = [base.water], spots = [], sectors = new Set();
  prev[base.water] = base.water;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i], depth = depths[c], adjacent = seaNeighbours(c);
    if (depth >= 2 && adjacent.every(n => S.ter[n] === 's')) {
      const p = cellCenter(c), sector = sectorOf(S, p.x, p.y);
      // BFS visits the nearest spot in each sector first. Farther spots
      // have the same stock and traffic, a lower score and a later return.
      if (!sectors.has(sector)) {
        sectors.add(sector);
        const path = [c];
        while (path.at(-1) !== base.water) path.push(prev[path.at(-1)]);
        spots.push({ c, depth, sector, cells: path.reverse() });
      }
    }
    if (depth === SEA_RANGE) continue;
    for (const n of adjacent) {
      if (S.ter[n] !== 's' || prev[n] !== -1) continue;
      prev[n] = c; depths[n] = depth + 1; queue.push(n);
    }
  }
  routes.set(base.water, spots);
  return spots;
}

function seaSection(route, depart, sail, fishAt, leave, land) {
  const out = Math.ceil(route.length / WALK_SPEED), back = Math.ceil(route.length / LOAD_SPEED);
  return { origin: route.points[0], route: { points: route.points, distances: route.distances, length: route.length },
    depart: depart - out, atPier: depart, sail, fishAt, leave, land, finish: land + back };
}

function planSeaFishing(S, light, plans) {
  if (S.weather?.kind === 'storm') return null;
  const winter = seasonOf(S.tick, S.climate) === 0;
  const byPerson = new Map(), voyages = [], traffic = new Uint16Array(12);
  for (const g of S.groups) {
    if (!g.home || !g.landing || !g.fboats || (S.tick + g.id) % 3 ||
        (winter && g.treasury >= (g.members.length + 1) * 2)) continue;
    const base = launchPoint(S, g);
    if (!base) continue;
    const spots = seaPaths(S, base);
    if (!spots.length) continue;
    const sailors = [];
    for (const id of g.members) {
      const a = S._a.get(id);
      if (!a || a.job !== 'fish' || a.role === 'leader' || a.captive || a.energy < 0.25 ||
          a.haul || a.car || a.war || a.relocation || a.escape || a.pilgrim || a.scout ||
          (a.rite && S.tick < a.rite.until)) continue;
      const home = riverFisherHome(g, a), route = walkingRoute(S, a, home.x, home.y, base.x, base.y);
      if (route && !route.crossings.length) sailors.push({ a, route });
    }
    const fleet = realFishingBoats(g);
    if (!sailors.length) continue;
    S.seaFish ||= Array.from({ length: 12 }, () => ({ amt: 220, cap: 220 }));
    const visited = new Set();
    let i = 0;
    for (const boat of fleet) {
      const crew = sailors.slice(i, i += boat.capacity);
      if (!crew.length) break;
      const depart = Math.ceil(light.sunrise * 60) + Math.max(...crew.map(p => Math.ceil(p.route.length / WALK_SPEED)));
      const sail = depart + (base.pier ? 8 : 22);
      const choices = spots.filter(p => !visited.has(p.sector));
      const pool = choices.length ? choices : spots;
      const back = Math.max(...crew.map(q => Math.ceil(q.route.length / LOAD_SPEED)));
      const deadline = Math.floor(light.sunset * 60) - back;
      const stagePerCell = boatMinutes(base, cellCenter(base.water));
      let best = null, score = -Infinity;
      for (const p of pool) {
        const stock = S.seaFish[p.sector], value = (stock.amt / stock.cap + 0.1) / (1 + p.depth / 7 + traffic[p.sector] * 0.35);
        const sailing = stagePerCell * (p.depth + 1);
        const finish = sail + sailing * 2 + SEA_WORK;
        if (finish <= deadline && value > score) { best = p; score = value; }
      }
      if (!best) continue;
      visited.add(best.sector); traffic[best.sector]++;
      const water = [{ x: base.x, y: base.y }, ...best.cells.map(cellCenter)];
      const tripMinutes = boatMinutes(water[0], water[1]) * (water.length - 1);
      const voyage = { boat: boat.id, crew: crew.map(p => p.a.id), village: g.id, launch: base, sector: best.sector,
        water, seaCells: best.cells, sail, fishAt: sail + tripMinutes, leave: sail + tripMinutes + SEA_WORK,
        land: sail + 2 * tripMinutes + SEA_WORK };
      for (const { a, route } of crew) {
        byPerson.set(a.id, { voyage, route });
        if (plans) {
          const leg = seaSection(route, depart, sail, voyage.fishAt, voyage.leave, voyage.land);
          plans.set(a.id, { ...leg, kind: 'seaFish', home: a.house ?? null,
            destination: base, distance: route.length, arrive: leg.atPier, blocked: false, sea: voyage });
        }
      }
      voyages.push({ boat, voyage });
    }
  }
  return voyages.length ? { byPerson, voyages } : null;
}

function settleSeaFishing(S, trips) {
  if (!trips) return;
  const season = seasonOf(S.tick, S.climate);
  for (const { boat, voyage: v } of trips.voyages.sort((a, b) => a.voyage.land - b.voyage.land)) {
    const g = S._g.get(v.village);
    const crew = v.crew.map(id => S._a.get(id)).filter(a => a?.group === g?.id);
    if (!g || !crew.length) continue;
    for (const a of crew) a.seaDays = (a.seaDays || 0) + 1;
    const risk = [0.0025, 0.0005, 0.00025, 0.0012][season] / 10 *
      (crew.some(a => a.seaDays > 360) ? 0.5 : 1);
    S.stats.seaVoyages = (S.stats.seaVoyages || 0) + 1;
    if (rnd(S) < risk) {
      g.fishingBoats.splice(g.fishingBoats.indexOf(boat), 1); g.fboats--;
      v.lost = true; v.lossAt = v.leave;
      S.stats.seaLostVoyages = (S.stats.seaLostVoyages || 0) + 1;
      const where = v.water.at(-1), shown = !S.firstLost || S.tick - S.firstLost > 2160;
      const ev = (shown ? log : note)(S, 'drown', `Лодка из «${g.name}» не вернулась с моря: ${crew.map(a => a.name).join(', ')}`,
        where.x, where.y, g.hue, { first: !S.firstLost, minute: v.lossAt,
          why: 'Волна опрокинула лодку вдали от берега. Весь экипаж был на борту.', who: v.crew, gs: [g.id] });
      if (shown) S.firstLost = S.tick;
      for (const a of crew) { memSea(S, g, a, ev); removeAgent(S, a, 'lostAtSea'); }
      continue;
    }
    const stock = S.seaFish[v.sector];
    const amount = Math.min(stock.amt / 0.55, crew.reduce((n, a) => n + 0.34 * (0.4 + a.energy * 0.6), 0) *
      (0.3 + 0.7 * stock.amt / stock.cap) * (season === 0 ? 0.45 : 1));
    stock.amt -= amount * 0.55;
    animalFoodIn(g, amount);
    v.catch = amount;
    boat.last = { tick: S.tick, ...v };
    S.stats.seaCatch = (S.stats.seaCatch || 0) + amount;
    const used = S.stats.seaSectors ||= {};
    used[v.sector] = (used[v.sector] || 0) + 1;
    // Keep the earlier roughly monthly probability of forming a bond.
    if ((S.tick + g.id) % 30 < 3) boatFriends(S, g, crew);
  }
}

function seaBoatPosition(v, minute, out) {
  if (minute < v.sail || minute > v.land || (v.lost && minute >= v.lossAt)) return false;
  const last = v.water.length - 1, fraction = minute < v.fishAt ? (minute - v.sail) / (v.fishAt - v.sail)
    : minute < v.leave ? 1 : (v.land - minute) / (v.land - v.leave);
  const k = fraction * last, i = Math.floor(k), p = v.water[i], q = v.water[Math.min(last, i + 1)];
  out.x = p.x + (q.x - p.x) * (k - i);
  out.y = p.y + (q.y - p.y) * (k - i);
  return true;
}

function seaFishingView(S, group) {
  const g = S._g.get(group);
  return g?.home ? { launch: launchPoint(S, g),
    boats: (g.fishingBoats || []).map(b => ({ ...b })), pierSite: g.site?.kind === 'pier' ? g.site : null } : null;
}
/* ---------- the hour of an event and the day of the month for decisions (Ч4) ---------- */
// Every event gets an hour by its kind: the band strikes at dawn, the assembly meets in the morning, the dead are buried
// before noon, the wedding feast starts before sunset, talk and secrets belong to the evening. Hours tied to the light
// move with the season: a winter dawn raid is later than a summer one. The spread around the usual hour is drawn from the
// event's id, not from the world's random stream, so giving events an hour changes nothing else in the world.
// [anchor, offset, spread]: anchor 'r' = sunrise, 's' = sunset, 'h' = the clock; offset and spread in hours
const EVENT_HOUR = {
  // war: at first light, and the night before for a raid
  battle: ['r', -0.5, 0.5], raid: ['r', -1.5, 0.75], war: ['r', 1, 1], conquest: ['h', 12, 2], revolt: ['r', 0, 1], coup: ['r', -2, 1],
  ransom: ['h', 11, 2], revenge: ['s', 1.5, 1.5], conflict: ['h', 10, 3], border: ['h', 10, 3],
  // the assembly and the court: in the morning, once the cattle is out
  law: ['r', 2.5, 1], gov: ['r', 2.5, 1], land: ['r', 2.5, 1], debt: ['r', 2.5, 1], case: ['r', 3, 1], reform: ['r', 3, 1.5],
  tax: ['r', 3, 1.5], theft: ['s', 2, 2], money: ['h', 11, 2], succession: ['h', 13, 1], regime: ['h', 12, 2], state: ['h', 12, 2], alliance: ['h', 12, 2],
  merge: ['h', 12, 2], crisis: ['h', 10, 2], collapse: ['h', 12, 3], faith: ['r', 0.5, 1],
  // leaving and arriving: people set out at dawn and arrive by midday
  quit: ['r', 0.5, 1], exile: ['r', 1, 1], exodus: ['r', 0.5, 1], emigr: ['r', 0.5, 1], schism: ['r', 0.5, 1], colony: ['r', 0.5, 1],
  abandon: ['r', 0.5, 1], found: ['h', 12, 2], settle: ['h', 12, 2], boat: ['h', 11, 2],
  // family: weddings before sunset, flight at night
  marriage: ['s', -1, 1], elope: ['s', 3, 1.5], break: ['s', 1, 1.5],
  // talk, plans and secrets: the evening by the fire
  arc: ['s', 2, 1.5], scout: ['r', 0.5, 1], pilgrim: ['r', 0.5, 1], myth: ['s', 2.5, 1.5], culture: ['h', 12, 3], secret: ['s', 2.5, 1.5], brawl: ['s', 3, 1.5], rustle: ['r', -2, 1], plan: ['r', 3, 1], fire: ['h', 14, 3], herd: ['h', 10, 2], rumor: ['s', 2, 1.5],
  // work done: in the working hours
  tech: ['h', 14, 3], house: ['h', 15, 3], well: ['h', 15, 2], bridge: ['h', 15, 2], milestone: ['h', 15, 3], trade: ['h', 11, 2], route: ['h', 11, 2], market: ['h', 10, 2],
  // hardship: found out in the morning; the sea and the heat take people by day
  famine: ['r', 1, 1.5], tyranny: ['r', 3, 1.5], aid: ['h', 10, 2], drought: ['h', 13, 3], thirst: ['h', 15, 2], drown: ['h', 13, 3], plague: ['h', 9, 3], plagueEnd: ['h', 12, 3],
  death: ['h', 4, 3]
};
const RITE_HOUR = { funeral: ['h', 11, 1], feast: ['s', -1.5, 1], wedding: ['s', -1, 1], cemetery: ['h', 12, 2] };
// ids of the kinds that need no hour: the chronicle's summaries of an era and the first lines of the world
function eventMinute(S, ev) {
  const r = ev.type === 'rite' ? RITE_HOUR[ev.rite] || RITE_HOUR.feast : EVENT_HOUR[ev.type];
  if (!r) return undefined;
  const light = daylightHours(ev.t), base = r[0] === 'r' ? light.sunrise : r[0] === 's' ? light.sunset : 0;
  const u = (Math.imul(ev.id ^ 0x5bd1e995, 0x2c1b3c6d) >>> 0) / 4294967296;
  return clamp(Math.round((base + r[1] + (2 * u - 1) * r[2]) * 60), 0, DAY_MINUTES - 1);
}
// give the event its hour and count, for the audit, how many events have one and on which day of the month they fall
function evClock(S, ev) {
  if (ev.minute === undefined) { const m = eventMinute(S, ev); if (m !== undefined) ev.minute = m; }
  const c = S.stats.clock || (S.stats.clock = { all: 0, timed: 0, day: new Array(30).fill(0) });
  c.all++; if (Number.isInteger(ev.minute)) c.timed++; c.day[ev.t % 30]++;
}
const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// Each village holds its monthly reckoning (shares, grievances, coups, laws, exits) on its own day of the month, the way
// markets and courts in a district met on different days; the island-wide rounds (marriages, talk, relations between
// villages) go on fixed days of their own. A month is still thirty days between two reckonings of the same village.
const monthDay = g => (g.id * 7) % 30;
function monthDays(S) {
  const d = S.tick % 30, y = S.tick % 360;
  for (const g of S.groups.slice()) if (!g.dead && monthDay(g) === d) groupMonth(S, g);
  // the harvest feast falls on a village's own day in the ten days after the harvest is in
  for (const g of S.groups) if (g.memDay && !g.dead && g.home && y === 110 + monthDay(g) % 20) memorialDay(S, g);
  if (y >= 330 && y < 340) for (const g of S.groups.slice()) if (!g.dead && 330 + monthDay(g) % 10 === y) harvestFeast(S, g);
  if (d === 6) { families(S); S._births = null; }
  if (d === 12) plagueMonth(S);
  if (d === 18) { affairsMonth(S); gossipMonth(S); goalsMonth(S); }
  if (d === 24) { relations(S); tradeMonth(S); warMonth(S); marketWatch(S); waysMonth(S); }
}

/* ---------- how long things take (Ч4): measured in the world, compared in the audit with real references ---------- */
function durNote(S, k, days) { const d = S.stats.dur || (S.stats.dur = {}), x = d[k] || (d[k] = [0, 0]); x[0] += days; x[1]++; }
// a pregnancy lasts nine months: the child is conceived in the monthly round and born on its own day (Ч4)
const PREGNANCY = 270;
function births(S) {
  const queue = S._births ||= S.agents.filter(a => a.preg);
  let pending = 0;
  for (const a of queue) {
    const p = a.preg;
    if (!p || !S._a.has(a.id)) continue;
    if (S.tick < p.due) { queue[pending++] = a; continue; }
    a.preg = null;
    const h = S._a.get(p.fa), sx = p.sex;
    S.kids.push({ t: S.tick, mo: a.id, fa: p.fa, lin: p.lin, g: a.group, sex: sx, x: a.x, y: a.y }); a.lastBirth = S.tick;
    S.stats.births = (S.stats.births || 0) + 1; durNote(S, 'preg', S.tick - p.t);
    const tx = sx === 'f' ? 'Рождается дочь' : 'Рождается сын'; bio(S, a, 'child', tx); if (h) bio(S, h, 'child', tx);
  }
  queue.length = pending;
}
/* ---------- secrets and rumours: an event not everybody knows, and people act on what they know ---------- */
// A secret is a quiet event with ev.secret (kind), ev.guilty, ev.know (ids of those who know). S.secrets keeps the open ones.
// Every month a knower may tell someone close; the one it concerns (a spouse, a village leader) acts when the news reaches them.
const SECRET_LIFE = { affair: 360 * 12, theft: 360 * 4 };
function openSecret(S, kind, text, x, y, hue, guilty, know, extra) {
  const ev = note(S, 'secret', text, x, y, hue, Object.assign({ secret: kind, guilty: guilty.map(a => a.id), know: know.map(a => a.id), who: guilty.map(a => a.id) }, extra || {}));
  (S.secrets || (S.secrets = [])).push(ev.id);
  S.stats['secret_' + kind] = (S.stats['secret_' + kind] || 0) + 1;
  return ev;
}
const knows = (ev, a) => ev.know.includes(a.id);
// someone learns the secret from a teller; returns true if this was news to them
function learn(S, ev, a, teller) {
  if (!a || knows(ev, a)) return false;
  ev.know.push(a.id);
  S.stats.rumours = (S.stats.rumours || 0) + 1;
  for (const id of ev.guilty) { const g = S._a.get(id); if (g && g !== a) bump(a, g, ev.secret === 'theft' ? -0.2 : -0.1); }
  if (ev.secret === 'theft') { const th = S._a.get(ev.guilty[0]); if (th) th.rep = clamp((th.rep || 0) - 0.03, -1, 1); }
  return true;
}
// who would a knower tell: people close to them (spouse, kin, friends, sworn); the guilty never tell, the guilty's enemies tell eagerly
function listeners(S, k) {
  const out = [];
  const sp = k.spouse && S._a.get(k.spouse); if (sp) out.push(sp);
  for (const id in k.bonds || {}) { const x = k.bonds[id]; if (x[0] === 'friend' || x[0] === 'sworn' || x[0] === 'love') { const o = S._a.get(+id); if (o) out.push(o); } }
  for (const pid of [k.mother, k.father]) { const p = pid && S._a.get(pid); if (p) out.push(p); }
  return out;
}
function gossipMonth(S) {
  if (!S.secrets || !S.secrets.length) return;
  const keep = [];
  for (const id of S.secrets) {
    const ev = S.evArch && S.evArch[id];
    if (!ev || S.tick - ev.t > (SECRET_LIFE[ev.secret] || 360 * 5) || ev.closed) continue;
    keep.push(id);
    const guilty = ev.guilty.map(g => S._a.get(g)).filter(Boolean);
    if (!guilty.length) { ev.closed = true; continue; }
    for (const kid of ev.know.slice()) {
      const k = S._a.get(kid); if (!k || ev.guilty.includes(kid)) continue;
      const hate = guilty.some(g => bondW(k, g) < 0), love = guilty.some(g => bondW(k, g) > 0.3 || kin(k, g));
      const talk = (0.03 + 0.06 * (1 - k.coop)) * (hate ? 2.5 : 1) * (love ? 0.3 : 1) * (tavernOf(S._g.get(k.group)) ? 1.6 : 1) * (spinningBee(S, S._g.get(k.group)) ? 1.3 : 1); // Б3б: news travels in the tavern; Б5: and at the winter evenings
      for (const l of listeners(S, k)) {
        if (knows(ev, l) || ev.guilty.includes(l.id) || rnd(S) > talk) continue;
        if (!learn(S, ev, l, k)) continue;
        if (concerns(S, ev, l)) react(S, ev, l, k);
        if (ev.closed) break;
      }
      if (ev.closed) break;
    }
  }
  S.secrets = keep.filter(id => S.evArch[id] && !S.evArch[id].closed);
}
// does this secret concern the listener directly: a betrayed spouse, or the leader of the robbed village
function concerns(S, ev, l) {
  if (ev.secret === 'affair') return ev.betrayed && ev.betrayed.includes(l.id);
  if (ev.secret === 'theft') { const g = S._g.get(ev.victimG); return !!(g && g.leader === l.id); }
  return false;
}
// the spouse learns, the robbed village's leader learns: they act on it
function react(S, ev, l, teller) {
  const g = l.group && S._g.get(l.group);
  if (ev.secret === 'affair') {
    const partner = S._a.get(ev.guilty.find(id => S._a.get(id) && S._a.get(id).spouse === l.id) || ev.guilty[0]);
    const lover = S._a.get(ev.guilty.find(id => id !== (partner && partner.id)));
    if (!partner || !lover) { ev.closed = true; return; }
    const pf = clamp(0.25 + 0.35 * l.coop + Math.max(0, bondW(l, partner)) - 0.2 * l.ambition, 0.05, 0.8), pl2 = 0.35, r = rnd(S);
    let what, kill = false;
    if (r < pf) { what = `${fem(l, 'прощает', 'прощает')} ${nameCase(partner, 'accusative')}`; bump(l, partner, -0.15); S.stats.affairForgiven = (S.stats.affairForgiven || 0) + 1; }
    else if (r < pf + pl2 * (1 - pf)) {
      what = `уходит от ${fem(partner, 'мужа', 'жены')}`; l.spouse = null; if (partner.spouse === l.id) partner.spouse = null; l.house = null; l.lodger = false;
      S.stats.affairLeft = (S.stats.affairLeft || 0) + 1;
    } else {
      kill = l.ambition > 0.55 && rnd(S) < 0.15;
      what = kill ? `в драке убивает ${nameCase(lover, 'accusative')}` : `избивает ${nameCase(lover, 'accusative')}`;
      if (!kill) lover.energy = Math.max(0.1, lover.energy - 0.35);
      S.stats[kill ? 'affairKilled' : 'affairFight'] = (S.stats[kill ? 'affairKilled' : 'affairFight'] || 0) + 1;
    }
    const e = log(S, 'rumor', `${l.name} узнаёт от ${nameCase(teller, 'genitive')} об измене ${fem(partner, 'мужа', 'жены')} с ${nameCase(lover, 'instrumental')} и ${what}`, l.x, l.y, g ? g.hue : 0, {
      why: sent([`${partner.name} и ${lover.name} ${yrs(Math.max(1, Math.round((S.tick - ev.t) / 360)))} ${fem(partner, 'встречались', 'встречались')} тайком`, `${teller.name} ${bondW(teller, partner) < 0 || bondW(teller, lover) < 0 ? 'не любит виноватых и рассказывает охотно' : 'не может смолчать'}`, kill ? 'ревность кончается кровью: у убитого найдутся мстители' : '']),
      who: [l.id, teller.id, partner.id, lover.id], gs: g ? [g.id] : [], causes: [ev.id] });
    bio(S, l, 'jealousy', `Узнаёт от ${nameCase(teller, 'genitive')} об измене ${nameCase(partner, 'genitive')} с ${nameCase(lover, 'instrumental')} и ${what}`, e.id);
    bio(S, partner, 'jealousy', `Тайная связь с ${nameCase(lover, 'instrumental')} раскрыта: ${l.name} ${what}`, e.id);
    bond(S, l, lover, 'enemy', `${fem(lover, 'увёл', 'увела')} ${fem(partner, 'мужа', 'жену')}`, 0.7, false, e.id);
    if (kill) {
      for (const o of kinOf(S, lover)) if (!o.feud || o.feud.done) { o.feud = { g: l.group || 0, gname: g ? g.name : '', L: l.id, Lname: l.name, t: S.tick, v: lover.name, rel: o.mother === lover.id || o.father === lover.id ? (lover.sex === 'f' ? 'мать' : 'отца') : 'родича', personal: l.id, ev: cite(S, e.id) }; bio(S, o, 'feud', `${l.name} убивает ${nameCase(lover, 'accusative')} из ревности. ${o.name} клянётся отомстить`, e.id); }
      bio(S, l, 'murder', `Из ревности убивает ${nameCase(lover, 'accusative')}`, e.id);
      S.stats.murders = (S.stats.murders || 0) + 1;
      removeAgent(S, lover, 'killed');
    }
    ev.closed = true;
  } else if (ev.secret === 'theft') {
    const th = S._a.get(ev.guilty[0]), vg = S._g.get(ev.victimG); if (!th || !vg || !vg.home) { ev.closed = true; return; }
    const custom = (vg.customs || {}).theft, ban = custom ? custom === 'ban' : rnd(S) < 0.25 + 0.5 * (1 - l.coop);
    const fine = Math.min(Math.max(0, th.wealth), ev.amount * 2);
    if (!ban) { th.wealth -= fine; vg.treasury += fine; }
    else (th.exiled = th.exiled || {})[vg.id] = S.tick;
    if (th.group) { const k = key(th.group, vg.id); S.hostility[k] = Math.min(2, (S.hostility[k] || 0) + 0.08); }
    th.rep = clamp((th.rep || 0) - 0.15, -1, 1);
    const e = log(S, 'case', `Кража раскрыта: ${teller === l ? `${l.name} ${fem(l, 'сам', 'сама')} видит` : `${l.name} узнаёт от ${nameCase(teller, 'genitive')}`}, что амбар «${vg.name}» ${fem(th, 'обокрал', 'обокрала')} ${th.name}, и ${ban ? `запрещает ${fem(th, 'ему', 'ей')} показываться в деревне` : `требует вернуть вдвое (${qty(fine, 'food')})`}`, vg.home.x, vg.home.y, vg.hue, {
      why: sent([`${th.name} ${fem(th, 'крал', 'крала')} от голода ${yrs(Math.max(1, Math.round((S.tick - ev.t) / 360)))} назад`, custom ? 'так здесь заведено' : `${l.name} ${ban ? 'строг' + fem(l, '', 'а') : 'предпочитает вернуть своё'}`]),
      who: [l.id, teller.id, th.id], gs: [vg.id], causes: [ev.id] });
    bio(S, th, 'theft', ban ? `Кража раскрыта: «${vg.name}» закрывает перед ${fem(th, 'ним', 'ней')} ворота` : `Кража раскрыта: приходится вернуть вдвое`, e.id);
    ruling(S, vg, 'theft', ban ? 'ban' : 'fine', e.id);
    ev.closed = true;
  }
}
// a married person drifts into a secret affair: a love that was never answered, or a marriage gone cold and a close friend
function affairsMonth(S) {
  for (const a of S.agents) {
    if (!a.spouse || a.age < 18 || a.age > 55 || !a.group || (a.id + Math.floor(S.tick / 30)) % 4) continue;
    const sp = S._a.get(a.spouse); if (!sp) continue;
    if ((a.trust[sp.id] || 0) > 0.15 && !Object.values(a.bonds || {}).some(x => x[0] === 'love' && x[2] > 0.3)) continue;
    let o = null, best = 0;
    for (const id in a.bonds || {}) {
      const x = a.bonds[id], c = S._a.get(+id);
      if (!c || c === sp || c.sex === a.sex || c.group !== a.group || c.age < 18 || kin(c, a) || (x[0] !== 'love' && x[0] !== 'friend')) continue;
      const v = x[2] * (x[0] === 'love' ? 2 : 1) + (c.trust[a.id] || 0); if (v > best) { best = v; o = c; }
    }
    if (!o || best < 0.6 || rnd(S) > 0.04) continue;
    const g = S._g.get(a.group), betrayed = [sp.id].concat(o.spouse ? [o.spouse] : []);
    if ((S.secrets || []).some(id => { const e = S.evArch && S.evArch[id]; return e && e.secret === 'affair' && e.guilty.includes(a.id); })) continue;
    const ev = openSecret(S, 'affair', `${a.name} и ${o.name} тайно сходятся в «${g.name}»`, a.x, a.y, g.hue, [a, o], [a, o], { betrayed });
    bond(S, a, o, 'love', 'тайная связь', 0.7, false, ev.id); bond(S, o, a, 'love', 'тайная связь', 0.7, false, ev.id);
    bio(S, a, 'affair', `Тайно сходится с ${nameCase(o, 'instrumental')}`, ev.id); bio(S, o, 'affair', `Тайно сходится с ${nameCase(a, 'instrumental')}`, ev.id);
    // someone may have seen them: a neighbour now carries the secret
    if (rnd(S) < 0.4) { const w = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m !== o && !betrayed.includes(m.id)); if (w.length) learn(S, ev, w[Math.floor(rnd(S) * w.length)], a); }
  }
}
/* ---------- the family's time budget (Ч2): how many hours a day are left for work ---------- */
// Work hours = daylight − the walk to work and back (from the day plan, Ч1) − care of small children ± Chayanov's balance.
// Chayanov (1925): a peasant family works until the drudgery of more work outweighs the need it meets; where a worker
// feeds many mouths, or the house goes hungry, people work longer; where they are fed and few, they stop earlier.
// Johnson (1975, the Machiguenga) and later time-allocation studies: work, travel, childcare and the rest share one day.
// Output and fatigue follow the hours. Water is not counted here: the village's water carriers already carry it, and a
// well frees them for the fields (50-water.js).
const WORK_REF = 10.5; // the hours of an average working day over the year: at these hours output is what it was before Ч2
const hm = h => { const m = Math.round(h * 60), H = Math.floor(m / 60), M = m % 60; return H && M ? `${H} ч ${M} мин` : H ? `${H} ч` : `${M} мин`; };
// Production follows movement, deliveries and war. At this point we can
// index children once for the day's village work, in their original order.
function villageChildren(S) {
  const byVillage = new Map();
  for (const k of S.kids || []) {
    const mo = k.mo && S._agentsById[k.mo];
    if (!mo?.group || !mo.house) continue;
    let children = byVillage.get(mo.group);
    if (!children) byVillage.set(mo.group, children = []);
    children.push(k);
  }
  return byVillage;
}

function householdLoad(S, g, children) {
  const byHouse = new Map();
  const get = id => {
    let house = byHouse.get(id);
    if (!house) byHouse.set(id, house = { hands: 0, mouths: 0, food: 0, extra: undefined, childcare: null });
    return house;
  };
  const agents = S._agentsById;
  for (const id of g.members) {
    const a = agents[id];
    if (!a || !a.house) continue;
    const house = get(a.house);
    house.mouths++;
    house.food += Math.max(0, a.wealth);
    if (a.age < 60) house.hands++;
  }
  if (children) for (const k of children) {
    const mo = agents[k.mo], house = get(mo.house), age = (S.tick - k.t) / 360;
    house.mouths += age < 5 ? 0.4 : 0.7;
    if (age < 2) (house.childcare ||= new Map()).set(mo.id, 2.5);
    else if (age < 6 && !house.childcare?.has(mo.id)) (house.childcare ||= new Map()).set(mo.id, 1);
  }
  return byHouse;
}
// the day of one adult: the parts of the budget, the hours left for work and the factor for output and fatigue
function dayBudget(a, light, homes) {
  const day = light.sunset - light.sunrise, road = (a.commute || 0) / 60;
  const h = a.house && homes.get(a.house);
  // a mother of an infant gives it two and a half hours of the light, of a small child an hour
  const kids = h?.childcare?.get(a.id) || 0;
  let extra = h?.extra || 0;
  if (h && h.hands && h.extra === undefined) {
    const ratio = h.mouths / h.hands, perMouth = h.food / Math.max(1, h.mouths);
    const need = clamp((ratio - 1.2) / 1.5 + (perMouth < 1 ? 0.4 : 0), 0, 1);
    h.extra = extra = 2 * need - (need < 0.2 && perMouth > 6 ? 1 : 0);
  }
  // the drudgery of work (Chayanov): the worn out rest; below half their strength people work less, not themselves to death
  const tired = a.energy < 0.5 ? a.energy / 0.5 : 1;
  const work = clamp((day - road - kids + extra) * tired, 0, day - road);
  const budget = a._day ||= { day, road, kids, extra, tired, work, f: 0 };
  budget.day = day; budget.road = road; budget.kids = kids; budget.extra = extra;
  budget.tired = tired; budget.work = work; budget.f = work / WORK_REF;
  return budget;
}
// the day in words, for the person card: «Сегодня светло 9 ч: дорога 1 ч 20 мин, ребёнок 2 ч 30 мин; на работу 5 ч 10 мин»
function dayWords(a) {
  const b = a._day; if (!b) return '';
  const parts = [b.road >= 1 / 60 ? `дорога ${hm(b.road)}` : '', b.kids ? `${b.kids >= 2 ? 'младенец' : 'малый ребёнок'} ${hm(b.kids)}` : '', b.extra > 0.2 ? `ради семьи сверх обычного ${hm(b.extra)}` : b.extra < -0.2 ? `сыты и рано заканчивают: на ${hm(-b.extra)} меньше` : '', b.tired < 0.95 ? 'выбился из сил и отдыхает' : ''].filter(Boolean);
  return `Сегодня светло ${hm(b.day)}${parts.length ? `: ${parts.join(', ')}` : ''}; на работу ${hm(b.work)}${b.f < 0.6 ? ' — меньше, чем у соседей' : b.f > 1.25 ? ' — долгий день' : ''}.`;
}
/* ---------- Б3а: grain and beer — beer is brewed from the grain for a feast, it does not keep ---------- */
// Grain is the part of the village's stock that came from the fields; fish, milk, goat meat and what was gathered are not
// grain. Unhopped ale keeps a few days, so it is not stored: it is brewed for an occasion — the harvest feast, a wedding,
// a wake, the house-raising — out of grain that is left over. Brewing was the women's work of the household; a wealthy
// yard with a brewhouse brews for others and sells (the alewife, Bennett 1996). Beer makes a feast warmer: people grow
// closer, old quarrels are sometimes forgiven — and sometimes a drunk quarrel becomes a fight, rarely a killing.
const BEER_PER = 0.25; // grain for one guest's share of beer
const BEER_KIND = { feast: 'праздник урожая', wedding: 'свадьба', wake: 'тризна', raising: 'помочи' };
const BEER_FOR = { feast: 'к празднику урожая', wedding: 'к свадьбе', wake: 'к тризне', raising: 'к помочам' };
function beerStats(S) { return S.stats.beer || (S.stats.beer = { feast: 0, wedding: 0, wake: 0, raising: 0, dry: 0, bought: 0, sales: 0, brawls: 0, kills: 0, reconcile: 0 }); }
// a farmer's harvest that goes to the village's store is grain
function grainIn(g, v) { g.grain = (g.grain || 0) + v; grainMonthIn(g, v); }
// after the month's spoilage and shares, grain keeps its part of what is left, never more than the stock itself
function grainKeep(g, before) { if (!g.grain) return; g.grain = Math.min(g.treasury, g.grain * (before > 0 ? Math.max(0, g.treasury) / before : 0)); }
// the village's brewers: the women of yards with a brewhouse
function brewersOf(S, g) {
  const out = [];
  for (const h of livingHouses(g)) if (h.out && h.out.brew && h.owner) {
    const inside = g.members.map(id => S._a.get(id)).filter(m => m && m.house === h.id && m.age >= 16);
    const w = inside.find(m => m.sex === 'f' && (m.id === h.owner || m.spouse === h.owner)) || inside.find(m => m.sex === 'f') || inside.find(m => m.id === h.owner);
    if (w) out.push(w);
  }
  // Б7: a monastery brews in its own brewhouse; the cellarer keeps it
  if (g.monastery && holyOf(g, 'cloister')) { const c = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16).sort((a, b) => b.skill - a.skill)[0]; if (c && !out.includes(c)) out.push(c); }
  return out;
}
// who brews and who pays: a brewer of the village sells the beer, else the household (or the village) brews its own
function brew(S, g, guests, kind, payer) {
  const B = beerStats(S), n = guests.length, cost = BEER_PER * n;
  if (n < 3) return false;
  const brewer = brewersOf(S, g).sort((a, b) => b.wealth - a.wealth)[0];
  const purse = payer ? Math.max(0, payer.wealth - 3) : Math.max(0, g.treasury - g.members.length * 2.5);
  // a household's grain is what its own fields gave, plus its share of the common store's grain
  const share = g.treasury > 0 ? Math.min(1, (g.grain || 0) / g.treasury) : 0;
  const grain = brewer ? (brewer.grainW || 0) + Math.max(0, brewer.wealth - 3) * share : payer ? (payer.grainW || 0) + Math.max(0, payer.wealth) * share : g.grain || 0;
  if (purse < cost * (brewer ? 1.3 : 1) || grain < cost) { B.dry++; return false; }
  if (brewer) {
    // the brewer brews from her own grain and takes a third over the grain's worth
    const price = cost * 1.3;
    if (payer) payer.wealth -= price; else g.treasury -= price;
    brewer.wealth += price - cost; brewer.grainW = Math.max(0, (brewer.grainW || 0) - cost); brewer.status += 0.1; B.bought++;
    if (!brewer.brewed) { brewer.brewed = S.tick; bio(S, brewer, 'brew', `Варит пиво ${BEER_FOR[kind]} — теперь пиво в «${g.name}» берут у ${fem(brewer, 'него', 'неё')}`); }
  } else if (payer) { payer.wealth -= cost; payer.grainW = Math.max(0, (payer.grainW || 0) - cost); }
  else { g.treasury -= cost; g.grain = Math.max(0, g.grain - cost); }
  B[kind]++;
  return brewer || true;
}
// what beer does at a gathering: warmth, sometimes peace, sometimes a fight
// keep: people a fight must not touch (the bride and groom at their own wedding)
function beerAt(S, g, guests, kind, payer, ev, keep) {
  guests = guests.filter(a => a && !a._removing && S._a.has(a.id) && !S._beerDeaths?.has(a));
  const ok = brew(S, g, guests, kind, payer); if (!ok) return null;
  const B = beerStats(S), gs = guests.filter(a => a && a.age >= 16);
  for (let i = 0; i < gs.length; i++) { const a = gs[i], b = gs[(i + 1) % gs.length]; if (a !== b) { bump(a, b, 0.02); bump(b, a, 0.02); } }
  // old quarrels among the guests
  const ids = new Set(gs.map(a => a.id)), quarrels = [];
  for (const a of gs) for (const id in a.bonds || {}) { const x = a.bonds[id]; if ((x[0] === 'rival' || x[0] === 'enemy') && ids.has(+id)) quarrels.push([a, S._a.get(+id), x]); }
  // fists are for men: a drunk quarrel between men turns into a fight
  const fights = quarrels.filter(([a, b]) => a.sex === 'm' && b && b.sex === 'm' && !(keep && (keep.includes(a) || keep.includes(b))));
  // over the cups one quarrel may be forgiven
  if (quarrels.length && rnd(S) < 0.12) {
    const [a, b, x] = quarrels[Math.floor(rnd(S) * quarrels.length)];
    if (x[2] < 0.5) { x[2] *= 0.5; bump(a, b, 0.1); bump(b, a, 0.1); B.reconcile++; bio(S, a, 'reconcile', `На пиру (${BEER_KIND[kind]}) мирится с ${nameCase(b, 'instrumental')} за чаркой`, ev); }
  }
  // a drunk fight: the more old quarrels and hot heads at the table, the likelier
  const hot = gs.filter(a => !(keep && keep.includes(a)) && a.sex === 'm' && a.age < 45 && a.ambition > 0.6 && (a.coop === undefined || a.coop < 0.45));
  const p = 0.02 + 0.06 * Math.min(2, fights.length) + 0.01 * Math.min(3, hot.length);
  if (rnd(S) < p) {
    let a, b, x = null;
    if (fights.length) [a, b, x] = fights[Math.floor(rnd(S) * fights.length)];
    else if (hot.length && gs.length > 1) { a = hot[Math.floor(rnd(S) * hot.length)]; const rest = gs.filter(o => o !== a && o.sex === 'm' && !(keep && keep.includes(o))); b = rest.length ? rest[Math.floor(rnd(S) * rest.length)] : null; }
    if (a && b) brawl(S, g, a, b, x, kind, ev);
  }
  return ok;
}
function brawl(S, g, a, b, x, kind, ev) {
  const B = beerStats(S); B.brawls++;
  const kill = a.ambition > 0.6 && rnd(S) < 0.07;
  const old = x && x[3] ? `старая ссора: ${b.name} ${x[3]}` : 'слово за слово';
  const cause = x && x[5] && eventById(S, x[5]) ? [x[5]] : ev ? [ev] : undefined;
  const what = kill ? `в хмельной драке убивает ${nameCase(b, 'accusative')}` : `затевает хмельную драку с ${nameCase(b, 'instrumental')}`;
  // a fight is a quiet record in the lives of the two; a killing goes to the chronicle
  const e = (kill ? log : note)(S, 'brawl', `${kind === 'tavern' ? `В корчме «${g.name}»` : `На пиру в «${g.name}» (${BEER_KIND[kind]})`} ${a.name} ${what}`, a.x, a.y, g.hue, {
    why: sent([old, 'пиво развязало языки', kill ? 'удар оказался смертельным' : `${b.name} ${fem(b, 'избит', 'избита')}, но жив${fem(b, '', 'а')}`]),
    who: [a.id, b.id], gs: [g.id], causes: cause });
  bio(S, a, 'brawl', `На пиру ${what}`, e.id);
  if (kill) {
    for (const o of kinOf(S, b)) if (!o.feud || o.feud.done) { o.feud = { g: a.group || 0, gname: g.name, L: a.id, Lname: a.name, t: S.tick, v: b.name, rel: o.mother === b.id || o.father === b.id ? (b.sex === 'f' ? 'мать' : 'отца') : 'родича', personal: a.id, ev: cite(S, e.id) }; bio(S, o, 'feud', `${a.name} убивает ${nameCase(b, 'accusative')} в пьяной драке. ${o.name} клянётся отомстить`, e.id); }
    bio(S, a, 'murder', `В хмельной драке убивает ${nameCase(b, 'accusative')}`, e.id);
    S.stats.murders = (S.stats.murders || 0) + 1; B.kills++;
    // Feasts run inside construction, marriage and funerals. Commit casualties after the day's work.
    (S._beerDeaths ||= new Set()).add(b);
  } else {
    b.energy = Math.max(0.1, b.energy - 0.3);
    bio(S, b, 'brawl', `${a.name} избивает ${fem(b, 'его', 'её')} в хмельной драке на пиру`, e.id);
    bond(S, b, a, 'enemy', 'избил на пиру', 0.5, false, e.id);
  }
}
function resolveBeerDeaths(S) {
  const casualties = S._beerDeaths;
  if (!casualties) return;
  // A funeral can add another casualty to the same set.
  for (const a of casualties) removeAgent(S, a, 'killed');
  delete S._beerDeaths;
}
// once a month: brewers sell beer to whoever has food to spare
function beerMonth(S, g, mem) {
  // a household's own grain is eaten and sold with the rest of its stock
  for (const m of mem) if (m && m.grainW) m.grainW = Math.min(m.grainW * 0.97, Math.max(0, m.wealth));
  const bw = brewersOf(S, g); if (!bw.length || !g.home) return;
  const B = beerStats(S);
  for (const m of mem) {
    if (!m || m.age < 16 || m.wealth < 4 || bw.includes(m) || rnd(S) > 0.2) continue;
    const w = bw[Math.floor(rnd(S) * bw.length)]; if (w.wealth < 3) continue;
    m.wealth -= 0.12; w.wealth += 0.06; w.status += 0.01; B.sales++;
  }
}
/* ---------- Б6: captives and the pit — taken in a raid, ransomed by their kin, or kept as thralls ---------- */
// An early medieval raid took people as well as grain and cattle (Hall 2007 on Viking-age slaving; Wyatt 2009, «Slaves
// and Warriors in Medieval Britain and Ireland»). The winners lead away a few of the young; they are kept in a pit or a
// locked pen until their kin pay a ransom. Those not ransomed within a year become thralls of the captors' village: they
// work, have no say and cannot rule; a thrall may be freed by a kindly master or after long years, or run away home.
Object.assign(BUILD_KINDS, {
  pit: { fp: [4, 4], wood: 0, stone: 0, need: 0, life: 40, word: 'яма для пленных', owners: ['community'], place: ['center'] }
});
const RANSOM = 5, THRALL_FREE = 10;
function capStats(S) { return S.stats.captives || (S.stats.captives = { taken: 0, ransomed: 0, ransomPaid: 0, thralls: 0, freed: 0, escaped: 0, pits: 0 }); }
const unfree = a => !!(a && (a.captive || a.thrall));
// after a won battle (from battle): the raiders lead away one or two of the young
function takeCaptives(S, A, B, rout, ev) {
  if (A.monastery || rnd(S) > (rout ? 0.5 : 0.2)) return;
  const pool = B.members.map(id => S._a.get(id)).filter(m => m && m.id !== B.leader && m.age >= 12 && m.age < 35 && !m.war && !m.vow && !unfree(m) && Math.hypot(m.x - B.home.x, m.y - B.home.y) < 200);
  const k = Math.min(pool.length, rout ? 2 : 1); if (!k) return;
  const C = capStats(S), took = [];
  const smith = smithFirst(S, pool); if (smith) took.push(smith); // Б4б: the smith is taken first
  for (let i = took.length; i < k; i++) { const m = pool.splice(Math.floor(rnd(S) * pool.length), 1)[0]; took.push(m); }
  if (!(A.builds || []).some(b => b.kind === 'pit' && b.state !== 'ruin')) { const p = placeBy(S, A, 'pit'); if (p) { addBuilding(S, A, p); C.pits++; } } // Ф4: the pit is dug where the ground is free
  const cev = log(S, 'battle', `Воины «${A.name}» уводят в плен ${took.map(m => nameCase(m, 'accusative')).join(' и ')} из «${B.name}»`, B.home.x, B.home.y, A.hue, { why: sent(['пленных держат в яме, пока родня не выкупит', 'кого не выкупят за год, тот станет рабом']), who: took.map(m => m.id), gs: [A.id, B.id], causes: ev ? [ev] : undefined }).id;
  for (const m of took) {
    join(S, m, A, A.leader); m.captive = { from: B.id, fromName: B.name, by: A.id, t: S.tick, ev: cev }; C.taken++;
    bio(S, m, 'battle', `Уведён${fem(m, '', 'а')} в плен в «${A.name}»`, cev);
  }
  const k2 = key(A.id, B.id); S.hostility[k2] = clamp((S.hostility[k2] || 0) + 0.15, 0, 2);
}
// the month of a village that holds captives and thralls: ransom, escape, thraldom, freedom
function captivesMonth(S, g) {
  if (!g.home || g.dead) return;
  const C = capStats(S), L = S._a.get(g.leader), yearly = S.tick % 360 < 30;
  for (const id of g.members.slice()) {
    const a = S._a.get(id); if (!a) continue;
    if (a.captive) {
      const cp = a.captive, B = S._g.get(cp.from), home = B && !B.dead && B.home ? B : null;
      a.status = Math.min(a.status, 0.2);
      // the kin pay the ransom: grain from the village's store
      const kin = home && home.members.some(x => { const k = S._a.get(x); return k && (k.id === a.father || k.id === a.mother || k.id === a.spouse || k.father === a.id || k.mother === a.id); });
      if (home && home.treasury >= RANSOM * 2 && rnd(S) < (kin ? 0.2 : 0.06)) {
        home.treasury -= RANSOM; g.treasury += RANSOM * 0.5; if (L) L.wealth += RANSOM * 0.5; C.ransomed++; C.ransomPaid += RANSOM;
        delete a.captive; join(S, a, home, home.leader);
        const k = key(g.id, home.id); if (S.hostility[k]) S.hostility[k] *= 0.85;
        const ev = note(S, 'law', `«${home.name}» выкупает из плена ${nameCase(a, 'accusative')}`, g.home.x, g.home.y, home.hue, { why: sent([`за ${RANSOM} ${pl(RANSOM, 'меру', 'меры', 'мер')} зерна`, kin ? 'родня собрала выкуп' : 'деревня выкупает своих', 'вражда немного остывает']), who: [a.id], gs: [g.id, home.id], causes: cp.ev ? [cp.ev] : undefined });
        bio(S, a, 'move', `Выкуплен${fem(a, '', 'а')} из плена и возвращается в «${home.name}»`, ev.id);
        continue;
      }
      if (home && rnd(S) < 0.01) { C.escaped++; delete a.captive; join(S, a, home, home.leader); bio(S, a, 'move', `Бежит из плена домой в «${home.name}»`); note(S, 'law', `${a.name} бежит из плена в «${g.name}» домой`, a.x, a.y, home.hue, { who: [a.id], gs: [g.id, home.id] }); continue; }
      // a year without ransom: a thrall
      if (S.tick - cp.t >= 360) {
        a.thrall = { by: g.id, from: cp.from, fromName: cp.fromName, t: S.tick }; delete a.captive; C.thralls++;
        const ev = note(S, 'law', `${a.name} из «${cp.fromName}» остаётся в «${g.name}» рабом`, g.home.x, g.home.y, g.hue, { why: sent(['за год никто не выкупил', 'теперь работает на чужих и голоса не имеет']), who: [a.id], gs: [g.id], causes: cp.ev ? [cp.ev] : undefined });
        bio(S, a, 'law', `Никто не выкупил: ${fem(a, 'становится рабом', 'становится рабыней')} в «${g.name}»`, ev.id);
      }
      continue;
    }
    if (!a.thrall) continue;
    a.status = Math.min(a.status, 0.3);
    if (!yearly) continue;
    const th = a.thrall, B = S._g.get(th.from), home = B && !B.dead && B.home ? B : null;
    // freed: by a kindly ruler, or after long years in the village
    if ((L && L.coop > 0.6 && rnd(S) < 0.1) || S.tick - th.t > 360 * THRALL_FREE) {
      delete a.thrall; C.freed++;
      const ev = note(S, 'law', `${L ? `${L.name} ${fem(L, 'отпускает', 'отпускает')}` : `«${g.name}» отпускает`} на волю ${nameCase(a, 'accusative')}`, a.x, a.y, g.hue, { why: S.tick - th.t > 360 * THRALL_FREE ? `${a.name} прожил${fem(a, '', 'а')} в «${g.name}» ${THRALL_FREE} лет и стал${fem(a, '', 'а')} своим` : `${L ? L.name : 'вождь'} ${fem(L || a, 'добр', 'добра')} к людям`, who: [a.id], gs: [g.id] });
      bio(S, a, 'law', `Отпущен${fem(a, '', 'а')} на волю в «${g.name}»`, ev.id); continue;
    }
    // a thrall without a family here may run home
    if (home && !a.spouse && Math.hypot(home.home.x - g.home.x, home.home.y - g.home.y) < 500 && rnd(S) < 0.05) {
      C.escaped++; delete a.thrall; join(S, a, home, home.leader); bio(S, a, 'move', `Бежит из рабства домой в «${home.name}»`);
      note(S, 'law', `${a.name} бежит из рабства в «${g.name}» домой в «${home.name}»`, a.x, a.y, home.hue, { who: [a.id], gs: [g.id, home.id] });
    }
  }
}
// for the observer
function captivesView(S, g) {
  if (!g) return null;
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean);
  return { pit: (g.builds || []).some(b => b.kind === 'pit' && b.state !== 'ruin'), captives: mem.filter(a => a.captive).map(a => ({ id: a.id, name: a.name, from: a.captive.fromName, since: a.captive.t })), thralls: mem.filter(a => a.thrall).map(a => ({ id: a.id, name: a.name, from: a.thrall.fromName, since: a.thrall.t })) };
}
/* ---------- cultures and peoples (К3, see docs/CULTURE.md) ---------- */
// A village has a culture: how it buries its dead, which day it keeps, how it names its children, the sign it wears, what it
// will not eat, what it prides itself on. A daughter village carries its mother's culture away; after a split it changes a
// trait or two on purpose ("we are not like them"). Neighbours borrow from each other through marriages, trade, a common
// faith and the example of the strong, the more readily the more they already share (Axelrod 1997); enemies do not borrow,
// and their signs drift apart (Barth 1969, McElreath et al. 2003). Newcomers bring their own ways; when a third of a
// village comes from one place, the village starts to change. Villages that share most of their culture make a people:
// it names itself after the ancestor of its founding legend, its neighbours name it by its sign. Own people marry each other
// more, ally more readily, quarrel less; with strangers the enmity grows faster (moderately, by the author's decision).
// g.cult: { burial, day, names, color, pattern, taboo, pride, from: { trait: { how, from, t, ev } } }
// a.home0: { g, name, people } — the culture a person grew up in. S.peoples: [{ id, self, exo, villages, born, color }]
const CULT = {
  burial: { opts: ['cemetery', 'threshold', 'mound', 'pyre', 'sea'], name: 'Погребение', words: { cemetery: 'хоронят на общем кладбище', threshold: 'хоронят под порогом родного дома', mound: 'знатных хоронят в курганах', pyre: 'сжигают умерших на костре', sea: 'отпускают умерших в море на лодке' } },
  day: { opts: ['founding', 'fallen', 'harvest'], name: 'Памятный день', words: { founding: 'день основания деревни', fallen: 'день поминовения павших', harvest: 'праздник урожая' } },
  names: { opts: ['ancestors', 'new'], name: 'Имена', words: { ancestors: 'детей называют в честь предков', new: 'детям дают новые имена' } },
  color: { opts: ['ochre', 'blue', 'green', 'white', 'red', 'black'], name: 'Цвет', words: { ochre: 'охра', blue: 'синий', green: 'зелёный', white: 'белый', red: 'красный', black: 'чёрный' } },
  pattern: { opts: ['stripes', 'circles', 'zigzag', 'cross', 'dots'], name: 'Узор', words: { stripes: 'полосы', circles: 'круги', zigzag: 'зигзаг', cross: 'крест', dots: 'точки' } },
  taboo: { opts: ['none', 'goat'], name: 'Запрет', words: { none: 'запретов на пищу нет', goat: 'козлятину не едят' } },
  pride: { opts: ['honor', 'peace'], name: 'Чем гордятся', words: { honor: 'честью: за кровь платят кровью', peace: 'миром: за кровь берут выкуп' } },
  // Б2: what passes at a wedding (Goody 1973: bridewealth and dowry)
  marry: { opts: ['brideprice', 'dowry'], name: 'Свадьба', words: { brideprice: 'за невесту дают выкуп скотом', dowry: 'за невестой дают приданое' } }
};
const CULT_KEYS = Object.keys(CULT);
// the likeness of two cultures is counted over the first seven traits, as the peoples were calibrated on (К3)
const CULT_SIM_KEYS = CULT_KEYS.filter(k => k !== 'marry');
const COLOR_PEOPLE = { ochre: 'Охряные', blue: 'Синие', green: 'Зелёные', white: 'Белые', red: 'Красные', black: 'Чёрные' };
const PATTERN_PEOPLE = { stripes: 'Полосатые', circles: 'Кольчатые', zigzag: 'Зубчатые', cross: 'Крестовые', dots: 'Пятнистые' };
const COLOR_HEX = { ochre: '#c8913a', blue: '#3f6fb5', green: '#4c8f4a', white: '#e8e4d8', red: '#b8433a', black: '#2d2a28' };
const cultWord = (k, v) => (CULT[k] && CULT[k].words[v]) || '';
const pickH = (k, n) => CULT[k].opts[Math.floor(hash01(n) * CULT[k].opts.length) % CULT[k].opts.length];

// the first culture of a village with no mother: the landscape and the leader suggest it
function newCulture(S, g) {
  const L = S._a.get(g.leader), x = g.home ? g.home.x : g.cx, y = g.home ? g.home.y : g.cy, h = g.id * 97 + 13;
  const shore = terrainAt(S, x, y) === 'shore' || (g.landing && Math.hypot(g.landing.x - x, g.landing.y - y) < 120);
  const c = {
    burial: shore && hash01(h + 1) < 0.35 ? 'sea' : terrainAt(S, x, y) === 'hill' && hash01(h + 2) < 0.5 ? 'mound' : pickH('burial', h + 3),
    day: 'founding', names: pickH('names', h + 4), color: pickH('color', h + 5), pattern: pickH('pattern', h + 6),
    taboo: hash01(h + 7) < 0.25 ? 'goat' : 'none',
    pride: (g.customs || {}).blood === 'revenge' ? 'honor' : (g.customs || {}).blood === 'wergild' ? 'peace' : L && L.coop < 0.4 ? 'honor' : 'peace',
    marry: pickH('marry', h + 8),
    from: {}
  };
  for (const k of CULT_KEYS) c.from[k] = { how: 'own', t: S.tick };
  return c;
}
function cultOf(S, g) { if (!g.cult) g.cult = newCulture(S, g); if (!g.cult.marry) g.cult.marry = pickH('marry', g.id * 97 + 21); return g.cult; }
// a daughter village takes its mother's culture; a split changes the sign and one more trait, to be told apart
function inheritCulture(S, mother, child, how, ev) {
  if (!mother || !child) return;
  const m = cultOf(S, mother), c = Object.assign({}, m, { from: {} });
  for (const k of CULT_KEYS) c.from[k] = { how: 'mother', from: mother.name, t: S.tick, ev: ev && ev.id };
  if (how === 'schism') {
    const rest = CULT_KEYS.filter(k => k !== 'color'), i0 = Math.floor(hash01(child.id * 31) * rest.length) % rest.length;
    const changed = ['color', rest[i0], rest[(i0 + 2) % rest.length]];
    for (const k of changed) { const opts = CULT[k].opts.filter(v => v !== c[k]); c[k] = opts[Math.floor(hash01(child.id + k.length) * opts.length) % opts.length]; c.from[k] = { how: 'apart', from: mother.name, t: S.tick, ev: ev && ev.id }; }
  }
  child.cult = c; child.motherG = mother.id;
  if (how === 'schism') S.stats.cult_apart = (S.stats.cult_apart || 0) + 1;
}
// how much two villages share, 0..1
function cultSim(a, b) { if (!a || !b) return 0; let n = 0; for (const k of CULT_SIM_KEYS) if (a[k] === b[k]) n++; return n / CULT_SIM_KEYS.length; }
function changeTrait(S, g, k, v, how, from, ev) {
  const c = cultOf(S, g), old = c[k]; if (old === v) return;
  c[k] = v; c.from[k] = { how, from, t: S.tick, ev };
  S.stats.cultChanges = (S.stats.cultChanges || 0) + 1; S.stats['cult_' + how] = (S.stats['cult_' + how] || 0) + 1;
  const what = k === 'color' || k === 'pattern' ? `носят ${k === 'color' ? 'цвет' : 'узор'}: ${cultWord(k, v)}` : cultWord(k, v);
  const why = how === 'borrowed' ? `перенимают у «${from}»` : how === 'migrants' ? `так принято у пришлых из «${from}», а их в деревне уже треть` : how === 'enemy' ? `чтобы не походить на врагов из «${from}»` : 'новый обычай';
  note(S, 'culture', `В «${g.name}» теперь ${what}: ${why}`, g.home ? g.home.x : g.cx, g.home ? g.home.y : g.cy, g.hue, { gs: [g.id], causes: ev ? [ev] : undefined, trait: k });
}

/* ---------- a year of culture ---------- */
function cultureYear(S) {
  const vs = S.groups.filter(g => g.home && !g.dead);
  for (const g of vs) cultOf(S, g);
  for (const g of vs) {
    const c = g.cult;
    // neighbours: contact through marriages, trade and a common faith; enemies give nothing and push the sign apart
    for (const o of vs) {
      if (o === g) continue;
      const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d > 350) continue;
      const k = key(g.id, o.id), h = S.hostility[k] || 0;
      if (h > 0.4) {
        if (c.color === o.cult.color && hash01(S.tick + g.id * 7 + o.id) < 0.3) { const opts = CULT.color.opts.filter(v => v !== o.cult.color); changeTrait(S, g, 'color', opts[Math.floor(hash01(g.id + S.tick) * opts.length) % opts.length], 'enemy', o.name); }
        continue;
      }
      const contact = Math.min(3, (S.kinTies || {})[k] || 0) * 0.5 + (S.routes[k] ? 1 : 0) + (o.faith && o.faith === g.faith ? 0.5 : 0) + (allied(S, g.id, o.id) ? 0.5 : 0);
      if (!contact) continue;
      const prestige = o.members.length > g.members.length * 1.3 ? 1.5 : 1;
      // Axelrod: those with nothing in common do not learn from each other; the more they share, the more they borrow
      const sim = cultSim(c, o.cult); if (sim < 2 / 7) continue;
      const p = 0.012 * contact * sim * prestige;
      for (const t of CULT_KEYS) if (c[t] !== o.cult[t] && hash01(S.tick * 13 + g.id * 31 + o.id * 7 + t.length * 101) < p) { changeTrait(S, g, t, o.cult[t], 'borrowed', o.name); break; }
    }
    // newcomers: when a third of the adults grew up in one other village, its ways start to take hold
    const by = {};
    for (const id of g.members) { const a = S._a.get(id); if (a && a.age >= 16 && a.home0 && a.home0.g !== g.id) by[a.home0.g] = (by[a.home0.g] || 0) + 1; }
    const adults = g.members.filter(id => { const a = S._a.get(id); return a && a.age >= 16; }).length;
    for (const oid in by) {
      if (by[oid] < adults / 3) continue;
      const src = S._g.get(+oid), sc = src && src.cult; if (!sc) continue;
      const t = CULT_KEYS.find(k => c[k] !== sc[k]); if (t && hash01(S.tick + g.id * 3) < 0.25) changeTrait(S, g, t, sc[t], 'migrants', src.name);
    }
    // innovation, rarely
    // the sign (colour, pattern) is not innovated: it changes by a split, against an enemy or by joining a people
    const inner = CULT_KEYS.filter(k => k !== 'color' && k !== 'pattern');
    if (hash01(S.tick * 7 + g.id * 131) < 0.01) { const t = inner[Math.floor(hash01(S.tick + g.id) * inner.length) % inner.length]; const opts = CULT[t].opts.filter(v => v !== c[t]); changeTrait(S, g, t, opts[Math.floor(hash01(g.id * S.tick) * opts.length) % opts.length], 'new'); }
  }
  peoplesYear(S, vs);
  mythsTravel(S, vs);
}

/* ---------- peoples ---------- */
// villages with the same sign (colour and pattern) and at least five of the seven traits in common are of one people; a people keeps its identity while most of its
// villages stay together
function peoplesYear(S, vs) {
  const parent = new Map(vs.map(g => [g.id, g.id])), find = x => { while (parent.get(x) !== x) x = parent.get(x); return x; };
  // Barth: a people knows its own by the sign — the same colour and pattern — and by most of the other customs
  const same = (a, b) => a.color === b.color && a.pattern === b.pattern && cultSim(a, b) >= 4 / 7 - 1e-9;
  for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) if (same(vs[i].cult, vs[j].cult)) parent.set(find(vs[i].id), find(vs[j].id));
  const groups = new Map(); for (const g of vs) { const r = find(g.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(g); }
  const old = S.peoples || [], next = [], used = new Set();
  for (const gs of groups.values()) {
    const pop = gs.reduce((s, g) => s + g.members.length, 0);
    // a people is two villages or more, or one big village (40 people and more) that keeps to itself
    // С2: a village that still wears its homeland's sign is a people of its own from the first year
    const homelandSign = gs.length === 1 && gs[0].cult && gs[0].cult.from && gs[0].cult.from.color && gs[0].cult.from.color.how === 'homeland';
    if (gs.length < 2 && pop < 40 && !homelandSign) { for (const g of gs) g.people = null; continue; }
    const ids = gs.map(g => g.id);
    let best = null, bv = 0;
    for (const p of old) { if (used.has(p.id)) continue; const v = p.villages.filter(id => ids.includes(id)).length; if (v > bv) { bv = v; best = p; } }
    let p;
    if (best && bv * 2 >= Math.min(best.villages.length, ids.length)) { p = best; used.add(p.id); p.villages = ids; }
    else {
      // the self-name comes from the founder in the founding legend of the eldest village whose name no other people bears
      const taken = new Set(old.concat(next).map(q => q.self)), byAge = gs.slice().sort((a, b) => a.founded - b.founded);
      let eldest = byAge[0], origin = null, self = null;
      for (const v of byAge) {
        const o = (v.myths || []).find(y => y.kind === 'origin') || (v.mem || []).find(m => m.kind === 'origin');
        const hp = o && o.hero && personOf(S, o.hero), nm = `Дети ${hp ? nameCase(hp, 'genitive') : (o && o.heroName) || v.founder}`;
        if (!taken.has(nm)) { eldest = v; origin = o; self = nm; break; }
      }
      if (!self) self = `Люди «${eldest.name}»`;
      p = { id: (S.peopleId = (S.peopleId || 0) + 1), self, exo: COLOR_PEOPLE[eldest.cult.color], villages: ids, born: S.tick, color: eldest.cult.color };
      S.stats.peoplesBorn = (S.stats.peoplesBorn || 0) + 1;
      p.exo = exoName(gs, next);
      log(S, 'culture', `Складывается народ: ${p.self} — так они зовут себя, а соседи зовут их ${p.exo}. Это ${gs.map(g => `«${g.name}»`).join(', ')}`, eldest.home.x, eldest.home.y, eldest.hue, { why: sent([`у этих деревень общие обычаи: ${CULT_KEYS.filter(k => gs.every(g => g.cult[k] === eldest.cult[k])).map(k => cultWord(k, eldest.cult[k])).slice(0, 3).join(', ')}`, origin ? `и общее предание об основании: ${origin.heroName}` : '', 'свои узнают своих по цвету и узору']), gs: ids, causes: origin && origin.ev ? [origin.ev] : undefined });
    }
    // neighbours name a people by its colour; when another people already has that name, by its pattern
    const big = gs.slice().sort((a, b) => b.members.length - a.members.length)[0].cult;
    p.exo = exoName(gs, next); p.color = big.color; p.pattern = big.pattern;
    for (const g of gs) g.people = p.id;
    next.push(p);
  }
  for (const g of S.groups) if (!next.some(p => p.villages.includes(g.id))) g.people = null;
  S.peoples = next;
}
function exoName(gs, others) {
  const big = gs.slice().sort((a, b) => b.members.length - a.members.length)[0].cult, used = new Set(others.map(q => q.exo));
  return !used.has(COLOR_PEOPLE[big.color]) ? COLOR_PEOPLE[big.color] : !used.has(PATTERN_PEOPLE[big.pattern]) ? PATTERN_PEOPLE[big.pattern] : `${COLOR_PEOPLE[big.color]} ${PATTERN_PEOPLE[big.pattern].toLowerCase()}`;
}
const peopleOfG = (S, g) => g && g.people && (S.peoples || []).find(p => p.id === g.people);
// a person's people: the one they grew up in
function peopleOfA(S, a) { const g0 = a && a.home0 && S._g.get(a.home0.g); return (g0 && g0.people) || (a && a.home0 && a.home0.people) || null; }
// marriage: own people draw together, strangers apart (moderately)
function peopleBond(S, f, m) { const pf = peopleOfA(S, f), pm = peopleOfA(S, m); if (!pf || !pm) return 0; return pf === pm ? 0.3 : -0.15; }
// legends travel between villages of one people through marriages and trade (decided for К3)
function mythsTravel(S, vs) {
  for (const g of vs) {
    if (!g.people || !g.myths || !g.myths.length) continue;
    for (const o of vs) {
      if (o === g || o.people !== g.people || !((S.kinTies || {})[key(g.id, o.id)] || S.routes[key(g.id, o.id)])) continue;
      if (hash01(S.tick * 3 + g.id * 17 + o.id) > 0.15) continue;
      const y = g.myths.find(x => x.version !== 'old' && !(o.myths || []).some(z => z.ev === x.ev)); if (!y) continue;
      inheritMyths(S, { myths: [y], name: g.name }, o);
      S.stats.mythTravel = (S.stats.mythTravel || 0) + 1;
    }
  }
}
// the culture a person grows up in (set when they come of age or are born into the world)
function setHome0(S, a, g) { if (a && g) a.home0 = { g: g.id, name: g.name, people: g.people || null }; }
/* ---------- faith of each person, and the character of a faith (В1, see docs/FAITH.md) ---------- */
// Every person holds a faith (a.faith) and a devotion (a.piety, 0..1). A village's faith is its adults' majority. A faith
// has a character: zeal (warm, zealous, fanatic — Iannaccone 1994, Sosis 2000: the stricter, the more committed), its
// stance to unbelievers (open, reserved, hostile) and its mode (Whitehouse 2004: rare intense rites or doctrine and routine).
// Zeal decides the priest's weight: a warm faith's priest blesses, a zealous one's may condemn a ruler, a fanatic one's
// all but rules. A strict faith keeps its people (they leave less) and presses on unbelievers; a hostile and fanatic one
// may drive them out. Offerings are food and goats.
const FAITH_CHAR = {
  zeal: { name: 'Рвение', opts: ['warm', 'zealous', 'fanatic'], words: { warm: 'тёплая', zealous: 'ревностная', fanatic: 'фанатичная' } },
  stance: { name: 'К иноверцам', opts: ['open', 'reserved', 'hostile'], words: { open: 'открыта к иноверцам', reserved: 'сдержанна с иноверцами', hostile: 'враждебна к иноверцам' } },
  mode: { name: 'Уклад', opts: ['rites', 'doctrine'], words: { rites: 'держится на редких сильных обрядах', doctrine: 'держится на учении и частых обрядах' } }
};
const ZEAL_N = { warm: 0, zealous: 1, fanatic: 2 };
const faithOf = (S, id) => id && S.faiths && S.faiths[id];
// a faith's name in the case a sentence needs: the first word («вера», «культ») is declined, the rest stays as it is
const FAITH_HEAD = { 'вера': { gen: 'веры', dat: 'вере', acc: 'веру', ins: 'верой', pre: 'вере' }, 'культ': { gen: 'культа', dat: 'культу', acc: 'культ', ins: 'культом', pre: 'культе' } };
function faithCase(f, c) { const n = (f && f.name) || ''; const i = n.indexOf(' '), head = i < 0 ? n : n.slice(0, i), forms = FAITH_HEAD[head.toLowerCase()]; return forms && forms[c] ? forms[c] + (i < 0 ? '' : n.slice(i)) : n; }
// the character of a newborn faith: hardship and a hard leader make it fervent; a people proud of honour and a lost war make
// it hostile to strangers; a small village keeps rare strong rites, a big one teaches
function faithCharacter(S, g, L) {
  const h = (g.id || 1) * 53 + S.tick;
  const hard = (g.trauma || 0) + (g.warsLost || 0) + (g.famY !== undefined ? 1 : 0);
  const z = hash01(h + 1) + 0.15 * Math.min(2, hard) + (L ? 0.15 * (L.ambition - L.coop) : 0);
  const s = hash01(h + 2) + ((g.cult && g.cult.pride === 'honor') ? 0.15 : (g.cult && g.cult.pride === 'peace') ? -0.15 : 0) + 0.1 * Math.min(2, g.warsLost || 0) - (L ? 0.15 * (L.coop - 0.5) : 0);
  return { zeal: z > 0.75 ? 'fanatic' : z > 0.4 ? 'zealous' : 'warm', stance: s > 0.72 ? 'hostile' : s > 0.35 ? 'reserved' : 'open', mode: g.members.length < 15 ? 'rites' : 'doctrine' };
}
function giveCharacter(S, f, g) { if (f && !f.zeal) Object.assign(f, faithCharacter(S, g, g && S._a.get(g.leader))); return f; }
// a person takes a faith; how: 'born', 'village', 'marriage', 'pressure', 'homeland'
function joinFaith(S, a, fid, how, ev) {
  if (!a || a.faith === fid) return;
  const had = a.faith; a.faith = fid;
  if (a.piety === undefined) a.piety = 0.3 + hash01(a.id * 7) * 0.5;
  if (had && fid) { const f = faithOf(S, fid); bio(S, a, 'faith', `Принимает ${f ? faithCase(f, 'acc') : 'новую веру'}${how === 'pressure' ? ': в деревне иноверцу живётся тяжело' : how === 'village' ? ' вместе со своей деревней' : ''}`, ev); a.piety = Math.max(0.2, a.piety * 0.7); }
}
// a whole village turns to a faith: most follow, the devout of the old faith may stay as they are
function villageConvert(S, g, fid, ev) {
  for (const id of g.members) { const a = S._a.get(id); if (!a) continue; if (!a.faith || hash01(a.id * 13 + S.tick) > 0.3 + 0.6 * (a.piety || 0)) joinFaith(S, a, fid, 'village', ev); }
  g.faith = fid;
}
// the yearly round of faith in a village: newcomers without faith take the village's; unbelievers are pressed, by the zeal
// of the faith, to convert; a fanatic and hostile faith drives the devout ones out; the majority decides the village's faith
function faithYear(S) {
  for (const g of S.groups) {
    if (g.dead || !g.home) continue;
    const mem = g.members.map(id => S._a.get(id)).filter(Boolean), adults = mem.filter(a => a.age >= 16);
    const count = {}; for (const a of adults) if (a.faith) count[a.faith] = (count[a.faith] || 0) + 1;
    const top = Object.entries(count).sort((x, y) => y[1] - x[1])[0];
    if (top && top[0] !== g.faith && top[1] > adults.length / 2) {
      const old = faithOf(S, g.faith), nf = faithOf(S, top[0]);
      g.faith = top[0];
      if (old && nf) log(S, 'faith', `В «${g.name}» теперь больше тех, кто держится ${faithCase(nf, 'gen')}, чем ${faithCase(old, 'gen')}`, g.home.x, g.home.y, nf.hue, { why: 'иноверцев в деревне стало больше половины', gs: [g.id] });
    }
    const f = faithOf(S, g.faith); if (!f) continue;
    giveCharacter(S, f, g);
    const press = { warm: 0.03, zealous: 0.08, fanatic: 0.15 }[f.zeal];
    for (const a of mem) {
      if (!a.faith) { joinFaith(S, a, g.faith, 'village'); continue; }
      if (a.faith === g.faith || a.age < 16) continue;
      S.stats.faithMinorityYears = (S.stats.faithMinorityYears || 0) + 1;
      if (f.zeal === 'fanatic' && f.stance === 'hostile' && (a.piety || 0) > 0.6 && a.id !== g.leader && hash01(a.id * 31 + S.tick) < 0.1) {
        const ev = note(S, 'faith', `${a.name} ${fem(a, 'изгнан', 'изгнана')} из «${g.name}»: ${fem(a, 'он', 'она')} не отрекается от своей веры`, a.x, a.y, g.hue, { who: [a.id], gs: [g.id], why: `${f.name} — вера ${FAITH_CHAR.zeal.words[f.zeal]} и ${FAITH_CHAR.stance.words[f.stance]}` });
        bio(S, a, 'exiled', `Изгнан${fem(a, '', 'а')} из «${g.name}» за чужую веру`, ev.id); leave(S, a, 'move'); S.stats.faithExiled = (S.stats.faithExiled || 0) + 1; continue;
      }
      if (hash01(a.id * 17 + S.tick) < press * (1 - 0.6 * (a.piety || 0))) { joinFaith(S, a, g.faith, 'pressure'); S.stats.faithConverted = (S.stats.faithConverted || 0) + 1; }
    }
    // devotion drifts toward the faith's zeal
    // a temple (Б7) keeps the faithful a little more devout
    const target = 0.3 + 0.3 * ZEAL_N[f.zeal] + (g.shrine && g.shrine.form === 'temple' ? 0.05 : 0);
    for (const a of mem) if (a.faith === g.faith) a.piety = clamp((a.piety === undefined ? target : a.piety) + (target - (a.piety || target)) * 0.1, 0, 1);
  }
}
// the priest's weight in an election, by the zeal of the faith
function priestWeight(S, g) { const f = faithOf(S, g.faith); return !f || !f.zeal ? 1.6 : f.zeal === 'warm' ? 1 : f.zeal === 'zealous' ? 1.6 : 2.6; }
// the priest's month: a warm one blesses; a zealous one condemns a godless or a cruel ruler; a fanatic one takes the rule
function priestMonth(S, g, L) {
  const f = faithOf(S, g.faith); if (!f || !f.zeal || !L) return;
  const P = g.members.map(id => S._a.get(id)).find(m => m && m.job === 'pray' && m !== L); if (!P) return;
  if (f.zeal === 'warm') { g.legit = Math.min(1, g.legit + 0.003); return; }
  const cruel = g.tyr && g.tyr.L === L.id && S.tick - g.tyr.t < 360 * 5, godless = (L.piety || 0) < 0.35 || L.faith !== g.faith;
  // a fanatic faith puts the priest's word above the leader's by itself; the others need a cause
  if (S.tick < (g.priestCool || 0) || (!(cruel || godless) && f.zeal !== 'fanatic')) return;
  if (f.zeal === 'zealous' && hash01(S.tick + g.id * 5) < 0.06) {
    g.priestCool = S.tick + 360 * 5; g.legit = Math.max(0.1, g.legit - 0.15);
    for (const id of g.members) { const m = S._a.get(id); if (m && m.faith === g.faith && m !== L) m.res = clamp(m.res + 0.1 * (m.piety || 0.5), 0, 1); }
    const ev = log(S, 'faith', `Жрец ${P.name} осуждает вождя ${nameCase(L, 'accusative')}: ${cruel ? 'он брал хлеб у голодных' : L.faith !== g.faith ? 'он держится чужой веры' : 'он забыл богов'}`, g.home.x, g.home.y, f.hue, { why: sent([`${f.name} — вера ${FAITH_CHAR.zeal.words[f.zeal]}`, 'слово жреца весит много: вождю верят меньше']), who: [P.id, L.id], gs: [g.id], causes: cruel ? [g.tyr.ev] : undefined });
    bond(S, L, P, 'rival', 'осудил меня перед людьми', 0.4, false, ev.id); S.stats.priestCondemn = (S.stats.priestCondemn || 0) + 1;
  } else if (f.zeal === 'fanatic' && P.status > L.status * 0.4 && hash01(S.tick + g.id * 7) < (cruel || godless ? 0.08 : 0.025)) {
    g.priestCool = S.tick + 360 * 5;
    const ev = log(S, 'coup', `Жрец ${P.name} низлагает вождя ${nameCase(L, 'accusative')} и сам правит «${g.name}»`, g.home.x, g.home.y, f.hue, { why: sent([`${f.name} — вера фанатичная: слово жреца выше слова вождя`, cruel ? 'вождь брал хлеб у голодных' : L.faith !== g.faith ? 'вождь держится чужой веры' : godless ? 'вождь забыл богов' : 'вождь правил без совета с жрецом']), who: [P.id, L.id], gs: [g.id], causes: cruel ? [g.tyr.ev] : undefined });
    setLeader(S, g, P); P.wasPriest = true; g.priestRule = true; g.legit = clamp(0.5 + 0.4 * (P.piety || 0.5), 0.3, 0.95);
    powerEvent(S, g, ev.id); bio(S, P, 'coup', `Низлагает вождя ${nameCase(L, 'accusative')} именем веры`, ev.id); bio(S, L, 'deposed', `Низложен${fem(L, '', 'а')} жрецом ${nameCase(P, 'instrumental')}`, ev.id);
    S.stats.priestTakes = (S.stats.priestTakes || 0) + 1;
  }
}
// a strict faith keeps its people; an unbeliever leaves more readily
function faithExit(S, m, g) { const f = faithOf(S, g.faith); if (!f || !f.zeal) return 1; if (m.faith !== g.faith) return 1.3; return f.zeal === 'fanatic' ? 0.6 : f.zeal === 'zealous' ? 0.8 : 1; }
// offerings at the harvest feast: grain, and goats where the faith keeps rare strong rites
function offerings(S, g) {
  const f = faithOf(S, g.faith); if (!f || !f.zeal || !g.home) return;
  const n = g.members.length, grain = n * { warm: 0.1, zealous: 0.25, fanatic: 0.4 }[f.zeal];
  g.treasury = Math.max(0, g.treasury - grain);
  const goat = f.mode === 'rites' && (g.goats || 0) > 3 ? 1 : 0; g.goats = (g.goats || 0) - goat;
  S.stats.offerings = (S.stats.offerings || 0) + grain;
  holyTithe(S, g, grain); priestHouseShare(S, g, grain); // Б7: the monastery's tithe, the priest's share
}
// enmity between two villages of different faiths, by the harder stance of the two: an open faith adds none, a hostile one much
function faithFriction(S, A, B) {
  const st = [faithOf(S, A.faith), faithOf(S, B.faith)].map(f => (f && f.stance) || 'reserved');
  return st.includes('hostile') ? 0.03 : st.includes('reserved') ? 0.01 : 0;
}
// a believer of a strict faith takes the share as it is given (Sosis 2000): the grievance grows slower, the more devout he is
function faithBind(S, m, g) { const f = faithOf(S, g.faith); if (!f || !f.zeal) return 1; if (m.faith !== g.faith) return 1.05; return 1 - { warm: 0, zealous: 0.15, fanatic: 0.3 }[f.zeal] * (m.piety || 0.5); }
// in a fanatic faith the devout vote for the priest
function priestVote(S, g, m, c) { if (c.job !== 'pray') return 0; const f = faithOf(S, g.faith); return f && f.zeal === 'fanatic' && m.faith === g.faith ? 0.5 * (m.piety || 0.5) : 0; }

/* ---------- the cult of a hero and holy places (В2) ---------- */
// A proud legend retold a second time, whose hero lies in a mound or under a stone, may become a cult: the place becomes
// holy to the village's faith (Weber: charisma turns into a rite). Once a year, on the place's day, the devout of every village
// of that faith within a few days' walk go there; pilgrims meet and their villages grow closer (Durkheim). The line the hero
// is told to belong to holds its right to rule more firmly. A battle at a holy place of another faith is a desecration; how
// long it is resented depends on the faith's stance to unbelievers.
const PILGRIM_REACH = 600;
function heroCults(S, g) {
  const f = faithOf(S, g.faith); if (!f || !g.myths) return;
  for (const y of g.myths) {
    // a founder is venerated from the first telling; another hero from the second
    if (y.cult || y.villain || y.version === 'old' || y.step < (y.kind === 'origin' ? 1 : 2) || !y.heroName || !(y.tone === 'win' || y.tone === 'pride')) continue;
    const p = placeById(S, y.place); if (!p || p.sacred) continue;
    if (hash01(S.tick + y.id * 13) > (f.mode === 'rites' ? 0.12 : 0.08)) continue;
    y.cult = true; p.sacred = g.faith; p.hero = y.heroName; p.heroLin = y.claimLin || y.heroLin || null; p.cultSince = S.tick;
    (f.saints || (f.saints = [])).push({ hero: y.heroName, place: p.id, g: g.id, t: S.tick, ev: y.ev });
    S.stats.heroCults = (S.stats.heroCults || 0) + 1;
    const ev = log(S, 'faith', `В «${g.name}» начинают почитать ${y.heroName}: ${p.name} — теперь святое место ${faithCase(f, 'gen')}`, p.x, p.y, f.hue, { why: sent([y.step >= 2 ? `о ${y.heroName} рассказывают уже второе поколение` : `${y.heroName} ${y.heroSex === 'f' ? 'основала' : 'основал'} деревню, и о ${y.heroSex === 'f' ? 'ней' : 'нём'} уже рассказывают предания`, y.text, 'кто почитает героя, тот приходит к его могиле']), gs: [g.id], causes: [y.born || y.ev].filter(Boolean), first: !S.firstCult });
    S.firstCult = true; p.cultEv = ev.id;
  }
}
// the line of a hero who is venerated rules more firmly
function cultLine(S, g, lin) { return lin && (S.places || []).some(p => p.sacred && p.sacred === g.faith && p.heroLin === lin); }
// pilgrimage: on a holy place's day the devout of its faith set out; the walk is a trip in the day plan
function pilgrimages(S) {
  const y = S.tick % 360;
  for (const p of S.places || []) {
    if (!p.sacred || 200 + (p.id * 7) % 60 !== y) continue;
    const f = faithOf(S, p.sacred); if (!f) continue;
    let n = 0;
    for (const g of S.groups) {
      if (g.dead || !g.home || g.faith !== p.sacred || Math.hypot(g.home.x - p.x, g.home.y - p.y) > PILGRIM_REACH) continue;
      const go = g.members.map(id => S._a.get(id)).filter(a => a && a.age >= 16 && a.age < 65 && a.faith === p.sacred && (a.piety || 0) > 0.55 && a.id !== g.leader && !a.war && !a.car && !a.scout && !a.pilgrim).sort((a, b) => (b.piety || 0) - (a.piety || 0)).slice(0, 3);
      for (const a of go) { a.pilgrim = { x: p.x + (a.id % 7) - 3, y: p.y + (a.id % 5) - 2, t0: S.tick, back: false, place: p.id }; (S.pilgrims || (S.pilgrims = [])).push(a.id); n++; }
      if (go.length) { const fk = g.id + ':' + p.id; (S.pilgrimFlow ||= {})[fk] = (S.pilgrimFlow[fk] || 0) + 1; } // Л6: the way pilgrims walk
    }
    if (n) { S.stats.pilgrims = (S.stats.pilgrims || 0) + n; note(S, 'faith', `${n} ${pl(n, 'паломник идёт', 'паломника идут', 'паломников идут')} к святому месту ${p.name} — почтить ${p.hero}`, p.x, p.y, f.hue, { gs: [], causes: p.cultEv ? [p.cultEv] : undefined }); }
  }
}
// every day: pilgrims arrive, meet, leave a gift and walk home; lodged in a hostel (Б7) they come back more devout
function pilgrimDay(S) {
  if (!S.pilgrims || !S.pilgrims.length) return;
  const at = {};
  for (const id of S.pilgrims.slice()) {
    const a = S._a.get(id); if (!a || !a.pilgrim) { S.pilgrims = S.pilgrims.filter(x => x !== id); continue; }
    const P = a.pilgrim, g = S._g.get(a.group);
    if (!P.back) {
      if (Math.hypot(a.x - P.x, a.y - P.y) < 30 || S.tick - P.t0 > 10) { P.back = true; a.wealth -= Math.min(1, Math.max(0, a.wealth)); a.piety = Math.min(1, (a.piety || 0.5) + (hostelGuest(S, placeById(S, P.place), a) ? 0.08 : 0.05)); (at[P.place] || (at[P.place] = [])).push(a); }
    } else if (!g || !g.home || Math.hypot(a.x - g.home.x, a.y - g.home.y) < 40 || S.tick - P.t0 > 24) { delete a.pilgrim; S.pilgrims = S.pilgrims.filter(x => x !== id); }
  }
  // those who met at the holy place: trust between them, and their villages cool their quarrels
  for (const k in at) { const ps = at[k]; for (const a of ps) for (const b of ps) if (a !== b) { bump(a, b, 0.05); if (a.group !== b.group) { const hk = key(a.group, b.group); if (S.hostility[hk]) S.hostility[hk] *= (placeById(S, +k) || {}).hostel ? 0.95 : 0.97; } } }
}
// a battle at a holy place of another faith: its believers remember the desecration as long as their stance makes them
function desecration(S, x, y, attacker, ev) {
  for (const p of S.places || []) {
    if (!p.sacred || p.sacred === attacker.faith || Math.hypot(p.x - x, p.y - y) > 120) continue;
    const f = faithOf(S, p.sacred); if (!f) continue;
    const w = { open: 0.4, reserved: 0.8, hostile: 1.4 }[f.stance || 'reserved'];
    S.stats.desecrations = (S.stats.desecrations || 0) + 1;
    const dev = log(S, 'faith', `Святое место ${p.name} осквернено: у могилы ${p.hero} бьётся войско «${attacker.name}»`, p.x, p.y, f.hue, { why: sent([`${f.name} ${FAITH_CHAR.stance.words[f.stance || 'reserved']}`, f.stance === 'hostile' ? 'такое не прощают никогда' : f.stance === 'open' ? 'обиду помнят, но не держат зла на всех иноверцев' : 'обиду будут помнить долго']), gs: [attacker.id], causes: [ev.id] });
    for (const g of S.groups) if (!g.dead && g.faith === p.sacred && g !== attacker) remember(S, g, { ev: dev.id, kind: 'blood', tone: 'loss', w, what: `осквернение святого места ${p.name}`, other: attacker.id, place: p.id });
  }
}

/* ---------- conversions, schisms, holy war (В3) ---------- */
// Faiths move: a spouse takes the partner's faith; a taught and fervent faith sends wandering priests to its neighbours;
// a leader of little devotion takes a strong neighbour's faith for an alliance (and his own priest may condemn him); a
// village more devout than its faith, or whose priest lost to the leader, breaks off a hotter branch; hot branches cool
// with time (Stark & Finke 2000: sects are born hot and cool into churches). A hostile faith goes to war against
// unbelievers more readily, an open one less; a desecrated holy place is named among the causes.
const SECT_NAMES = ['истинная', 'ревнителей', 'чистая', 'обновлённая', 'старая'];
// a branch of a faith: one step hotter (a sect) or the old ways kept
function branchFaith(S, f, g, hotter) {
  const id = 'f' + (Object.keys(S.faiths).length + 1), zi = Math.max(0, Math.min(2, ZEAL_N[f.zeal || 'warm'] + (hotter ? 1 : -1)));
  const tag = SECT_NAMES[Math.floor(hash01(S.tick + g.id) * SECT_NAMES.length) % SECT_NAMES.length];
  S.faiths[id] = Object.assign({}, f, { name: `${f.name} (${tag})`, zeal: FAITH_CHAR.zeal.opts[zi], founded: S.tick, by: g.id, parent: f.id || null, hue: ((f.hue || 0) + 40) % 360, saints: (f.saints || []).slice() });
  if (hotter && f.stance === 'open' && hash01(S.tick * 3 + g.id) < 0.5) S.faiths[id].stance = 'reserved';
  return id;
}
function faithMoves(S) {
  const vs = S.groups.filter(g => g.home && !g.dead && g.faith);
  for (const g of vs) {
    const f = faithOf(S, g.faith); if (!f || !f.zeal) continue;
    const mem = g.members.map(id => S._a.get(id)).filter(Boolean), L = S._a.get(g.leader);
    // spouses of different faiths: the less devout comes over, now and then
    for (const a of mem) { const sp = a.spouse && S._a.get(a.spouse); if (sp && sp.faith && a.faith && sp.faith !== a.faith && (a.piety || 0) < (sp.piety || 0) && hash01(a.id * 5 + S.tick) < 0.05) { joinFaith(S, a, sp.faith, 'marriage'); S.stats.faithByMarriage = (S.stats.faithByMarriage || 0) + 1; } }
    // a wandering priest: a taught and fervent faith goes to its neighbours of other faiths
    if (f.mode === 'doctrine' && f.zeal !== 'warm' && hash01(S.tick + g.id * 41) < (f.zeal === 'fanatic' ? 0.12 : 0.06)) {
      const T = vs.filter(o => o !== g && o.faith !== g.faith && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 420 && (S.hostility[key(g.id, o.id)] || 0) < 0.6).sort((p, q) => Math.hypot(p.home.x - g.home.x, p.home.y - g.home.y) - Math.hypot(q.home.x - g.home.x, q.home.y - g.home.y))[0];
      const P = mem.find(m => m.job === 'pray') || mem.filter(m => m.faith === g.faith && m.age >= 25 && m.id !== g.leader).sort((p, q) => (q.piety || 0) - (p.piety || 0))[0];
      if (T && P) {
        const tm = T.members.map(id => S._a.get(id)).filter(a => a && a.age >= 16 && (a.piety || 0) < 0.5);
        const won = tm.filter(a => hash01(a.id * 7 + S.tick) < 0.3); for (const a of won) joinFaith(S, a, g.faith, 'mission');
        S.stats.missions = (S.stats.missions || 0) + 1; S.stats.missionConverts = (S.stats.missionConverts || 0) + won.length;
        const TL = S._a.get(T.leader);
        if (TL && (TL.piety || 0) < 0.35 && TL.coop > 0.55 && hash01(TL.id + S.tick) < 0.3) { joinFaith(S, TL, g.faith, 'mission'); }
        note(S, 'faith', `${P.name} приходит в «${T.name}» проповедовать ${faithCase(f, 'acc')}${won.length ? `: ${won.length} ${pl(won.length, 'человек принимает', 'человека принимают', 'человек принимают')} новую веру` : ', но его не слушают'}`, T.home.x, T.home.y, f.hue, { who: [P.id], gs: [T.id, g.id], why: `${f.name} — вера ${FAITH_CHAR.zeal.words[f.zeal]}, держится на учении: её несут к соседям` });
      }
    }
    // a schism: a village more devout than its faith, or whose priest lost to the leader, breaks off a hotter branch;
    // a village gone cold keeps «the old ways» of a fanatic faith
    const piety = mem.reduce((s, a) => s + (a.faith === g.faith ? (a.piety || 0.5) : 0), 0) / Math.max(1, mem.filter(a => a.faith === g.faith).length);
    const expect = 0.3 + 0.3 * ZEAL_N[f.zeal], lost = g.priestCool && g.priestCool > S.tick && L && L.job !== 'pray';
    const hot = piety > expect + 0.2 || lost, cold = f.zeal === 'fanatic' && piety < expect - 0.3;
    const share = vs.filter(o => o.faith === g.faith).length;
    if ((hot || cold) && share >= 2 && mem.length >= 8 && hash01(S.tick * 11 + g.id) < 0.03) {
      const nid = branchFaith(S, f, g, hot), nf = S.faiths[nid];
      villageConvert(S, g, nid);
      S.stats.schismsFaith = (S.stats.schismsFaith || 0) + 1;
      const ev = log(S, 'faith', `Раскол веры: «${g.name}» откалывается от ${faithCase(f, 'gen')} — теперь у неё своя ${nf.name}`, g.home.x, g.home.y, nf.hue, { why: sent([hot ? (lost ? 'жрец проиграл спор с вождём, и самые набожные пошли за жрецом' : 'деревня горячее в вере, чем её единоверцы') : 'деревня остыла и держится старины, не желая прежнего рвения', `новая ветвь ${FAITH_CHAR.zeal.words[nf.zeal]}`]), gs: [g.id] });
      for (const o of vs) if (o !== g && o.faith === f.id) for (const id of o.members) { const a = S._a.get(id); if (a && hot && (a.piety || 0) > 0.8 && hash01(a.id + S.tick) < 0.2) joinFaith(S, a, nid, 'schism', ev.id); }
      for (const o of vs) if (o !== g && (o.faith === f.id)) S.hostility[key(g.id, o.id)] = Math.max(S.hostility[key(g.id, o.id)] || 0, f.stance === 'hostile' ? 0.6 : 0.3);
    }
  }
  // hot faiths cool with time: a fanatic or a zealous faith may grow one step warmer after a generation
  for (const id in S.faiths || {}) { const f = S.faiths[id]; if (!f.zeal || f.zeal === 'warm' || S.tick - (f.cooled || f.founded || 0) < 360 * 30) continue; if (hash01(S.tick + id.length * 97) < 0.05) { f.zeal = FAITH_CHAR.zeal.opts[ZEAL_N[f.zeal] - 1]; f.cooled = S.tick; S.stats.faithCooled = (S.stats.faithCooled || 0) + 1; } }
}
// a leader of little devotion takes the faith of a strong neighbour for an alliance or protection
function convertForAlliance(S, g, ally, ev) {
  const L = S._a.get(g.leader); if (!L || !ally.faith || ally.faith === L.faith || (L.piety || 0) > 0.5 || ally.members.length < g.members.length || hash01(L.id * 3 + S.tick) > 0.4) return;
  const f = faithOf(S, ally.faith);
  joinFaith(S, L, ally.faith, 'alliance', ev);
  S.stats.rulerConverts = (S.stats.rulerConverts || 0) + 1;
  log(S, 'faith', `Вождь ${L.name} принимает ${faithCase(f, 'acc')} ради союза с «${ally.name}»`, g.home ? g.home.x : g.cx, g.home ? g.home.y : g.cy, f.hue, { why: sent(['в вере вождь не горяч, а сильный сосед нужен', 'деревня может пойти за ним — или осудить его']), who: [L.id], gs: [g.id, ally.id], causes: ev ? [ev] : undefined });
}
// how much a faith makes a war on unbelievers worthwhile, and the words for it
function holyWar(S, A, B) {
  const f = faithOf(S, A.faith); if (!f || !f.zeal || !B.faith || B.faith === A.faith) return { k: 1 };
  const des = (A.mem || []).find(m => m.other === B.id && /осквернение/.test(m.what || ''));
  const k = ({ open: 0.8, reserved: 1.1, hostile: 1.5 }[f.stance || 'reserved']) * (f.zeal === 'fanatic' ? 1.2 : 1) * (des ? 1.3 : 1);
  return { k, why: f.stance === 'hostile' || des ? (des ? `«${B.name}» осквернили святое место` : `«${B.name}» — иноверцы, а ${f.name} ${FAITH_CHAR.stance.words.hostile}`) : null, ev: des && des.ev, holy: f.stance === 'hostile' || !!des };
}
/* ---------- Б6: power and fortifications — from the watchtower to the wooden castle ---------- */
// The ladder grows with danger and with power. A watchtower where raiders come: the village is not caught asleep. A bank
// and ditch thrown up behind the palisade where raids come again and again. A hillfort on a height that several friendly
// villages share as a refuge: in a raid the people and their stores go up there (the Slavic «городище», the ringforts of
// the north; Brather 2001). And the motte-and-bailey castle of a lord with tributaries, raised in weeks by their forced
// labour (the corvée, Higham & Barker 1992): it doubles his defence and lets him take more, and it is the first thing
// that rebels storm and burn. The data goes to the map (Gemini); the rules are here.
Object.assign(BUILD_KINDS, {
  tower: { fp: [5, 5], wood: 4, stone: 0, need: 25, life: 25, word: 'дозорная вышка', phases: BUILD_KINDS.workshop.phases, repair: BUILD_KINDS.workshop.repair, owners: ['community'], place: ['edge'] },
  rampart: { fp: [40, 4], wood: 0, stone: 0, need: 140, life: 80, word: 'вал и ров', phases: [['dig', 0.6], ['bank', 0.95], ['finish', 1]], owners: ['community'], place: ['edge'] },
  hillfort: { fp: [40, 40], wood: 12, stone: 0, need: 220, life: 60, word: 'городище', phases: [['dig', 0.45], ['bank', 0.8], ['posts', 1]], repair: BUILD_KINDS.workshop.repair, owners: ['chief', 'community'], place: ['hill'] },
  castle: { fp: [24, 24], wood: 12, stone: 0, need: 420, life: 50, word: 'деревянный замок на насыпи', phases: [['motte', 0.5], ['bailey', 0.8], ['tower', 1]], repair: BUILD_KINDS.workshop.repair, owners: ['chief'], place: ['center'] }
});
const FORT_WORKS = new Set(['tower', 'rampart', 'hillfort', 'castle']);
function fortStats(S) { return S.stats.forts || (S.stats.forts = { tower: 0, rampart: 0, hillfort: 0, castle: 0, corveeMonths: 0, refuge: 0, stormed: 0, castleDefence: 0, hoarded: 0, gifts: 0, giftsGiven: 0, stingy: 0, hoardLooted: 0, hoardSeized: 0 }); }
const fortOf = (g, kind) => g && (g.builds || []).find(b => b.kind === kind && b.state !== 'ruin');
// the hillfort that shelters a village: its own, or one of an ally, of its state or of its people within reach
function refugeFor(S, g) {
  let best = null, bd = 320;
  for (const o of S.groups) {
    if (!o.home || o.dead) continue; const h = fortOf(o, 'hillfort'); if (!h) continue;
    if (o !== g && !allied(S, o.id, g.id) && !(g.state && g.state === o.state) && !(g.people && g.people === o.people)) continue;
    const d = Math.hypot(h.x - g.home.x, h.y - g.home.y); if (d < bd) { bd = d; best = h; }
  }
  return best;
}
// the defence a village's works add (from defence): a tower forewarns, a rampart makes the palisade count for more, a
// castle doubles the lord's defence
function fortDefence(S, g, covered) {
  let k = 1;
  if (fortOf(g, 'tower')) k *= 1.15;
  if (covered && fortOf(g, 'rampart')) k *= 1.6 / 1.35;
  if (fortOf(g, 'castle')) { k *= 2; fortStats(S).castleDefence++; }
  return k;
}
/* ---------- starting the works (from jobs) ---------- */
function fortSite(S, g, threat) {
  const n = g.members.length, L = S._a.get(g.leader); if (!L || !g.home) return null;
  // homes first, as for the mill (Б3б)
  if (livingHouses(g).length < (g.wantH || 0)) return null;
  const vassals = S.groups.filter(o => !o.dead && o.home && o.lord === g.id);
  // a castle: a lord with two tributaries or more, of a ruling line or ambitious, with the timber
  if (!fortOf(g, 'castle') && vassals.length >= 2 && (g.dynasty || L.ambition > 0.6) && g.wood >= BUILD_KINDS.castle.wood + 4) {
    const site = placeBy(S, g, 'castle') || null;
    if (site) return { ...site, owner: { type: 'chief', id: L.id }, corvee: vassals.map(v => v.id) };
  }
  // a hillfort: a village under threat, strong enough and with friends to share it, where none shelters it yet
  if (!refugeFor(S, g) && threat > 0.5 && n >= 20 && g.wood >= BUILD_KINDS.hillfort.wood + 6 && S.groups.some(o => o !== g && o.home && !o.dead && (allied(S, o.id, g.id) || (g.people && o.people === g.people)))) {
    // on a hill if there is one near, else a ring of bank and ditch on open ground
    const t = placeBy(S, g, 'tower'), site = placeBy(S, g, 'hillfort') || (t && { ...t, kind: 'hillfort', need: BUILD_KINDS.hillfort.need }); if (site) return { ...site, owner: { type: 'chief', id: L.id } };
  }
  // a bank and ditch behind the palisade where raids keep coming
  if (!fortOf(g, 'rampart') && g.fortifications && g.fortifications.length && n >= 18 && (S.tick - (g.raided || -1e9) < 360 * 5 || threat > 0.9)) {
    const w = g.fortifications[0], mid = w.segments && w.segments[0] ? { x: (w.segments[0].a.x + w.segments[0].b.x) / 2, y: (w.segments[0].a.y + w.segments[0].b.y) / 2 } : g.home;
    return { kind: 'rampart', x: mid.x, y: mid.y, angle: 0, prog: 0, need: BUILD_KINDS.rampart.need };
  }
  // a watchtower where danger is near
  if (!fortOf(g, 'tower') && threat > 0.4 && n >= 10 && g.wood >= BUILD_KINDS.tower.wood + 4) {
    const site = placeBy(S, g, 'tower'); if (site) return site;
  }
  return null;
}
/* ---------- the tribute treasury and the gifts to the retinue ---------- */
// Part of the tribute is not eaten: it is kept as the lord's treasure — fine tools, cloth, silver (here counted in grain).
// A lord is a ring-giver: once a year he gives from it to his warriors and binds them to him (Beowulf's «hringa
// bryttan»; Mauss 1925 on the gift). A stingy lord hoards, and his retinue grumbles. In a coup the treasure is seized; a
// victor carries it off.
function fortHoard(S, lord, f) { const h = f * 0.3; lord.treasury -= h; lord.hoard = (lord.hoard || 0) + h; fortStats(S).hoarded += h; }
function retinueOf(S, g, L) { return g.members.map(id => S._a.get(id)).filter(m => m && m !== L && m.age >= 16 && m.age < 55 && !m.captive && !m.thrall && (m.job === 'guard' || (m.xp && m.xp.guard >= 0.5))).sort((a, b) => ((b.xp && b.xp.guard) || 0) - ((a.xp && a.xp.guard) || 0)).slice(0, 8); }
function hoardYear(S, g) {
  const L = S._a.get(g.leader); if (!L || (g.hoard || 0) < 3) return;
  const F = fortStats(S), ret = retinueOf(S, g, L); if (!ret.length) return;
  const share = clamp(0.25 + 0.5 * L.coop - 0.3 * Math.max(0, L.ambition - 0.5), 0.1, 0.8), give = g.hoard * share;
  g.hoard -= give; F.gifts++; F.giftsGiven += give;
  for (const m of ret) { m.wealth += give / ret.length; bump(m, L, 0.03 + 0.1 * share); m.res = clamp((m.res || 0) - 0.05 * share, 0, 1); }
  if (share < 0.3) {
    F.stingy++; for (const m of ret) m.res = clamp((m.res || 0) + 0.05, 0, 1);
    if (g.hoard > 20 && !g.stingyT) { g.stingyT = S.tick; note(S, 'gov', `${L.name} копит казну дани, дружина в «${g.name}» ропщет`, g.home.x, g.home.y, g.hue, { why: sent([`в казне ${Math.round(g.hoard)} ${pl(Math.round(g.hoard), 'мера', 'меры', 'мер')} добра`, 'вождь дарит воинам мало', 'щедрого вождя любят, скупого терпят']), who: [L.id], gs: [g.id] }); }
  } else if (give >= 4) note(S, 'gov', `${L.name} ${fem(L, 'одаривает', 'одаривает')} дружину из казны дани`, g.home.x, g.home.y, g.hue, { why: sent([`${ret.length} ${pl(ret.length, 'воин получает', 'воина получают', 'воинов получают')} дары`, 'щедрый вождь крепко держит своих людей']), who: [L.id].concat(ret.map(m => m.id)), gs: [g.id] });
}
// a victor carries off the beaten lord's treasure (from battle)
function hoardLoot(S, A, B) { if (!(B.hoard > 0)) return; const t = B.hoard * 0.6; B.hoard -= t; A.hoard = (A.hoard || 0) + t; fortStats(S).hoardLooted += t; }
/* ---------- the corvée: tributaries build the lord's castle (monthly) ---------- */
function fortMonth(S, g) {
  if (S.tick % 360 < 30 && g.home && !g.dead) hoardYear(S, g);
  const st = g.site; if (!st || st.kind !== 'castle' || !st.corvee) return;
  const F = fortStats(S); let hands = 0;
  for (const vid of st.corvee) {
    const V = S._g.get(vid); if (!V || V.dead || V.lord !== g.id) continue;
    const adults = V.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16 && m.age < 55);
    hands += adults.length;
    for (const m of adults) { m.energy = Math.max(0.1, m.energy - 0.03); m.res = clamp((m.res || 0) + 0.04, 0, 1); }
    const VL = S._a.get(V.leader), GL = S._a.get(g.leader); if (VL && GL) bump(VL, GL, -0.03);
  }
  if (hands) { st.prog = Math.min(st.need, st.prog + hands * 0.5); F.corveeMonths++; if (st.prog >= st.need) finishSite(S, g); }
}
/* ---------- a work is done (from finishSite) ---------- */
function fortFinish(S, g, st) {
  const F = fortStats(S); F[st.kind]++;
  const b = addBuilding(S, g, st, st.owner ? { owner: st.owner } : {});
  const L = S._a.get(g.leader);
  if (st.kind === 'tower') { note(S, 'tech', `«${g.name}» ставит дозорную вышку`, st.x, st.y, g.hue, { why: 'соседи опасны: теперь врага увидят издалека', gs: [g.id] }); return; }
  if (st.kind === 'rampart') { log(S, 'tech', `«${g.name}» насыпает вал и копает ров за частоколом`, st.x, st.y, g.hue, { why: sent(['набеги повторяются', 'частокол за валом держит вдвое дольше']), gs: [g.id] }); return; }
  if (st.kind === 'hillfort') { b.ev = log(S, 'tech', `«${g.name}» ставит городище на холме`, st.x, st.y, g.hue, { why: sent(['вал и частокол на высоте', 'в набег туда уходят люди с запасами — свои и союзники']), who: L ? [L.id] : [], gs: [g.id] }).id; return; }
  // the castle
  const vs = (st.corvee || []).map(id => S._g.get(id)).filter(Boolean);
  b.corvee = vs.map(v => v.id);
  b.ev = log(S, 'tech', `${L ? L.name : `«${g.name}»`} ${L ? fem(L, 'достраивает', 'достраивает') : 'достраивает'} замок на насыпи в «${g.name}»`, st.x, st.y, g.hue, { why: sent([`строили руками данников: ${vs.map(v => `«${v.name}»`).join(', ')}`, 'насыпь, двор за частоколом и башня', 'теперь господин берёт больше и не боится соседей']), who: L ? [L.id] : [], gs: [g.id].concat(vs.map(v => v.id)) }).id;
  if (L) { L.status += 2; bio(S, L, 'build', 'Достраивает замок на насыпи', b.ev); }
  for (const v of vs) v.tribRate = Math.max(v.tribRate || 0.02, 0.026);
}
// a tributary throws off the yoke (from tribute): those who raised the castle may storm it
function fortRevolt(S, g, lord, ev) {
  const c = fortOf(lord, 'castle'); if (!c || !(c.corvee || []).includes(g.id) || rnd(S) > 0.3) return;
  c.state = 'ruin'; fortStats(S).stormed++; refreshBuildViews(lord);
  log(S, 'revolt', `Восставшие из «${g.name}» штурмуют и жгут замок «${lord.name}»`, c.x, c.y, g.hue, { why: sent(['этот замок они сами насыпали на барщине', 'первым горит то, что строили из-под палки']), gs: [g.id, lord.id], causes: ev ? [ev] : undefined });
}
// a coup in a castle's village: the castle may burn with the old ruler's power
function fortCoup(S, g, ev) {
  // the treasure: half is scattered among the rebels, the rest the new ruler keeps
  if ((g.hoard || 0) > 2) { const L = S._a.get(g.leader), half = g.hoard * 0.5, mem = g.members.map(id => S._a.get(id)).filter(m => m && m !== L && m.age >= 16); for (const m of mem) m.wealth += half / Math.max(1, mem.length); g.hoard -= half; fortStats(S).hoardSeized += half; }
  const c = fortOf(g, 'castle'); if (!c || rnd(S) > 0.25) return;
  c.state = 'ruin'; fortStats(S).stormed++; refreshBuildViews(g);
  log(S, 'revolt', `При перевороте в «${g.name}» горит замок`, c.x, c.y, g.hue, { why: 'замок был опорой свергнутой власти', gs: [g.id], causes: ev ? [ev] : undefined });
}
// for the observer
function fortView(S, g) {
  if (!g) return null;
  const r = refugeFor(S, g);
  return { hoard: Math.round(g.hoard || 0), tower: !!fortOf(g, 'tower'), rampart: !!fortOf(g, 'rampart'), hillfort: !!fortOf(g, 'hillfort'), castle: (() => { const c = fortOf(g, 'castle'); return c ? { corvee: (c.corvee || []).map(id => (S._g.get(id) || {}).name).filter(Boolean) } : null; })(), refuge: r ? { x: r.x, y: r.y } : null, building: g.site && FORT_WORKS.has(g.site.kind) ? g.site.kind : null };
}
/* ---------- Б2: herds by yard — the herd belongs to families, and cattle is how wealth is counted ---------- */
// The village's herd (g.goats) is what the economy breeds, milks and slaughters; Б2 says whose it is. Each person may own
// head of cattle (a.herd); what no one owns is the common herd (g.herdC). Births and losses fall on owners by their share,
// so a big herd grows faster. Cattle goes with its owner from village to village and to the heirs at death. In early
// societies cattle was wealth, gift and payment: a bride price or a dowry (by the people's custom), blood money,
// a ransom. Young men without cattle cannot pay for a bride and go to steal it (Ó Corráin 1972; Evans-Pritchard 1940);
// a rich owner gives cattle to a poor family to keep and gains a man of his own (célsine in early Irish law, Kelly 1997).
const GOAT_VALUE = 4; // a goat is worth four measures of food (the slaughter gives as much)
function herdStats(S) { return S.stats.herd || (S.stats.herd = { brideprice: 0, dowry: 0, noPrice: 0, raids: 0, raidWon: 0, raidKilled: 0, loans: 0, loanKept: 0, wergildGoats: 0, inherit: 0 }); }
const herdOf = a => (a && a.herd) || 0;
// the herd's owners keep their shares as the village's herd grows and shrinks
function herdSync(S, g, mem) {
  const total = Math.max(0, g.goats || 0);
  let own = 0; for (const m of mem) if (m) own += herdOf(m);
  if (!g.herdInit) {
    g.herdInit = true;
    // the first herd: where no one owns any of it yet, the families that brought it own it, by their wealth; where people
    // came with their own cattle (a daughter village), the rest is the common herd
    const free = Math.max(0, total - own);
    const heads = own > 0 ? [] : mem.filter(m => m && m.age >= 18 && (!m.spouse || m.sex === 'm' || !mem.some(o => o && o.id === m.spouse)));
    const w = heads.reduce((s, m) => s + Math.max(0, m.wealth) + 1, 0);
    if (free > 0 && heads.length) for (const m of heads) m.herd = herdOf(m) + free * (Math.max(0, m.wealth) + 1) / w;
    g.herdC = heads.length ? 0 : free;
    if (own > 0 || !heads.length) return;
    own = total;
  }
  const common = Math.max(0, g.herdC || 0), held = own + common;
  if (Math.abs(total - held) < 1e-6) return;
  if (held <= 0) { g.herdC = total; return; }
  const f = total / held;
  for (const m of mem) if (m && m.herd) m.herd *= f;
  g.herdC = common * f;
}
// head of cattle passing from one person to another; the villages' herds follow
function herdMove(S, from, to, n) {
  n = Math.min(n, herdOf(from)); if (!(n > 0) || !to) return 0;
  from.herd -= n; to.herd = herdOf(to) + n;
  if (from.group !== to.group) {
    const gf = from.group && S._g.get(from.group), gt = to.group && S._g.get(to.group);
    if (gf) gf.goats = Math.max(0, (gf.goats || 0) - n);
    if (gt) gt.goats = (gt.goats || 0) + n;
  }
  return n;
}
// a person leaves a village with the cattle and brings it to the next one (from leave and join)
function herdLeave(g, a) {
  if (g && a.herd > 0) g.goats = Math.max(0, (g.goats || 0) - a.herd);
  takeAnimalsWith(g, a, -1);
}
function herdJoin(g, a) {
  if (g && a.herd > 0) g.goats = (g.goats || 0) + a.herd;
  takeAnimalsWith(g, a, 1);
}
// at death the cattle stays in the village: to the children (shared where the custom is to share), else the spouse,
// else the common herd
function herdInherit(S, a, kids, sp) {
  const n = herdOf(a);
  if (!n && !a.livestock) return;
  const g = a.group && S._g.get(a.group), here = kids.filter(k => k.group === a.group).sort((x, y) => y.age - x.age);
  const share = g && (g.customs || {}).inherit === 'share', grown = here.filter(k => k.age >= 16);
  const heirs = share && grown.length >= 2 ? grown : here.length ? [here[0]] : sp && sp.group === a.group ? [sp] : [];
  passLivestock(a, heirs);
  if (!n) return;
  a.herd = 0;
  if (!heirs.length) { if (g) g.herdC = (g.herdC || 0) + n; return; }
  for (const h of heirs) h.herd = herdOf(h) + n / heirs.length;
  herdStats(S).inherit++;
  if (n / heirs.length >= 3) for (const h of heirs) bio(S, h, 'inherit', `Наследует ${Math.round(n / heirs.length)} ${pl(Math.round(n / heirs.length), 'козу', 'козы', 'коз')} из стада ${a.sex === 'f' ? 'матери' : h.id === (sp && sp.id) ? (a.sex === 'f' ? 'жены' : 'мужа') : 'отца'}`);
}
// the household's cattle (the family as households group it)
function hhHerd(ms) { let n = 0; for (const m of ms) n += herdOf(m); return n; }
// the head of a person's household for payments: the father if he lives in the village, else the person
function payHead(S, a) { const f = a.father && S._a.get(a.father); return f && f.group === a.group && herdOf(f) > herdOf(a) ? f : a; }
// the bride price or the dowry at a wedding, by the custom of the groom's people
function marriagePayment(S, f, m, wev) {
  const gm = S._g.get(m.group) || S._g.get(f.group); if (!gm) return;
  const custom = (cultOf(S, gm).marry) || 'brideprice', B = herdStats(S);
  // for the audit: a man's age at his first wedding, by the custom
  // (only where cattle is what people have, as in marriageWorth; elsewhere the custom does not bite)
  if (!m.wed0) { m.wed0 = S.tick; const k = (gm.goats || 0) < gm.members.length / 4 ? 'ageNone' : custom === 'brideprice' ? 'ageBP' : 'ageDW', x = B[k] || (B[k] = [0, 0]); x[0] += m.age; x[1]++; }
  if (custom === 'brideprice') {
    const payer = payHead(S, m), to = payHead(S, f) === f ? (S._a.get(f.father) || S._a.get(f.mother) || f) : payHead(S, f);
    const n = Math.min(herdOf(payer), Math.max(2, Math.round(herdOf(payer) * 0.15)));
    if (n >= 1 && to && to !== payer) { herdMove(S, payer, to, n); B.brideprice++; const k = Math.round(n); bio(S, m, 'marry', `За невесту ${payer === m ? 'отдаёт' : 'родня отдаёт'} ${k} ${pl(k, 'козу', 'козы', 'коз')}`, wev); }
    else B.noPrice++;
  } else {
    const giver = payHead(S, f), n = Math.min(herdOf(giver), Math.max(1, Math.round(herdOf(giver) * 0.12)));
    if (n >= 1 && giver !== m) { herdMove(S, giver, m, n); B.dowry++; const k = Math.round(n); bio(S, f, 'marry', `Приносит в приданое ${k} ${pl(k, 'козу', 'козы', 'коз')}`, wev); }
    else B.noPrice++;
  }
}
// how the custom bends a match: where a bride is paid for, a young man with no cattle is a poor match; where a bride
// brings a dowry, a girl from a family with no cattle is
function marriageWorth(S, f, m) {
  const g = S._g.get(m.group) || S._g.get(f.group); if (!g || !g.cult) return 0;
  // the custom bites only where cattle is what people have: in a village with hardly any goats nobody pays in goats
  if ((g.goats || 0) < g.members.length / 4) return 0;
  if ((g.cult.marry || 'brideprice') === 'brideprice') return herdOf(payHead(S, m)) >= 2 ? 0.1 : m.age < 30 ? -0.6 : -0.2;
  return herdOf(payHead(S, f)) >= 1 ? 0.15 : -0.25;
}
// blood money paid in cattle when the purse is not enough; returns what is still due
function herdWergild(S, payers, avenger, due) {
  for (const o of payers) {
    if (due <= 0) break;
    const n = Math.min(herdOf(o), Math.ceil(due / GOAT_VALUE)); if (n < 1) continue;
    herdMove(S, o, avenger, n); due -= n * GOAT_VALUE; herdStats(S).wergildGoats += n;
  }
  return Math.max(0, due);
}
// the monthly look over the herds: shares follow the village's herd; cattle given to keep; young men going to steal
function herdsMonth(S, g) {
  if (!g.home || g.dead) return;
  const mem = g.members.map(id => S._a.get(id));
  herdSync(S, g, mem);
  const B = herdStats(S);
  // cattle given to keep (in the lean half of the year): a rich owner gives a poor family two goats; the family owes him
  if (g.goats >= 10 && seasonOf(S.tick, S.climate) <= 1 && rnd(S) < 0.25) {
    const rich = mem.filter(m => m && herdOf(m) >= 10 && m.coop > 0.3).sort((a, b) => herdOf(b) - herdOf(a))[0];
    const poor = rich && mem.filter(m => m && m !== rich && m.age >= 18 && herdOf(m) < 1 && m.wealth < 6 && !m.patron && !m.herdLoan && !kin(m, rich))[0];
    if (rich && poor) {
      herdMove(S, rich, poor, 2); poor.herdLoan = { from: rich.id, n: 2, t: S.tick }; poor.patron = rich.id; B.loans++;
      const ev = note(S, 'herd', `${rich.name} даёт ${nameCase(poor, 'dative')} двух коз на выпас в «${g.name}»`, poor.x, poor.y, g.hue, { why: sent([`у ${nameCase(rich, 'genitive')} ${Math.round(herdOf(rich))} коз, у ${nameCase(poor, 'genitive')} своих нет`, 'приплод остаётся тому, кто пасёт, но теперь он человек дающего']), who: [rich.id, poor.id], gs: [g.id] }).id;
      bond(S, poor, rich, 'debt', 'дал коз на выпас', 0.5, false, ev); bump(poor, rich, 0.15);
      bio(S, poor, 'aid', `Берёт у ${nameCase(rich, 'genitive')} двух коз на выпас и становится ${fem(rich, 'его', 'её')} человеком`, ev);
    }
  }
  // after seven years the kept cattle is the keeper's own, and the tie between the two is loosened
  for (const m of mem) if (m && m.herdLoan && S.tick - m.herdLoan.t > 360 * 7) { m.herdLoan = null; B.loanKept++; }
  // a cattle raid: young men short of cattle (where a bride must be paid for, all the more) steal from a neighbour
  // young men with no cattle of their own; the unmarried among them, who have a bride to pay for, lead
  const young = mem.filter(m => m && m.sex === 'm' && m.age >= 17 && m.age < 30 && herdOf(m) < 2 && m.ambition > 0.5 && !m.war && !m.car).sort((a, b) => (!b.spouse) - (!a.spouse) || b.ambition - a.ambition);
  if (young.length < 2) return;
  const bp = (g.cult && g.cult.marry || 'brideprice') === 'brideprice';
  if (rnd(S) > 0.01 * Math.min(4, young.length) * (bp ? 1.5 : 0.8) * (tavernOf(g) ? 1.4 : 1)) return; // Б3б: young men gather in the tavern
  let target = null, tv = 0;
  for (const o of S.groups) {
    if (o === g || o.dead || !o.home || (o.goats || 0) < 6) continue;
    const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d > 380) continue;
    const h = S.hostility[key(g.id, o.id)] || 0, ally = (S.alliances || []).some(x => (x.a === g.id && x.b === o.id) || (x.a === o.id && x.b === g.id));
    if (ally || o.lord === g.id || g.lord === o.id) continue;
    const v = o.goats * (0.3 + h) * (o.people && o.people === g.people ? 0.4 : 1) / (1 + d / 200);
    if (v > tv) { tv = v; target = o; }
  }
  if (!target || tv < 1.5) return;
  raid(S, g, target, young.slice(0, 3));
}
function raid(S, g, o, band) {
  const B = herdStats(S); B.raids++;
  const lead = band[0], guards = o.members.map(id => S._a.get(id)).filter(m => m && (m.job === 'guard' || m.job === 'herd')).length;
  const won = rnd(S) < clamp(0.65 - 0.08 * guards + 0.05 * band.length - (fortOf(o, 'tower') ? 0.1 : 0), 0.15, 0.85); // Б6: a watchtower sees them coming
  const at = o.pasture || o.home, hk = key(g.id, o.id);
  if (won) {
    B.raidWon++;
    const k = Math.min(6, Math.max(2, Math.round(o.goats * 0.15)));
    // the herd on the pasture: the owners lose by their shares
    const owners = o.members.map(id => S._a.get(id)).filter(m => m && m.herd > 0);
    herdSync(S, o, o.members.map(id => S._a.get(id)));
    const tot = owners.reduce((s, m) => s + m.herd, 0) + Math.max(0, o.herdC || 0), f = tot > 0 ? k / tot : 0;
    let worst = null; for (const m of owners) { const x = m.herd * f; m.herd -= x; if (!worst || x > worst[1]) worst = [m, x]; }
    o.herdC = Math.max(0, (o.herdC || 0) * (1 - f)); o.goats = Math.max(0, o.goats - k);
    g.goats = (g.goats || 0) + k; for (const m of band) m.herd = herdOf(m) + k / band.length;
    S.hostility[hk] = clamp((S.hostility[hk] || 0) + 0.15, 0, 1);
    const known = rnd(S) < 0.6;
    const ev = log(S, 'rustle', `Молодые из «${g.name}» угоняют ${k} ${pl(k, 'козу', 'козы', 'коз')} с пастбища «${o.name}»${known ? `; ведёт их ${lead.name}` : ''}`, at.x, at.y, g.hue, {
      why: sent([`${band.map(m => m.name).join(', ')} — молоды и без своего скота`, (g.cult && g.cult.marry || 'brideprice') === 'brideprice' ? 'без скота за невесту не заплатить' : 'скот — это богатство и слава', guards ? `стадо «${o.name}» стерегут ${guards} ${pl(guards, 'человек', 'человека', 'человек')}` : `«${o.name}» стадо не стерегла`]),
      who: band.map(m => m.id).concat(worst ? [worst[0].id] : []), gs: [g.id, o.id] }).id;
    for (const m of band) { m.status += 0.3; bio(S, m, 'raid', `Угоняет коз у «${o.name}»`, ev); }
    if (worst && known) { bond(S, worst[0], lead, 'enemy', `угнал моих коз`, 0.6, false, ev); bio(S, worst[0], 'theft', `${lead.name} из «${g.name}» угоняет ${fem(worst[0], 'его', 'её')} коз`, ev); }
  } else {
    // caught on the pasture: beaten, and sometimes one of them is killed
    const caught = band[Math.floor(rnd(S) * band.length)], killed = rnd(S) < 0.15;
    S.hostility[hk] = clamp((S.hostility[hk] || 0) + 0.1, 0, 1);
    const ev = log(S, 'rustle', `Пастухи «${o.name}» ловят угонщиков из «${g.name}»: ${caught.name} ${killed ? fem(caught, 'убит', 'убита') : fem(caught, 'избит', 'избита')}`, at.x, at.y, o.hue, {
      why: sent([`${band.map(m => m.name).join(', ')} хотели угнать коз`, guards ? `стадо «${o.name}» стерегут ${guards} ${pl(guards, 'человек', 'человека', 'человек')}` : 'их заметили']), who: band.map(m => m.id), gs: [g.id, o.id] }).id;
    for (const m of band) bio(S, m, 'raid', `Пытается угнать коз у «${o.name}», но их ловят`, ev);
    if (killed) {
      B.raidKilled++; S.stats.murders = (S.stats.murders || 0) + 1;
      for (const k of kinOf(S, caught)) if (!k.feud || k.feud.done) { k.feud = { g: o.id, gname: o.name, L: o.leader, Lname: (S._a.get(o.leader) || {}).name || '', t: S.tick, v: caught.name, rel: k.mother === caught.id || k.father === caught.id ? (caught.sex === 'f' ? 'мать' : 'отца') : 'родича', ev: cite(S, ev) }; bio(S, k, 'feud', `${caught.name} убит пастухами «${o.name}». ${k.name} клянётся отомстить`, ev); }
      removeAgent(S, caught, 'killed');
    } else caught.energy = Math.max(0.1, caught.energy - 0.3);
  }
}
// for the observer: the village's owners of cattle
function herdView(S, g) {
  if (!g) return null;
  const owners = g.members.map(id => S._a.get(id)).filter(m => m && m.herd >= 0.5).sort((a, b) => b.herd - a.herd);
  return { total: Math.round(g.goats || 0), common: Math.round(g.herdC || 0), owners: owners.slice(0, 12).map(m => ({ id: m.id, name: m.name, herd: Math.round(m.herd), loan: !!m.herdLoan })), custom: g.cult && g.cult.marry || 'brideprice' };
}
/* ---------- Б7: faith and buildings — the shrine's form, the temple, the priest's house, the chapel, the hostel, the skete and the monastery ---------- */
// What a faith builds follows its character (В1). A cult of rare strong rites keeps its holy things outdoors: a forest
// cult a fenced grove, a cult of the mountain or of the ancestors a ring of stones; a faith of teaching and frequent rites
// a timber hall, and in a big village a temple. A zealous faith houses its priest by the shrine. Where pilgrims walk, the
// faithful raise a chapel by the way, and robbers keep off it; the village next to a holy place lodges the pilgrims and
// is paid for it. And the devout of a zealous or fanatic faith leave the world: a few go off together into the wild and
// set up a skete (the eremitic beginnings of monasticism — Pachomius in Egypt, the Irish and the Russian forest
// hermitages); it takes vows, so it does not marry and has no children, and grows only by those who come to it. A skete
// that grows raises a monastery: its own fields and grain, its brewery and its mill, the tithe of the faithful round about,
// and alms for the hungry (Lawrence 2001, «Medieval Monasticism»).
Object.assign(BUILD_KINDS, {
  temple: { fp: [10, 10], wood: 16, stone: 6, need: 160, life: 80, word: 'храм', phases: TIMBER_SHED, repair: PUBLIC_MEND, owners: ['faith'], place: ['center'] },
  priesthouse: { fp: [8, 7], wood: 4, stone: 0, need: 30, life: 30, word: 'дом жреца', phases: BUILD_KINDS.house.phases, repair: BUILD_KINDS.house.repair, owners: ['faith'], place: ['center', 'road'] },
  chapel: { fp: [5, 6], wood: 3, stone: 0, need: 0, life: 30, word: 'часовня у дороги', owners: ['faith'], place: ['road'] },
  hostel: { fp: [12, 8], wood: 6, stone: 0, need: 45, life: 30, word: 'приют для паломников', phases: BUILD_KINDS.house.phases, repair: BUILD_KINDS.house.repair, owners: ['faith'], place: ['road'] },
  cloister: { fp: [30, 30], wood: 16, stone: 4, need: 240, life: 80, word: 'монастырь', phases: [['ground', 0.2], ['cells', 0.6], ['church', 1]], repair: PUBLIC_MEND, owners: ['faith'], place: ['center'] }
});
const HOLY_WORKS = new Set(['temple', 'priesthouse', 'hostel', 'cloister']);
const SHRINE_FORM = { grove: 'священная роща', ring: 'каменный круг', hall: 'святилище-дом', temple: 'храм' };
const MONK_MAX = 30;
function holyStats(S) { return S.stats.holy || (S.stats.holy = { doctrine: 0, shrines: 0, temple: 0, priestHouses: 0, chapels: 0, hostels: 0, hostelGuests: 0, sketes: 0, sketeZeal: {}, monasteries: 0, recruits: 0, renounced: 0, alms: 0, tithe: 0 }); }
const holyOf = (g, kind) => g && (g.builds || []).find(b => b.kind === kind && b.state !== 'ruin');
const faithZealous = f => f && (f.zeal === 'zealous' || f.zeal === 'fanatic');
// the form of the shrine by the character of the village's faith: a faith of rare strong rites keeps its holy place
// outdoors — a grove where the wood stands near, a ring of stones where it does not; a faith of teaching meets under a
// roof. The form is chosen once for a faith and its way, and kept while they last; a temple stays a temple.
function shrineForm(S, g) {
  const sh = g.shrine; if (!sh) return null;
  if (sh.form === 'temple') return 'temple';
  const f = faithOf(S, g.faith); if (!f || !f.mode) return sh.form || 'hall';
  const of = `${g.faith}:${f.mode}`; if (sh.form && sh.formOf === of) return sh.form;
  sh.formOf = of;
  if (f.mode === 'doctrine') return 'hall';
  if (f.base === 'культ Леса' || g.grove) return 'grove';
  const c0 = cellAt(sh.x, sh.y), i0 = c0 % N, j0 = Math.floor(c0 / N); let wood = 0;
  for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; if (S.forest[j * N + i] >= FOREST.young) wood++; }
  return f.base === 'культ Горы' || wood < 4 ? 'ring' : 'grove';
}
// a faith that has spread over several villages turns from rare strong rites to teaching and frequent service: the
// priests teach, the rites are kept by the calendar (Whitehouse 2004: the doctrinal mode comes with numbers and routine)
function faithModeYear(S) {
  for (const id in S.faiths || {}) {
    const f = S.faiths[id]; if (f.mode !== 'rites') continue;
    const vs = S.groups.filter(g => g.home && !g.dead && g.faith === id), n = vs.reduce((s, g) => s + g.members.length, 0);
    if (!((vs.length >= 3 && n >= 80) || vs.some(g => g.members.length >= 50)) || rnd(S) > 0.04) continue;
    f.mode = 'doctrine'; f.doctrineT = S.tick; holyStats(S).doctrine++;
    const big = vs.slice().sort((a, b) => b.members.length - a.members.length)[0];
    log(S, 'faith', `${f.name}: жрецы начинают учить, обряды становятся частыми`, big.home.x, big.home.y, f.hue, { why: sent([`этой веры держатся ${vs.length} ${pl(vs.length, 'деревня', 'деревни', 'деревень')}, ${n} человек`, 'редкий большой обряд всех не соберёт', 'теперь веру передают словом, а служат по календарю']), gs: vs.map(g => g.id) });
  }
}
// the monastery the faithful of a village give their tithe to: the nearest of its faith within a few days' walk
function monasteryFor(S, g) {
  if (!g.home || !g.faith || g.monastery) return null;
  let best = null, bd = 400;
  for (const o of S.groups) { if (!o.monastery || o.dead || !o.home || o.monastery.faith !== g.faith) continue; const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d < bd) { bd = d; best = o; } }
  return best;
}
// a devout person free to take vows: unmarried or widowed, with no small children at home, not the village's ruler
function vowFree(S, g, a, mem) {
  return a.age >= 18 && a.age < 58 && !a.spouse && a.id !== g.leader && !a.war && !a.pilgrim && a.faith === g.faith && (a.piety || 0) >= 0.75 && !mem.some(c => c.age < 14 && (c.father === a.id || c.mother === a.id));
}
/* ---------- starting the works (from jobs) ---------- */
function holySite(S, g) {
  const n = g.members.length, f = faithOf(S, g.faith), sh = g.shrine;
  if (!g.home || !f || livingHouses(g).length < (g.wantH || 0)) return null;
  // a village of a faith raises its own shrine once it is big enough; a skete at once
  if (!sh) {
    if ((n >= 12 || g.monastery) && g.wood >= BUILD_KINDS.shrine.wood + 4) return placeBy(S, g, 'shrine');
    return null;
  }
  // a monastery: a skete that has grown raises its cloister, church and cells
  if (g.monastery && !holyOf(g, 'cloister') && n >= 8 && g.wood >= BUILD_KINDS.cloister.wood + 4 && (g.stone || 0) >= BUILD_KINDS.cloister.stone) {
    const site = placeBy(S, g, 'cloister') || placeBy(S, g, 'priesthouse'); if (site) return { ...site, kind: 'cloister', need: BUILD_KINDS.cloister.need, owner: { type: 'faith', id: g.faith } };
  }
  // a temple: a faith of teaching in a big village rebuilds its shrine
  if (f.mode === 'doctrine' && sh.form !== 'temple' && n >= 40 && g.wood >= BUILD_KINDS.temple.wood + 8 && (g.stone || 0) >= BUILD_KINDS.temple.stone)
    return { kind: 'temple', x: sh.x, y: sh.y, angle: sh.angle || 0, prog: 0, need: BUILD_KINDS.temple.need };
  // the priest's house by the shrine: a zealous faith or one of teaching keeps its priest
  if (!holyOf(g, 'priesthouse') && n >= 20 && (faithZealous(f) || f.mode === 'doctrine') && g.wood >= BUILD_KINDS.priesthouse.wood + 4 && g.members.some(id => { const m = S._a.get(id); return m && m.job === 'pray'; })) {
    const site = placeBy(S, g, 'priesthouse'); if (site) return { ...site, owner: { type: 'faith', id: g.faith } };
  }
  // a hostel for pilgrims: the village by a holy place that many come to
  if (!holyOf(g, 'hostel') && g.wood >= BUILD_KINDS.hostel.wood + 4) {
    const p = (S.places || []).find(p => p.sacred === g.faith && !p.hostel && Math.hypot(p.x - g.home.x, p.y - g.home.y) < 150 && pilgrimsTo(S, p) >= 6);
    if (p) { const site = placeBy(S, g, 'hostel'); if (site) return { ...site, place: p.id, owner: { type: 'faith', id: g.faith } }; }
  }
  return null;
}
function pilgrimsTo(S, p) { let n = 0; for (const k in S.pilgrimFlow || {}) if (+k.split(':')[1] === p.id) n += S.pilgrimFlow[k]; return n; }
/* ---------- a work is done (from finishSite) ---------- */
function holyFinish(S, g, st) {
  const H = holyStats(S), f = faithOf(S, g.faith), hue = f ? f.hue : g.hue;
  if (st.kind === 'temple') {
    const sh = g.shrine; if (!sh) return;
    sh.form = 'temple'; sh.built = S.tick; sh.due = S.tick + BUILD_KINDS.temple.life * 360; sh.wear = 0; sh.state = 'standing'; H.temple++;
    log(S, 'faith', `«${g.name}» перестраивает святилище в храм`, st.x, st.y, hue, { why: sent([f ? `${f.name} держится на учении и частых обрядах` : '', `деревня выросла до ${g.members.length} человек`, 'камень в основании, высокий сруб — его видно издалека']), gs: [g.id] });
    return;
  }
  const b = addBuilding(S, g, st, st.owner ? { owner: st.owner } : {});
  if (st.kind === 'priesthouse') { H.priestHouses++; note(S, 'faith', `В «${g.name}» ставят дом жреца у святилища`, st.x, st.y, hue, { why: 'жрец служит богам, а не пашет: община его кормит и даёт ему кров', gs: [g.id] }); return; }
  if (st.kind === 'hostel') {
    H.hostels++; const p = placeById(S, st.place); if (p) p.hostel = { g: g.id, b: b.id };
    note(S, 'faith', `«${g.name}» ставит приют для паломников${p ? ` у святого места ${p.name}` : ''}`, st.x, st.y, hue, { why: 'к святому месту идут издалека; странникам нужен ночлег, а деревне — их дары', gs: [g.id] });
    return;
  }
  // the cloister: the skete becomes a monastery
  H.monasteries++; g.monastery.kind = 'monastery';
  const old = g.name; g.name = g.name.replace(/^Скит/, 'Монастырь'); if (S.arch && S.arch[g.id]) S.arch[g.id].name = g.name;
  b.ev = log(S, 'faith', `${old} становится монастырём: «${g.name}»`, st.x, st.y, hue, { why: sent([`${g.members.length} ${pl(g.members.length, g.monastery.sex === 'f' ? 'монахиня' : 'монах', g.monastery.sex === 'f' ? 'монахини' : 'монаха', g.monastery.sex === 'f' ? 'монахинь' : 'монахов')} под одним уставом`, 'церковь, кельи, трапезная, двор за оградой', 'свои поля, своё зерно; верующие округи несут десятину']), gs: [g.id] }).id;
}
/* ---------- the yearly round ---------- */
function holyYear(S) {
  const H = holyStats(S);
  for (const g of S.groups) {
    if (g.dead || !g.home) continue;
    // the shrine takes the form its faith gives it
    const sh = g.shrine;
    if (sh) { const form = shrineForm(S, g); if (sh.form !== form) sh.form = form; }
    if (g.monastery) monasteryYear(S, g);
    else sketeFound(S, g);
  }
  faithModeYear(S);
  // a monk who has left the monastery's walls for good is released from the vow
  for (const a of S.agents) if (a.vow) { const g = S._g.get(a.group); if (!g || !g.monastery) { delete a.vow; H.renounced++; } }
  chapelsYear(S);
}
// the devout of a zealous or fanatic faith leave together and set up a skete in the wild, near a holy place if there is one
function sketeFound(S, g) {
  const f = faithOf(S, g.faith), n = g.members.length;
  if (!faithZealous(f) || !g.shrine || n < 24 || S.tick - (g.sketeT || -1e9) < 360 * 20) return;
  const ours = S.groups.filter(o => o.monastery && !o.dead && o.monastery.faith === g.faith).length, flock = S.groups.filter(o => !o.dead && o.home && o.faith === g.faith && !o.monastery).length;
  if (ours >= 1 + Math.floor(flock / 4) || rnd(S) > (f.zeal === 'fanatic' ? 0.1 : 0.05)) return;
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean), free = mem.filter(a => vowFree(S, g, a, mem));
  const men = free.filter(a => a.sex === 'm'), women = free.filter(a => a.sex === 'f'), band = (men.length >= women.length ? men : women).sort((a, b) => (b.piety || 0) - (a.piety || 0)).slice(0, 6);
  if (band.length < 3) return;
  // where: by a holy place of the faith within reach, else a quiet spot in the wild a day's walk away
  const p = (S.places || []).filter(p => p.sacred === g.faith && Math.hypot(p.x - g.home.x, p.y - g.home.y) < 400).sort((a, b) => Math.hypot(a.x - g.home.x, a.y - g.home.y) - Math.hypot(b.x - g.home.x, b.y - g.home.y))[0];
  let spot = null, sv = -1e9;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, r = p ? 45 + (i % 3) * 20 : 160 + (i % 3) * 40, o = p || g.home, x = clamp(o.x + r * Math.cos(a), 40, 960), y = clamp(o.y + r * Math.sin(a), 40, 960);
    const w = siteWorth(S, g, x, y, g.home); if (!w || !reach(S, g.home.x, g.home.y, x, y)) continue;
    if (S.groups.some(o => o.home && !o.dead && Math.hypot(o.home.x - x, o.home.y - y) < 110)) continue;
    if (w.v > sv) { sv = w.v; spot = { x, y }; }
  }
  if (!spot) return;
  const L = band[0], sex = L.sex, word = sex === 'f' ? ['монахиня', 'монахини', 'монахинь'] : ['монах', 'монаха', 'монахов'];
  const m = createGroup(S, L, band.slice(1), g.id);
  m.monastery = { faith: g.faith, from: g.id, sex, t: S.tick, kind: 'skete' }; m.faith = g.faith; m.chosen = spot; m.motherG = g.id;
  m.name = `Скит ${nameCase(L, 'genitive')}`; if (S.arch && S.arch[m.id]) S.arch[m.id].name = m.name;
  g.sketeT = S.tick; const H = holyStats(S); H.sketes++; H.sketeZeal[f.zeal] = (H.sketeZeal[f.zeal] || 0) + 1;
  const ev = log(S, 'faith', `${L.name} и ещё ${band.length - 1} ${pl(band.length - 1, word[0], word[1], word[2])} уходят из «${g.name}» ставить скит${p ? ` у святого места ${p.name}` : ' в глуши'}`, g.home.x, g.home.y, f.hue, { why: sent([`${f.name} — вера ${FAITH_CHAR.zeal.words[f.zeal]}`, 'самые набожные оставляют мир: без семьи и имущества, в молитве и труде', 'они дают обет: не женятся и детей не рожают']), who: band.map(a => a.id), gs: [g.id, m.id] }).id;
  m.monastery.ev = ev;
  for (const a of band) { a.vow = true; bio(S, a, 'faith', `Даёт обет и уходит из «${g.name}» в скит`, ev); }
}
// the monastery's year: the devout come to it, it gives alms to the hungry of its faith
function monasteryYear(S, g) {
  const H = holyStats(S), M = g.monastery, f = faithOf(S, M.faith); if (!f) return;
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean);
  for (const a of mem) if (!a.vow && a.sex === M.sex && a.faith === M.faith && a.age >= 16 && !a.spouse) a.vow = true;
  // the devout of the faith round about come to take vows
  if (g.members.length < MONK_MAX) {
    for (const o of S.groups) {
      if (o === g || o.dead || !o.home || o.monastery || o.faith !== M.faith || Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) > 400 || o.members.length < 8) continue;
      const om = o.members.map(id => S._a.get(id)).filter(Boolean);
      const go = om.filter(a => a.sex === M.sex && vowFree(S, o, a, om) && (a.piety || 0) >= 0.8).sort((a, b) => (b.piety || 0) - (a.piety || 0)).slice(0, 2);
      for (const a of go) {
        if (g.members.length >= MONK_MAX || rnd(S) > 0.15) continue;
        join(S, a, g, g.leader); a.vow = true; H.recruits++;
        bio(S, a, 'faith', `Уходит из «${o.name}» в «${g.name}» и даёт обет`);
      }
    }
  }
  // alms: a monastery with grain to spare feeds the hungry villages of its faith
  const spare = g.treasury - g.members.length * 4;
  if (spare > 4) {
    let left = spare * 0.5;
    for (const o of S.groups) {
      if (left < 1 || o === g || o.dead || !o.home || o.faith !== M.faith || o.treasury >= o.members.length * 1.5 || Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) > 300) continue;
      const give = Math.min(left, o.members.length); left -= give; g.treasury -= give; o.treasury += give; H.alms += give;
      for (const id of o.members) { const a = S._a.get(id); if (a && a.faith === M.faith) a.piety = Math.min(1, (a.piety || 0.5) + 0.03); }
      const OL = S._a.get(o.leader), GL = S._a.get(g.leader); if (OL && GL) bump(OL, GL, 0.1);
      note(S, 'faith', `${M.sex === 'f' ? 'Монахини' : 'Монахи'} «${g.name}» везут хлеб голодным в «${o.name}»`, o.home.x, o.home.y, f.hue, { why: sent([`в «${o.name}» кончается зерно`, 'милостыня — долг обители', 'верующие этого не забудут']), gs: [g.id, o.id] });
    }
  }
}
// the tithe: a share of a village's offerings goes to the monastery of its faith nearby (from offerings)
function holyTithe(S, g, grain) {
  const m = monasteryFor(S, g); if (!m) return;
  const t = grain * 0.3; m.treasury += t; holyStats(S).tithe += t;
}
// the priest's house: the priest keeps a share of the offerings and his word weighs more (from offerings, priestWeight)
function priestHouseShare(S, g, grain) {
  if (!holyOf(g, 'priesthouse')) return;
  const P = g.members.map(id => S._a.get(id)).find(m => m && m.job === 'pray'); if (P) P.wealth += grain * 0.3;
}
// chapels by the pilgrim ways: the faithful of the village that walks it raise one halfway; robbers keep off it
function chapelsYear(S) {
  const H = holyStats(S), chapels = S.groups.flatMap(g => (g.builds || []).filter(b => b.kind === 'chapel' && b.state !== 'ruin'));
  for (const w of S.ways || []) {
    if (w.kind !== 'pilgrim' || w.chapel || w.uses < 3 || w.cells.length < 8) continue;
    // a chapel already stands by this way (raised for another): it serves this one too
    const near = chapels.find(b => wayNear(w, b.x, b.y, 40)); if (near) { w.chapel = near.id; continue; }
    const A = S._g.get(w.a); if (!A || A.dead || !A.home || !A.faith || (A.wood || 0) < BUILD_KINDS.chapel.wood + 4 || rnd(S) > 0.3) continue;
    const pts = wayPts(w); let at = null, taken = null, dry = null;
    // Ф4: on free ground by the way, and reached from the village without a ford; Ж4: beside the trail, not on it
    const free = q => {
      for (const [dx, dy] of [[6, 0], [-6, 0], [0, 6], [0, -6], [9, 0], [-9, 0], [0, 9], [0, -9]]) {
        const c = { kind: 'chapel', x: q.x + dx, y: q.y + dy, angle: 0 };
        if (siteClear(S, A, c, taken ||= fpTaken(S)) && !buildContours(c, 1).some(R => trailUnder(S, R)) && (dry ||= dryApproaches(S))(A.home, c)) return c;
      }
      return null;
    };
    for (let i = Math.floor(pts.length / 2), k = 0; k < pts.length / 2 && !at; k++) for (const j of [i + k, i - k]) { const q = pts[j]; if (q && 'grf'.includes(S.ter[cellAt(q.x, q.y)] || '') && !S.occ[cellAt(q.x, q.y)] && (at = free(q))) break; }
    if (!at || chapels.some(b => Math.hypot(b.x - at.x, b.y - at.y) < 150)) continue;
    A.wood -= BUILD_KINDS.chapel.wood;
    const b = addBuilding(S, A, at, { owner: { type: 'faith', id: A.faith }, way: w.id });
    w.chapel = b.id; H.chapels++; chapels.push(b);
    const f = faithOf(S, A.faith);
    note(S, 'faith', `Паломники из «${A.name}» ставят часовню у тропы: ${w.name}`, at.x, at.y, f ? f.hue : A.hue, { why: sent(['на полпути к святому месту — помолиться и передохнуть', w.robbers ? 'на этой тропе грабили: у часовни разбойники не трогают путников' : '']), gs: [A.id] });
  }
}
// the hostel: the host village is paid for lodging pilgrims, and those who met under its roof grow closer (from pilgrimDay)
function hostelGuest(S, p, a) {
  if (!p || !p.hostel) return false;
  const g = S._g.get(p.hostel.g); if (!g || g.dead || !holyOf(g, 'hostel')) { p.hostel = null; return false; }
  const pay = Math.min(0.5, Math.max(0, a.wealth)); a.wealth -= pay; g.treasury += pay + 0.3; holyStats(S).hostelGuests++;
  return true;
}
// for the observer and the map
function holyView(S, g) {
  if (!g) return null;
  const M = g.monastery, f = M && faithOf(S, M.faith);
  return {
    shrine: g.shrine ? { form: g.shrine.form || shrineForm(S, g), word: SHRINE_FORM[g.shrine.form || shrineForm(S, g)] } : null,
    priestHouse: !!holyOf(g, 'priesthouse'), hostel: !!holyOf(g, 'hostel'),
    chapels: (g.builds || []).filter(b => b.kind === 'chapel' && b.state !== 'ruin').map(b => ({ x: b.x, y: b.y, way: b.way })),
    monastery: M ? { kind: M.kind, word: M.kind === 'monastery' ? 'монастырь' : 'скит', faith: f ? f.name : null, sex: M.sex, monks: g.members.length, from: (S.arch && S.arch[M.from] || {}).name || null } : null,
    tithe: (() => { const m = monasteryFor(S, g); return m ? m.name : null; })(),
    building: g.site && HOLY_WORKS.has(g.site.kind) ? g.site.kind : null
  };
}
/* Б4б: masters and trade. Who owns the forge, the bloomery, the saltern and the kiln; what the smith is paid;
   who comes to depend on whose iron; ships from over the sea where the island has no iron; salt roads. */
const IRON_GOODS = new Set(['iron', 'ironTools']);
const OWNED_WORKS = { smithy: 'forgeIron', kiln: 'firePots', bloomery: 'smeltIron', saltern: 'boilSalt' };
const MASTER_WORD = { forgeIron: ['кузнец', 'кузнечиха'], firePots: ['гончар', 'гончариха'], smeltIron: ['плавильщик', 'плавильщица'], boilSalt: ['солевар', 'солеварка'] };
const ironStats = S => S.stats.iron ||= { smithOwn: 0, potterOwn: 0, chiefBloom: 0, saltOwn: 0, saltCommon: 0, smithPay: 0, masterTools: 0, chiefIron: 0, ownerSales: 0, deps: 0, overseas: 0, overseasTools: 0, smithRich: 0, apprentices: 0, inherit: 0, toCommon: 0, ironTrades: 0, saltTrades: 0, potTrades: 0, saltRoads: 0, ironRoads: 0, smithTaken: 0, tribIron: 0, tribSalt: 0 };
const craftOwner = (S, g, b) => b && b.owner && b.owner.type !== 'community' ? S._a.get(b.owner.id) : null;

// a finished workshop: a saltern under private land goes to a rich family, a bloomery to an ambitious chief;
// the rest start as the village's and pass to the master who works them
function ironOwnerAtBuild(S, g, b) {
  if (!OWNED_WORKS[b.kind]) return;
  const I = ironStats(S), L = S._a.get(g.leader);
  const mem = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 20 && !unfree(m));
  const rich = mem.filter(m => m !== L).sort((x, y) => y.wealth - x.wealth)[0];
  b.owner = { type: 'community', id: g.id };
  if (b.kind === 'bloomery' && L && L.ambition > 0.6 && L.wealth >= 12) { b.owner = { type: 'chief', id: L.id }; I.chiefBloom++; }
  else if (b.kind === 'saltern' && g.land === 'private' && rich && rich.wealth >= 12) { b.owner = { type: 'family', id: rich.id }; I.saltOwn++; }
  else if (b.kind === 'saltern') I.saltCommon++;
  const ow = craftOwner(S, g, b);
  if (ow) {
    const ev = log(S, 'tech', `${BUILD_KINDS[b.kind].word[0].toUpperCase()}${BUILD_KINDS[b.kind].word.slice(1)} в «${g.name}» становится собственностью ${nameCase(ow, 'genitive')}`, b.x, b.y, g.hue,
      { why: b.owner.type === 'chief' ? sent([`вождь ${ow.name} властолюбив и богат`, 'он дал дерево и людей на горн', 'теперь четверть криц идёт ему: он продаёт железо и богатеет']) : sent(['земля в деревне поделена по семьям', `${ow.name} богаче всех и взял${fem(ow, '', 'а')} солеварню себе`, 'с каждой проданной меры соли хозяину идёт доля']), who: [ow.id], gs: [g.id], causes: b.craftEvent ? [b.craftEvent] : undefined });
    b.ownEv = cite(S, ev.id);
    bio(S, ow, 'inherit', `Владеет: ${BUILD_KINDS[b.kind].word}`, ev.id);
  }
}

// after each batch (35-crafts craftWork): the master takes the workshop, the smith is paid, a master makes more,
// the chief takes his share of the blooms
function craftMade(S, g, worker, job, b, amount) {
  if (!b || !b.kind || !OWNED_WORKS[b.kind]) return;
  const I = ironStats(S), L = S._a.get(g.leader);
  if (!b.owner) b.owner = { type: 'community', id: g.id };
  worker.batches = (worker.batches || 0) + 1;
  // a master potter or smith takes the village's workshop into the family
  if ((b.kind === 'smithy' || b.kind === 'kiln') && b.owner.type === 'community' && worker.group === g.id && !unfree(worker) && (worker.master === job || worker.batches >= 14)) {
    b.owner = { type: 'family', id: worker.id }; worker.craftOf = job;
    if (b.kind === 'smithy') I.smithOwn++; else I.potterOwn++;
    const w = MASTER_WORD[job][worker.sex === 'f' ? 1 : 0];
    const ev = log(S, 'tech', `${w[0].toUpperCase()}${w.slice(1)} ${worker.name} становится хозя${fem(worker, 'ином', 'йкой')} ${b.kind === 'smithy' ? 'кузни' : 'гончарной печи'} в «${g.name}»`, b.x, b.y, g.hue,
      { why: sent([`${worker.batches} ${pl(worker.batches, 'раз', 'раза', 'раз')} у огня`, 'никто в деревне не умеет того же', b.kind === 'smithy' ? 'деревня платит кузнецу за каждую ковку, а дети учатся у него' : 'с каждого проданного горшка гончару идёт доля']), who: [worker.id], gs: [g.id], causes: b.craftEvent ? [b.craftEvent] : undefined });
    b.ownEv = cite(S, ev.id);
    bio(S, worker, 'master', `Хозя${fem(worker, 'ин', 'йка')} ${b.kind === 'smithy' ? 'кузни' : 'гончарной печи'}`, ev.id);
  }
  const ow = craftOwner(S, g, b);
  if (job === 'forgeIron') {
    // the smith is paid from the village store for every forging; a master forges a third more
    const smith = ow && ow.group === g.id ? ow : worker, pay = Math.min(Math.max(0, g.treasury - g.members.length * 2), smith.master === 'forgeIron' ? 1.8 : 1.2);
    if (pay > 0) { g.treasury -= pay; smith.wealth += pay; I.smithPay += pay; }
    if (worker.master === 'forgeIron' || worker.craftOf === 'forgeIron') { const extra = amount / 3; g.ironTools = ironToolsOf(g) + extra; g.tools = (g.tools || 0) + extra; I.masterTools += extra; }
    if (L && smith !== L && smith.wealth > L.wealth && smith.wealth > 20 && !smith.smithRich) {
      smith.smithRich = true; I.smithRich++;
      const ev = log(S, 'trade', `${fem(smith, 'Кузнец', 'Кузнечиха')} ${smith.name} становится богаче вождя ${nameCase(L, 'genitive')}`, b.x, b.y, g.hue,
        { why: sent([`у ${fem(smith, 'кузнеца', 'кузнечихи')} ${smith.wealth.toFixed(0)}, у вождя ${L.wealth.toFixed(0)}`, 'железо нужно каждому: на плуг, топор и копьё', 'рядом с вождём появляется вторая сила']), who: [smith.id, L.id], gs: [g.id], causes: b.ownEv && eventById(S, b.ownEv) ? [b.ownEv] : undefined });
      bio(S, smith, 'trade', 'Богаче вождя', ev.id);
      bump(L, smith, -0.05);
    }
  } else if (job === 'smeltIron' && ow && b.owner.type === 'chief') {
    // the chief keeps a quarter of the blooms and sells them
    const share = Math.min(g.iron || 0, amount * 0.25);
    if (share > 0) { g.iron -= share; ow.wealth += share * (S.price.iron ?? BASE.iron) * 0.6; ow.status += 0.1; I.chiefIron += share; }
  }
}

// a building whose owner died: to the heir, else back to the village (a workshop is not shut)
function craftHeirs(S, g) {
  const I = ironStats(S);
  for (const b of g.builds || []) {
    if (!OWNED_WORKS[b.kind] || b.state === 'ruin' || !b.owner || b.owner.type === 'community') continue;
    const before = b.owner.id;
    buildingHeir(S, g, b);
    if (b.closed) { delete b.closed; b.owner = { type: 'community', id: g.id }; I.toCommon++; }
    else if (b.owner.id !== before) I.inherit++;
  }
}
// a master's child learns the craft at the parent's side
function craftApprentices(S, g) {
  const I = ironStats(S);
  for (const id of g.members) {
    const a = S._a.get(id); if (!a || a.age < 12 || a.age > 22 || a.master || a.teacher || unfree(a)) continue;
    const craft = m => MASTER_WORD[m.master] ? m.master : m.craftOf;
    const p = [a.father, a.mother].map(x => S._a.get(x)).find(m => m && m.group === g.id && craft(m));
    if (!p || rnd(S) > 0.5) continue;
    const job = craft(p);
    a.teacher = p.id; a.teacherName = p.name; a.xp[job] = (a.xp[job] || 0) + 0.3; a.craftOf = job; I.apprentices++;
    bump(a, p, 0.15); bio(S, a, 'apprentice', `Учится у ${p.sex === 'f' ? 'матери' : 'отца'}: ${TITLE[job]}`);
  }
}

// after a caravan's deal (41-trade): the owners' share of the sale, and who comes to depend on whose iron
function ironTrade(S, A, B, c, merchant) {
  const I = ironStats(S), V = c.qx * c.px;
  if (IRON_GOODS.has(c.x) || IRON_GOODS.has(c.y)) I.ironTrades++;
  if (c.x === 'salt' || c.y === 'salt') I.saltTrades++;
  if (c.x === 'pots' || c.y === 'pots') I.potTrades++;
  const r = S.routes[key(A.id, B.id)];
  if (r) { r.goods ||= {}; for (const k of [c.x, c.y]) r.goods[k] = (r.goods[k] || 0) + 1; }
  // the seller's workshop owner takes a share of what was sold
  for (const [seller, k, val] of [[A, c.x, V], [B, c.y, c.qy * c.py]]) {
    const kind = k === 'salt' ? 'saltern' : k === 'pots' ? 'kiln' : k === 'ironTools' ? 'smithy' : k === 'iron' ? 'bloomery' : null;
    const b = kind && craftBuilding(seller, kind), ow = craftOwner(S, seller, b);
    if (ow && ow.group === seller.id) { ow.wealth += val * 0.15; I.ownerSales += val * 0.15; }
  }
  // the buyer of iron
  const buyer = IRON_GOODS.has(c.x) ? B : IRON_GOODS.has(c.y) ? A : null; if (!buyer) return;
  const seller = buyer === A ? B : A;
  if (craftBuilding(buyer, 'smithy') && craftBuilding(buyer, 'bloomery')) return;
  const from = buyer.ironFrom ||= {}; from[seller.id] = (from[seller.id] || 0) + 1;
  const LB = S._a.get(buyer.leader), LS = S._a.get(seller.leader);
  if (buyer.ironDep === seller.id) {
    if (LB && LS) bump(LB, LS, 0.04);
    const k = key(A.id, B.id); if (S.hostility[k]) S.hostility[k] = Math.max(0, S.hostility[k] - 0.02);
    return;
  }
  if (from[seller.id] < 3 || from[seller.id] < 2 * Math.max(0, ...Object.entries(from).filter(([id]) => +id !== seller.id).map(([, n]) => n))) return;
  buyer.ironDep = seller.id; I.deps++;
  const ev = log(S, 'trade', `«${buyer.name}» зависит от железа «${seller.name}»`, buyer.home.x, buyer.home.y, seller.hue,
    { why: sent([`своего ${craftBuilding(buyer, 'smithy') ? 'горна' : 'кузнеца'} у «${buyer.name}» нет`, `${from[seller.id]} ${pl(from[seller.id], 'раз', 'раза', 'раз')} железо везли из «${seller.name}»`, 'без него не будет ни сошника, ни топора, ни наконечника', 'с тем, кто продаёт железо, не ссорятся']), who: [LB && LB.id, LS && LS.id, merchant && merchant.id].filter(Boolean), gs: [buyer.id, seller.id] });
  buyer.ironDepEv = cite(S, ev.id);
}

// a village that no longer buys from its smith-neighbour, or that has its own smith now, is free of the debt
function ironDepYear(S, g) {
  if (g.ironDep === undefined || g.ironDep === null) return;
  const s = S._g.get(g.ironDep);
  if (!s || s.dead || (craftBuilding(g, 'smithy') && (g.iron || 0) >= 1)) { g.ironDep = null; g.ironFrom = {}; }
  else if (g.ironFrom) for (const k in g.ironFrom) g.ironFrom[k] *= 0.7;
}

// ships from over the sea: an island with no bloomery of its own buys iron tools at a high price on its shore
function overseasYear(S) {
  if (S.groups.some(g => g.home && !g.dead && craftBuilding(g, 'bloomery'))) return;
  const I = ironStats(S);
  const shore = S.groups.filter(g => g.home && !g.dead && g.landing && g.members.length >= 8 && ironToolsOf(g) < g.members.length * 0.4 && g.treasury > g.members.length * 6 + 25);
  for (const g of shore) {
    if (rnd(S) > 0.2) continue;
    const price = BASE.ironTools * 2 * circleIronPrice(S), q = Math.min(4, Math.floor((g.treasury - g.members.length * 6) / price));
    if (q < 1) continue;
    g.treasury -= q * price; g.ironTools = ironToolsOf(g) + q; g.tools = (g.tools || 0) + q;
    I.overseas++; I.overseasTools += q;
    const L = S._a.get(g.leader);
    const ev = log(S, 'trade', `К берегу «${g.name}» пристаёт заморский корабль: ${q} ${pl(q, 'железное орудие', 'железных орудия', 'железных орудий')} за ${Math.round(q * price)} мер еды`, g.landing.x, g.landing.y, g.hue,
      { why: sent(['на острове нет ни руды в деле, ни горна', 'чужие купцы знают это и берут вдвое', 'железо всё равно дешевле, чем жить с каменными топорами']), who: L ? [L.id] : undefined, gs: [g.id] });
    if (!S.firstShip) { S.firstShip = true; ev.first = true; }
    break;
  }
}

// iron and salt go with the tribute too
function tributeGoods(S, g, lord, rate) {
  const I = ironStats(S);
  const fe = (g.iron || 0) * rate * 1.5, sa = (g.salt || 0) * rate * 1.5;
  if (fe > 0) { g.iron -= fe; lord.iron = (lord.iron || 0) + fe; I.tribIron += fe; }
  if (sa > 0) { g.salt -= sa; lord.salt = (lord.salt || 0) + sa; I.tribSalt += sa; }
}

// the goods a trade road mainly carries give it a name
function wayWare(r) {
  if (!r || !r.goods) return null;
  const t = Object.values(r.goods).reduce((s, n) => s + n, 0), salt = r.goods.salt || 0, iron = (r.goods.iron || 0) + (r.goods.ironTools || 0);
  if (t < 4) return null;
  return salt >= t * 0.4 && salt >= iron ? 'salt' : iron >= t * 0.4 ? 'iron' : null;
}
function ironWay(S, w, r) {
  const ware = wayWare(r); if (ware === (w.ware || null)) return;
  w.ware = ware; w.name = wayName(S, w);
  if (ware) { const I = ironStats(S); if (ware === 'salt') I.saltRoads++; else I.ironRoads++; }
}

function ironYear(S) {
  for (const g of S.groups) {
    if (!g.home || g.dead) continue;
    craftHeirs(S, g); craftApprentices(S, g); ironDepYear(S, g);
  }
  overseasYear(S);
}

// war: iron arms; a raider takes the smith first
const ironCov = g => Math.min(1, ironToolsOf(g) / Math.max(1, g.members.length * 0.6));
function smithFirst(S, pool) {
  const i = pool.findIndex(m => m.master === 'forgeIron' || m.master === 'smeltIron' || m.craftOf === 'forgeIron');
  if (i < 0 || rnd(S) > 0.6) return null;
  ironStats(S).smithTaken++;
  return pool.splice(i, 1)[0];
}

function ironView(S, g) {
  const own = kind => { const b = craftBuilding(g, kind); if (!b || !b.owner) return null; const ow = craftOwner(S, g, b); return { type: b.owner.type, name: ow ? ow.name : null }; };
  const dep = g.ironDep != null && S._g.get(g.ironDep);
  return { owners: { smithy: own('smithy'), kiln: own('kiln'), bloomery: own('bloomery'), saltern: own('saltern') }, ironDep: dep ? { id: dep.id, name: dep.name } : null };
}
/* ---------- ЛМ: the world's lore in the game (docs/WORLD_LORE.md, docs/LORE.md) ---------- */
// The lore is a frame, not rails: it names why people came, what lies over the sea and how the island's story is told.
// Everything here reads the world and never decides anything in it.

// ЛМ1: the First Landing sheet — year 0, the shores the first boats left, their stories, and the line of tension
// when two or three homelands land on one island.
const YEAR0 = {
  title: 'Год Нулевой',
  text: 'Столетиями путь к Мглистым Островам держали ледяные течения, шквалы и глухой туман. Два десятилетия назад Старый Круг треснул: холодные дождливые осени опустошили амбары, старый союз распался, запылали междоусобицы. В этот год льды в Сером проливе впервые за век отступили рано — и тёплое течение открыло проход сквозь туман.',
  saying: 'Земля там добрая, да море к ней заперто.'
};
const LANDING_TENSION = 'Они ещё не знают, что по ту сторону хребта на гальку уже вытащили другие лодки — и принесли с собой чужую память.';
function homelandView(S, h) {
  const o = ORIGINS[h.origin], sh = homeShore(h);
  let alive = 0; for (const a of S.agents) if (a.homeland === h.id) alive++;
  return { id: h.id, name: h.name, origin: h.origin, kind: o.name, story: o.story, title: o.lore.title, text: o.lore.text,
    shore: sh ? sh.name : null, shoreKey: o.shore, shoreLoc: sh ? sh.loc : '', faith: h.faith && S.faiths && S.faiths[h.faith] ? S.faiths[h.faith].name : null, alive };
}
// the landing sheet: the first boats' homelands (the first nh homelands), and the later ones that came after them
function landingView(S) {
  const hs = S.homelands || [], nh = (S.setupUsed && S.setupUsed.homelands) || Math.min(hs.length, 1);
  const first = hs.slice(0, nh).map(h => homelandView(S, h)), later = hs.slice(nh).map(h => homelandView(S, h));
  const used = new Set(first.map(h => h.shoreKey));
  return { year0: YEAR0, boats: first, later, tension: first.length > 1 ? LANDING_TENSION : null,
    shores: Object.keys(SHORES).map(k => Object.assign({ key: k, landed: used.has(k) }, SHORES[k])) };
}

// ЛМ2: the Four Ages of the island (WORLD_LORE §5). An age is not a timer but a reading of the island's history: it
// begins when enough of its signs are there, and never sooner than some years after the previous one. Islands differ:
// one reaches the Age of Yards at year 12, another stays in the Age of Huts for thirty years. S.ages only records when
// each age began and by which signs; nothing in the world reads it.
const AGES = [
  { k: 'huts', name: 'Век Шалашей и Соли', question: 'Выживет ли вообще твой берег?' },
  { k: 'yards', name: 'Век Дворов и Сговоров', question: 'Кому достанется мельница, брод и голос на сходе?', after: 12, need: 3 },
  { k: 'banner', name: 'Век Знамени и Веры', question: 'Чей закон и чья правда останутся на острове?', after: 25, need: 3 },
  { k: 'oversea', name: 'Век Заморья', question: 'Станет ли остров державой, с которой считается старый материк?', after: 20, need: 3 }
];
const AGE_SIGN = {
  mill: 'у брода встала первая мельница', bridge: 'через реку перекинут мост', land: 'поля поделены по дворам',
  debts: 'в долгах ходят уже не один двор', rich: 'поднялись первые богатые дворы с залами и длинными домами', feud: 'соседи впервые сошлись с оружием',
  saint: 'деды из первых лодок стали святыми преданий', schism: 'вера раскололась', fort: 'поднялся каменный или земляной острог',
  temple: 'выстроен храм', dynasty: 'власть переходит по наследству', founders: 'ушёл из жизни последний из первых лодок',
  ships: 'заморские суда ходят к острову не в диковину', many: 'на острове живут сотни людей', town: 'выросло большое село'
};
const builtKinds = S => { const k = new Set(); for (const g of S.groups) for (const b of g.builds || []) if (b.state !== 'ruin') k.add(b.kind); return k; };
function ageSigns(S, k) {
  const out = [], st = S.stats || {}, bk = builtKinds(S), live = S.groups.filter(g => g.home && !g.dead);
  if (k === 'yards') {
    if (bk.has('mill')) out.push('mill');
    if (bk.has('bridge')) out.push('bridge');
    if (live.some(g => g.land === 'private')) out.push('land');
    if (S.agents.filter(a => a.debt > 0.5).length >= 2) out.push('debts');
    if (live.some(g => g.houses.some(h => !h.ruined && (h.kind === 'hall' || h.kind === 'long')))) out.push('rich');
    if ((st.wars || 0) >= 1) out.push('feud');
  } else if (k === 'banner') {
    if ((st.heroCults || 0) >= 1) out.push('saint');
    if ((st.schismsFaith || 0) >= 1) out.push('schism');
    const f = st.forts || {}; if ((f.rampart || 0) + (f.hillfort || 0) + (f.castle || 0) > 0) out.push('fort');
    if (bk.has('temple')) out.push('temple');
    if (live.some(g => g.dynasty)) out.push('dynasty');
    if (!S.agents.some(a => a.bio && a.bio[0] && a.bio[0][0] === 0 && a.age >= 1)) out.push('founders');
  } else if (k === 'oversea') {
    if (((st.iron && st.iron.overseas) || 0) + ((st.lore && st.lore.ships) || 0) >= 5) out.push('ships');
    if (S.agents.length >= 250) out.push('many');
    if (live.some(g => g.members.length >= 80)) out.push('town');
  }
  return out;
}
// once a year: has the next age begun?
function ageYear(S) {
  if (!S.ages) S.ages = [{ k: 'huts', t: 0, signs: [] }];
  const cur = S.ages[S.ages.length - 1], i = AGES.findIndex(x => x.k === cur.k), next = AGES[i + 1];
  if (!next || S.tick - cur.t < next.after * 360) return;
  const signs = ageSigns(S, next.k);
  if (signs.length >= next.need) S.ages.push({ k: next.k, t: S.tick, signs });
}
function ageView(S) {
  const list = (S.ages || [{ k: 'huts', t: 0, signs: [] }]).map(x => {
    const A = AGES.find(y => y.k === x.k);
    return { k: x.k, name: A.name, question: A.question, year: Math.floor(x.t / 360), signs: x.signs.map(s => AGE_SIGN[s]) };
  });
  const cur = list[list.length - 1], nx = AGES[AGES.findIndex(y => y.k === cur.k) + 1];
  return { now: cur, ages: list, next: nx ? { name: nx.name, signs: ageSigns(S, nx.k).map(s => AGE_SIGN[s]), need: nx.need } : null };
}

// ЛМ3: the epitaph of a line (WORLD_LORE §6) — one or two sentences in the tone of a saga, made strictly of what the
// person's life chronicle (a.bio), ties and household hold. Every phrase points to the line it came from.
// Works for the living, for a legend in S.legends, or for a person object the caller kept (the campaign's hero).
const EPI_DEED = {
  found: ['поднял новую деревню', 'подняла новую деревню'], leader: ['водил общину', 'водила общину'],
  coup: ['взял власть силой', 'взяла власть силой'], law: ['дал общине закон', 'дала общине закон'],
  master: ['стал мастером своего дела', 'стала мастерицей своего дела'], aid: ['кормил соседей в голодный год', 'кормила соседей в голодный год'],
  battle: ['бился в сече', 'билась в сече'], battleW: ['вернулся с победой из сечи', 'вернулась с победой из сечи'],
  revenge: ['отомстил за кровь', 'отомстила за кровь'], wergild: ['взял выкуп вместо крови', 'взяла выкуп вместо крови'],
  reconcile: ['помирился с врагом', 'помирилась с врагом'], exiled: ['знал изгнание', 'знала изгнание'],
  returned: ['вернулся из изгнания', 'вернулась из изгнания'], freed: ['вырвался из кабалы', 'вырвалась из кабалы'],
  plague: ['пережил мор', 'пережила мор'], schism: ['увёл единоверцев в новый толк', 'увела единоверцев в новый толк'],
  deposed: ['был свергнут', 'была свергнута'], deal: ['держал слово в уговорах', 'держала слово в уговорах'], trade: ['вёл торговлю', 'вела торговлю']
};
const EPI_RANK = ['found', 'leader', 'coup', 'law', 'aid', 'build', 'revenge', 'returned', 'freed', 'schism', 'reconcile', 'wergild', 'plague', 'master', 'exiled', 'deposed', 'battleW', 'battle', 'deal', 'trade'];
function epiBuild(line, f) {
  const s = line[2] || '';
  if (/мельниц/.test(s)) return f ? 'поставила мельницу у реки' : 'поставил мельницу у реки';
  if (/замок|острог|вал/.test(s)) return f ? 'подняла крепость' : 'поднял крепость';
  if (/сад/.test(s)) return f ? 'посадила сад у двора' : 'посадил сад у двора';
  if (/корчм|постоял/.test(s)) return f ? 'держала двор для гостей' : 'держал двор для гостей';
  return f ? 'строила для общины' : 'строил для общины';
}
function epitaph(S, who) {
  const a = typeof who === 'object' && who ? who : S._a.get(who) || (S.legends || []).find(l => l.id === who);
  if (!a || !a.bio || !a.bio.length) return null;
  const f = a.sex === 'f', refs = [], parts = [];
  const born0 = a.bio[0], first = born0 && born0[0] < 360 && /Приплывает/.test(born0[2] || '');
  const g = S._g.get(a.group), head = first ? `${a.name}, ${f ? 'дочь' : 'сын'} первых лодок` : `${a.name}${g ? ' из «' + g.name + '»' : ''}`;
  if (first) refs.push({ what: 'первые лодки', line: born0 });
  // the two weightiest deeds, each once, with the year when the line is a hardship
  const seen = new Set();
  for (const k of EPI_RANK) {
    if (parts.length >= 2) break;
    const line = a.bio.find(l => l[1] === k); if (!line || seen.has(k)) continue; seen.add(k);
    let p = k === 'build' ? epiBuild(line, f) : EPI_DEED[k][f ? 1 : 0];
    if (k === 'plague' || k === 'aid') p += ` ${Math.floor(line[0] / 360)}-го года`;
    parts.push(p); refs.push({ what: p, line });
  }
  // what was left to the children: a house, debts or none
  const kids = (S.agents || []).filter(x => x.father === a.id || x.mother === a.id).length;
  let legacy = '';
  if (kids) {
    const house = a.bio.some(l => l[1] === 'house' || l[1] === 'inheritHouse');
    legacy = (a.debt || 0) > 0.5 ? (f ? 'оставила детям долги' : 'оставил детям долги') : house ? (f ? 'оставила детям крепкий двор без долгов' : 'оставил детям крепкий двор без долгов') : (f ? 'оставила детей на ногах' : 'оставил детей на ногах');
    refs.push({ what: legacy, kids, debt: Math.round(a.debt || 0) });
  }
  const deeds = parts.concat(legacy ? [legacy] : []);
  let text = deeds.length ? `${head}: ${deeds.length > 1 ? deeds.slice(0, -1).join(', ') + ' и ' + deeds[deeds.length - 1] : deeds[0]}.` : `${head}: ${f ? 'прожила' : 'прожил'} свой век тихо, на своём дворе.`;
  // ties left to the line: true friends, and an implacable enemy
  const bonds = Object.values(a.bonds || {}), friends = bonds.filter(b => b[0] === 'friend' || b[0] === 'sworn').length, enemies = bonds.filter(b => b[0] === 'enemy').length;
  if (friends || enemies) {
    const fr = friends ? `${friends > 1 ? friends + ' ' + pl(friends, 'верного друга', 'верных друга', 'верных друзей') : 'верного друга'}` : '';
    const en = enemies ? (enemies > 1 ? `${enemies} ${pl(enemies, 'непримиримого врага', 'непримиримых врага', 'непримиримых врагов')}` : 'одного непримиримого врага') : '';
    text += ` ${f ? 'Ушла' : 'Ушёл'}, оставив роду ${fr && en ? fr + ' — и ' + en : fr || en}.`;
    refs.push({ what: 'связи', friends, enemies });
  }
  return { text, refs };
}

// ЛМ4: the Shadow of the Former (WORLD_LORE §3). In year 0 the island is empty but not blank: a weathered ring of stones
// above a bay, an old ford, a mossy mound or two — left by ordinary people who lived here centuries before. Nobody knows
// where they went. Each village that settles within sight of a trace tells its own answer, from what it carries: those who
// fled a war say the Former killed each other in a blood feud; a zealous faith says they broke their oath to the land and
// the water; fishers and traders say they sailed away when the forest ran out; the others that a plague mowed them down in
// three long winters. A village that tells of a broken oath holds the stones and the mound in awe: where its faith keeps the
// ancestors, the mountain or rare strong rites, the place becomes holy to it and pilgrims walk there (В2). A mound that is
// ploughed over is defiled: the devout of the village blame their leader, and those who hold it holy remember the outrage.
// Placement uses hashes of the seed, not the world's random stream, so the landing is the same as without the Former.
const OLD_TALE = {
  plague: 'их выкосил мор в три долгие зимы',
  feud: 'они перебили друг друга в кровной вражде родов',
  sea: 'они ушли назад за море, когда иссяк лес',
  oath: 'они нарушили клятву земле и воде'
};
const OLD_NAME = { ring: 'Камни Прежних', ford: 'Старый брод', mound: 'Курган Прежних', mound2: 'Мшистый курган' };
const OLD_REACH = 300;
function loreStats(S) { return S.stats.lore || (S.stats.lore = { traces: 0, tales: 0, plague: 0, feud: 0, sea: 0, oath: 0, holy: 0, defiled: 0, ships: 0 }); }
const oldPlaces = S => (S.places || []).filter(p => p.old);
function nearTer(S, c, set, r) {
  const i = c % N, j = (c / N) | 0;
  for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < N && jj < N && set.includes(S.ter[jj * N + ii])) return true; }
  return false;
}
function oldTraces(S) {
  const h = k => hash01((S.seed | 0) * 31 + k * 977), cells = [];
  for (let c = 0; c < N * N; c++) cells.push(c);
  const pick = (list, k) => list.length ? list[Math.floor(h(k) * list.length) % list.length] : null;
  const ring = pick(cells.filter(c => S.ter[c] === 'h' && nearTer(S, c, ['s'], 4)), 1) ?? pick(cells.filter(c => S.ter[c] === 'h'), 2) ?? pick(cells.filter(c => 'gr'.includes(S.ter[c]) && nearTer(S, c, ['s'], 2)), 3);
  const fords = Object.keys(S.ford || {}).map(Number).sort((a, b) => a - b), ford = fords.length ? fords[Math.floor(fords.length / 2)] : null;
  const inland = cells.filter(c => 'gr'.includes(S.ter[c]) && !nearTer(S, c, ['s', 'w'], 3));
  const mound = pick(inland, 4), mound2 = h(5) < 0.5 ? pick(inland.filter(c => mound === null || Math.hypot((c % N) - (mound % N), ((c / N) | 0) - ((mound / N) | 0)) > 12), 6) : null;
  const set = [['ring', ring], ['ford', ford], ['mound', mound], ['mound2', mound2]].filter(([, c]) => c !== null && c !== undefined);
  if (!set.length) return;
  const what = set.map(([k]) => ({ ring: 'выветренный каменный круг над бухтой', ford: 'старый брод', mound: 'безымянный мшистый курган', mound2: 'ещё один курган' })[k]);
  const ev = cite(S, log(S, 'genesis', `На пустом острове молча стоят следы Прежних: ${what.join(', ')}. Кто здесь жил и куда ушёл, не знает никто.`, ((set[0][1] % N) + 0.5) * CS, (((set[0][1] / N) | 0) + 0.5) * CS, 40).id);
  for (const [k, c] of set) {
    namePlace(S, { name: OLD_NAME[k], kind: k === 'ford' ? 'ford' : k === 'ring' ? 'hill' : 'field', old: k === 'mound2' ? 'mound' : k, c, x: ((c % N) + 0.5) * CS, y: (((c / N) | 0) + 0.5) * CS, ev });
    loreStats(S).traces++;
  }
}
// which answer a village tells, from what it carries
function oldTaleOf(S, g) {
  const f = faithOf(S, g.faith), h = k => hash01(g.id * 17 + (S.seed | 0) * 3 + k * 101) * 1.6;
  const score = {
    oath: (f && (f.zeal === 'zealous' || f.zeal === 'fanatic') ? 1.2 : 0) + h(1),
    feud: (g.origin === 'refugees' ? 0.8 : 0) + ((g.mem || []).some(m => m.kind === 'blood' && m.w > 0.8) ? 0.8 : 0) + h(2),
    sea: (g.origin === 'fishers' || g.origin === 'traders' ? 1.2 : 0) + h(3),
    plague: ((g.mem || []).some(m => m.sub === 'plague' || m.kind === 'plague') ? 1.2 : 0) + h(4) + 0.2
  };
  return Object.keys(score).sort((x, y) => score[y] - score[x])[0];
}
const awes = f => f && (f.base === 'культ Предков' || f.base === 'культ Горы' || f.mode === 'rites');
function oldYear(S) {
  const ps = oldPlaces(S); if (!ps.length) return;
  const L = loreStats(S);
  for (const g of S.groups) {
    if (g.dead || !g.home) continue;
    for (const p of ps) {
      if (Math.hypot(p.x - g.home.x, p.y - g.home.y) > OLD_REACH) continue;
      const tales = g.oldTales || (g.oldTales = {});
      if (tales[p.id]) continue;
      const v = oldTaleOf(S, g), first = !Object.keys(tales).length;
      tales[p.id] = { v, t: S.tick };
      L.tales++; L[v]++;
      let ev = null;
      if (first) ev = log(S, 'myth', `В «${g.name}» рассказывают о Прежних: ${OLD_TALE[v]}. Вон ${p.name} — память о них`, p.x, p.y, g.hue, { gs: [g.id], why: sent([`деревня стоит в виду места ${p.name}`, { feud: 'сами бежали от войны и помнят кровь', oath: 'их вера строга к клятвам', sea: 'сами пришли с моря', plague: 'так говорят старики у костра' }[v]]) });
      if (ev) tales[p.id].ev = cite(S, ev.id);
    }
  }
  // a generation of telling of a broken oath: the stones or a mound become holy, one place of the Former for each faith
  for (const g of S.groups) {
    if (g.dead || !g.home || !g.oldTales) continue;
    const f = faithOf(S, g.faith); if (!awes(f) || ps.some(q => q.sacred === g.faith && q.old)) continue;
    for (const p of ps) {
      const tl = g.oldTales[p.id];
      if (!tl || tl.v !== 'oath' || S.tick - tl.t < 360 * 15 || p.old === 'ford' || p.sacred || p.defiled) continue;
      p.sacred = g.faith; p.hero = 'Прежних'; p.cultSince = S.tick; L.holy++;
      const hev = log(S, 'faith', `«${g.name}» почитает ${p.name}: здесь лежат Прежние, что нарушили клятву, и их надо задабривать`, p.x, p.y, f.hue, { gs: [g.id], causes: tl.ev ? [tl.ev] : undefined, why: sent(['о Прежних здесь рассказывают уже поколение', `${f.name} чтит ${f.base === 'культ Горы' ? 'гору' : f.base === 'культ Предков' ? 'предков' : 'редкие сильные обряды'}`]) });
      p.cultEv = hev.id;
      break;
    }
  }
  // a mound under the plough
  for (const p of ps) {
    if (p.old !== 'mound' || p.defiled) continue;
    const g = S.groups.find(o => !o.dead && o.home && o.fields.some(f => f.c === p.c)); if (!g) continue;
    p.defiled = S.tick; L.defiled++;
    const Ld = S._a.get(g.leader), tale = g.oldTales && g.oldTales[p.id];
    const dev = log(S, 'faith', `«${g.name}» распахивает ${p.name}${tale && tale.v === 'oath' ? ' — старики говорят, быть беде' : ''}`, p.x, p.y, g.hue, { gs: [g.id], why: sent([`земли у деревни мало хорошей`, Ld ? `${Ld.name} ${fem(Ld, 'велел', 'велела')} пахать` : null].filter(Boolean)) });
    if (Ld) for (const id of g.members) { const a = S._a.get(id); if (a && a !== Ld && (a.piety || 0) > 0.6 && awes(faithOf(S, a.faith))) bump(a, Ld, -0.15); }
    if (p.sacred) for (const o of S.groups) if (!o.dead && o.home && o.faith === p.sacred) remember(S, o, { ev: dev.id, kind: 'blood', tone: 'loss', w: o === g ? 0.6 : 0.9, what: `осквернение кургана Прежних`, other: o === g ? undefined : g.id, place: p.id });
  }
}
function oldView(S) {
  return oldPlaces(S).map(p => ({ id: p.id, name: p.name, old: p.old, x: p.x, y: p.y, sacred: p.sacred ? ((S.faiths || {})[p.sacred] || {}).name || null : null, defiled: p.defiled ? Math.floor(p.defiled / 360) : null,
    tales: S.groups.filter(g => g.oldTales && g.oldTales[p.id]).map(g => ({ g: g.id, village: g.name, tale: OLD_TALE[g.oldTales[p.id].v], since: Math.floor(g.oldTales[p.id].t / 360) })) }));
}

// ЛМ5: the Big World over the sea (WORLD_LORE §2, §6). The three shores of the Old Circle live slowly and out of sight:
// strife, peace, hungry years, a long summer. In year 0 all three are in the Troubles (the Smuta): war on the Iron Creeks,
// the priests' schism on the Royal Shore, hungry years in the Salt Marches. Each year a shore may change its state, a
// troubled one more readily settling down. What happens there decides who comes in a later boat and how many: a war
// sends refugees, a schism exiles, hungry years colonists, a long summer traders. The Iron Creeks decide what overseas
// iron costs. Ships bring the news; a ship that lands at a village is how the island (and the hero) learns of the world.
const CIRCLE = {
  stolny: { calm: 'на Стольном Берегу новый князь мирит жрецов, подати стали легче', schism: 'на Стольном Берегу снова спор жрецов, корабли уходят полные беглецов', hunger: 'на Стольном Берегу тиуны выгребают амбары, люди продают семенное зерно' },
  zavodi: { calm: 'на Железных Заводях дружины разошлись по домам, железо подешевело', war: 'на Железных Заводях западные князья опять жгут посады', hunger: 'с Железных Заводей дошёл слух о большом пожаре на верфях: железо и смола там нынче в цене' },
  solyanye: { calm: 'в Соляных Пределах торг идёт ровно, соль в обычной цене', boom: 'в проливе нынче чистая вода — лето обещало быть долгим', hunger: 'в Соляных Пределах падёж скота, артели сидят без рыбы' }
};
const CIRCLE_WORD = { calm: 'мир', schism: 'раскол жрецов', war: 'междоусобица', hunger: 'голодные годы', boom: 'долгое лето' };
const CIRCLE0 = { stolny: 'schism', zavodi: 'war', solyanye: 'hunger' };
// the Old Circle draws its chances from hashes of the seed and the day, not from the world's random stream: the island's
// own history is moved only by what the shores actually do to it
const crnd = (S, k) => hash01((S.seed | 0) * 7919 + S.tick * 131 + k * 977);
function circleOf(S) { if (!S.circle) { S.circle = {}; for (const k in CIRCLE0) S.circle[k] = { s: CIRCLE0[k], t: 0 }; } return S.circle; }
const turmoil = (S, k) => circleOf(S)[k].s !== 'calm';
function circleYear(S) {
  const C = circleOf(S);
  for (const k in CIRCLE) {
    const c = C[k], p = c.s === 'calm' ? 0.08 : 0.14, i = Object.keys(CIRCLE).indexOf(k) * 3;
    if (crnd(S, i + 1) >= p) continue;
    const opts = Object.keys(CIRCLE[k]).filter(s => s !== c.s);
    const s = c.s !== 'calm' && crnd(S, i + 2) < 0.7 ? 'calm' : opts[Math.floor(crnd(S, i + 3) * opts.length)];
    C[k] = { s, t: S.tick };
  }
}
// who comes in a later boat: the shores in trouble send their people
function circleOrigin(S) {
  if (rnd(S) >= 0.5 && rnd(S) >= 0.5) rnd(S); // the draws the old choice made, so the world's random stream stays in step
  const C = circleOf(S), w = {
    refugees: C.zavodi.s === 'war' ? 3 : 0.4, exiles: C.stolny.s === 'schism' ? 1.6 : 0.15,
    colonists: C.stolny.s === 'hunger' ? 2 : C.solyanye.s === 'hunger' ? 1 : 0.4, traders: C.solyanye.s === 'boom' ? 2 : 0.6, fishers: 0.4
  };
  let r = crnd(S, 20 + (S.homelands || []).length) * Object.values(w).reduce((a, b) => a + b, 0);
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'traders';
}
// how many boats: an island far into its history still gets them when the Old Circle is in trouble
function circleBoats(S) { let n = 0; for (const k in CIRCLE) if (turmoil(S, k)) n++; return [0.5, 1, 1.6, 2.2][n]; }
// overseas iron is dearer when the Iron Creeks burn or starve
function circleIronPrice(S) { const s = circleOf(S).zavodi.s; return s === 'war' ? 1.4 : s === 'hunger' ? 1.2 : 1; }
// why the boat came: the news of its shore
const CIRCLE_WHY = { stolny: { schism: 'дома снова гонят несогласных с жрецами', hunger: 'дома тиуны выгребли амбары до дна' }, zavodi: { war: 'дома князья опять жгут посады', hunger: 'дома голод и пожары на верфях' }, solyanye: { boom: 'в проливе чистая вода, плыть легко', hunger: 'дома падёж скота и пустые сети' } };
function circleWhy(S, home) { const o = ORIGINS[home.origin], c = circleOf(S)[o.shore]; return (c && CIRCLE_WHY[o.shore][c.s]) || null; }
// a ship with news: now and then a ship from the Salt Marches (more often in a long summer) puts in at a village on the
// shore; it trades a little salt and cloth for food and leaves the news of one shore in the chronicle
function newsShipYear(S) {
  const C = circleOf(S), L = loreStats(S);
  const p = C.solyanye.s === 'boom' ? 0.25 : C.solyanye.s === 'hunger' ? 0.06 : 0.12;
  // the island is unknown at first: ships put in once it has yards worth trading with (the Age of Yards, ЛМ2)
  if (!S.ages || S.ages.length < 2 || crnd(S, 30) >= p) return;
  const shore = S.groups.filter(g => g.home && !g.dead && g.landing && g.members.length >= 6);
  if (!shore.length) return;
  const g = shore[Math.floor(crnd(S, 31) * shore.length)], ks = Object.keys(CIRCLE), k = ks[Math.floor(crnd(S, 32) * ks.length)];
  let news = `Кормчий передал: ${CIRCLE[k][C[k].s]}.`;
  if (crnd(S, 33) < 0.25) news = 'Кормчий удивился нашим срубам у реки: на Старом Берегу всё ещё верят, что здесь лишь туман да камни Прежних.';
  // a little trade: salt and cloth for food, if the village can spare it
  let trade = '';
  if (g.treasury > g.members.length * 8 + 20) { g.treasury -= 6; g.cloth = (g.cloth || 0) + 1; g.salt = (g.salt || 0) + 2; trade = ' Взяли две меры соли и кусок сукна за шесть мер еды.'; }
  L.ships++;
  log(S, 'trade', `К берегу «${g.name}» пристаёт заморский корабль. ${news}${trade}`, g.landing.x, g.landing.y, g.hue, { gs: [g.id], why: sent([`корабль из Соляных Пределов`, C.solyanye.s === 'boom' ? 'в проливе чистая вода, суда ходят часто' : 'суда к Мглистым Островам ходят редко']) });
}
function circleView(S) {
  const C = circleOf(S);
  return Object.keys(CIRCLE).map(k => ({ key: k, name: SHORES[k].name, state: C[k].s, word: CIRCLE_WORD[C[k].s], since: Math.floor(C[k].t / 360), news: CIRCLE[k][C[k].s] }));
}

// ЛМ6: omens (WORLD_LORE §3, docs/FAITH.md). The world has no wonders, but people see signs: a dry year, a plague, a tailed
// star over the sea. Each faith reads the sign by its character. A zealous or fanatic faith calls it a punishment: its
// people grow more devout, and where unbelievers live among them the believers turn from them. A warm faith gives no
// answer: in a village the sign struck, people of little devotion turn to the most zealous faith nearby, the one that
// "foretold" it. And where a mound of the Former was ploughed up within twenty years, the villages that hold the oath tale
// or the mound holy lay the disaster at the ploughmen's door. A comet harms nobody; it only stirs the faithful.
// Signs are read once a year from the chronicle (droughts and plagues are logged where they begin), so the files of water
// and plague are not touched. S.omens: [{ k, t, ev }].
const OMEN_WORD = { drought: 'засухи', plague: 'мора', comet: 'хвостатой звезды' };
function omenStats(S) { return S.stats.omens || (S.stats.omens = { drought: 0, plague: 0, comet: 0, devout: 0, blamed: 0, converted: 0, mound: 0 }); }
const gByName = (S, text) => { const m = /«([^»]+)»/.exec(text || ''); return m ? S.groups.find(g => g.name === m[1] && !g.dead) : null; };
function omenYear(S) {
  const seen = S.omenSeen || 0, fresh = [];
  for (const e of S.events) if (e.id > seen && ((e.type === 'drought') || (e.type === 'plague' && /^Мор в «/.test(e.text)))) fresh.push([e.type, e, e.type === 'plague' ? gByName(S, e.text) : null]);
  S.omenSeen = S.evId || 0;
  if (S.tick > 360 * 3 && crnd(S, 40) < 0.02) {
    const ev = log(S, 'omen', 'В небе встаёт хвостатая звезда: сорок ночей она висит над морем', undefined, undefined, 50, { why: sent(['так бывает раз в жизни', 'жрецы и старики толкуют её каждый по-своему']) });
    S.omenSeen = ev.id; fresh.push(['comet', ev, null]);
  }
  for (const [k, ev, g0] of fresh.sort((a, b) => a[1].id - b[1].id)) omen(S, k, ev, g0);
}
function omen(S, k, ev, g0) {
  const O = omenStats(S); O[k]++;
  (S.omens || (S.omens = [])).push({ k, t: S.tick, ev: cite(S, ev.id) }); if (S.omens.length > 30) S.omens.shift();
  const live = S.groups.filter(g => g.home && !g.dead), blame = [];
  for (const g of live) {
    const f = faithOf(S, g.faith), hit = k === 'drought' || (k === 'plague' && g0 && (g === g0 || Math.hypot(g.home.x - g0.home.x, g.home.y - g0.home.y) < 250));
    if (!f || (k !== 'comet' && !hit)) continue;
    const mem = g.members.map(id => S._a.get(id)).filter(a => a && a.age >= 16);
    if (f.zeal === 'zealous' || f.zeal === 'fanatic') {
      // a punishment: the faithful grow more devout, and turn from the unbelievers among them
      const up = f.zeal === 'fanatic' ? 0.07 : 0.04;
      for (const a of mem) if (a.faith === g.faith) a.piety = Math.min(1, (a.piety || 0.5) + up);
      O.devout++;
      const un = mem.filter(a => a.faith && a.faith !== g.faith);
      if (un.length && k !== 'comet') {
        for (const a of mem) if (a.faith === g.faith && (a.piety || 0) > 0.5) for (const b of un) bump(a, b, -0.08);
        O.blamed++; blame.push([g, f, un.length]);
      }
    } else if (hit) {
      // a warm faith has no answer: the lukewarm turn to the most zealous faith nearby, the one that foretold it
      const near = live.filter(o => o !== g && o.faith && o.faith !== g.faith && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 300)
        .map(o => faithOf(S, o.faith)).filter(x => x && (x.zeal === 'zealous' || x.zeal === 'fanatic'))
        .sort((x, y) => (y.zeal === 'fanatic') - (x.zeal === 'fanatic'))[0];
      if (!near) continue;
      const fid = Object.keys(S.faiths).find(id => S.faiths[id] === near);
      const go = mem.filter(a => a.faith === g.faith && (a.piety || 0) < 0.45 && a.id !== g.leader && hash01(a.id * 37 + S.tick) < 0.2);
      if (!go.length) continue;
      const cev = log(S, 'faith', `После ${OMEN_WORD[k]} ${go.length} ${pl(go.length, 'человек', 'человека', 'человек')} из «${g.name}» ${go.length > 1 ? 'обращаются' : 'обращается'} к ${faithCase(near, 'dat')}: там беду предрекали`, g.home.x, g.home.y, near.hue, { gs: [g.id], causes: [ev.id], who: go.map(a => a.id).slice(0, 6), why: sent([`${f.name} ${FAITH_CHAR.zeal.words[f.zeal || 'warm']}, ответа у неё нет`, `рядом ${FAITH_CHAR.zeal.words[near.zeal]} вера`]) });
      for (const a of go) joinFaith(S, a, fid, 'omen', cev.id);
      O.converted += go.length;
    }
  }
  // the chronicle tells of the village that turned from the most unbelievers (the others felt it too, quietly)
  const top = blame.sort((a, b) => b[2] - a[2])[0];
  if (top) { const [g, f, n] = top; log(S, 'faith', `«${g.name}» видит в беде кару: ${f.name} ${f.zeal === 'fanatic' ? 'требует' : 'велит'} сторониться иноверцев — их в деревне ${n}${blame.length > 1 ? `; так толкуют и ещё в ${blame.length - 1} ${pl(blame.length - 1, 'деревне', 'деревнях', 'деревнях')}` : ''}`, g.home.x, g.home.y, f.hue, { gs: blame.map(b => b[0].id), causes: [ev.id], why: sent([`вера ${FAITH_CHAR.zeal.words[f.zeal]}`, `знак ${OMEN_WORD[k]} толкуют как гнев за чужих богов`]) }); }
  // a mound of the Former ploughed up within twenty years: the disaster is laid at the ploughmen's door
  if (k === 'comet') return;
  for (const p of oldPlaces(S)) {
    if (!p.defiled || S.tick - p.defiled > 360 * 20) continue;
    const plower = S.groups.find(o => !o.dead && o.home && o.fields.some(fl => fl.c === p.c)); if (!plower) continue;
    for (const g of live) {
      if (g === plower) continue;
      const tl = g.oldTales && g.oldTales[p.id];
      if (!(tl && tl.v === 'oath') && p.sacred !== g.faith) continue;
      const hk = key(g.id, plower.id); S.hostility[hk] = Math.min(1, (S.hostility[hk] || 0) + 0.15);
      O.mound++;
      log(S, 'faith', `«${g.name}» винит «${plower.name}»: распахали ${p.name} — вот и пришла беда`, p.x, p.y, g.hue, { gs: [g.id, plower.id], causes: [ev.id], why: sent([`курган распахали в ${Math.floor(p.defiled / 360)}-м году`, tl && tl.v === 'oath' ? 'здесь верят, что Прежние нарушили клятву земле и были наказаны' : 'курган свят для их веры']) });
    }
  }
}
function omenView(S) { return (S.omens || []).map(o => ({ k: o.k, word: OMEN_WORD[o.k], year: Math.floor(o.t / 360), ev: o.ev })); }

// ЛМ7: sayings from experience (WORLD_LORE §6). A village coins a saying when its experience teaches it something: the
// hungry winter, the grain a neighbour sent, the boats that did not come back, the battles lost, a deal broken on its
// ground, a neighbouring village gone to ruin, a plague pit. The saying stays with the village and its daughters carry
// it away. Each saying points to the memory or event that taught it. For now sayings are words only: the head of a
// village speaks them when he answers a deal (after the deals task), and nothing in the world yet reads them.
const SAYINGS = {
  granary: { text: 'За проливом обещали много, а зиму держит амбар.', why: 'голодная зима' },
  aid: { text: 'Чужой берег — чужая правда; сначала глянь, чем человек платил в голодный год.', why: 'зерно от соседей в голод' },
  bound: { text: 'Сегодня уступишь межу — завтра уступишь двор.', why: 'проигранные сечи' },
  word: { text: 'Слово старше серебра, да уговор крепче на миру.', why: 'сорванный уговор' },
  stones: { text: 'Прежние тоже думали, что их камни простоят вечно.', why: 'соседняя деревня ушла в запустение' },
  sea: { text: 'Море кормит рыбака, да море его и хоронит.', why: 'лодки, что не вернулись' },
  pit: { text: 'Мор в ворота не стучит.', why: 'моровая яма' }
};
function sayingYear(S) {
  for (const g of S.groups) {
    if (g.dead || !g.home) continue;
    const has = new Set((g.sayings || []).map(x => x.k)), mem = g.mem || [];
    const cand = [];
    const fam = mem.find(m => m.sub === 'famine'); if (fam) cand.push(['granary', fam.ev]);
    const aid = mem.find(m => m.kind === 'good'); if (aid) cand.push(['aid', aid.ev]);
    const lost = mem.filter(m => m.kind === 'blood' && m.tone === 'loss'); if (lost.length >= 2) cand.push(['bound', lost[1].ev]);
    const sea = mem.filter(m => m.sub === 'sea'); if (sea.length >= 2) cand.push(['sea', sea[1].ev]);
    const pit = mem.find(m => m.mon === 'massgrave' && m.kind === 'woe'); if (pit) cand.push(['pit', pit.ev]);
    const br = (S.deals || []).find(d => d.to === g.id && d.state === 'broken' && d.endEv); if (br) cand.push(['word', br.endEv]);
    const ru = (S.ruins || []).find(r => r.t > (g.founded || 0) && Math.hypot(r.x - g.home.x, r.y - g.home.y) < 300); if (ru) cand.push(['stones', null, ru.name]);
    for (const [k, ev, ruin] of cand) {
      if (has.has(k)) continue;
      (g.sayings || (g.sayings = [])).push({ k, t: S.tick, ev: ev || null, g: g.id });
      loreStats(S).sayings = (loreStats(S).sayings || 0) + 1;
      const sev = log(S, 'myth', `В «${g.name}» теперь говорят: «${SAYINGS[k].text}»`, g.home.x, g.home.y, g.hue, { gs: [g.id], causes: ev ? [ev] : undefined, why: sent([ruin ? `деревня «${ruin}» опустела по соседству` : `деревня помнит: ${SAYINGS[k].why}`]) });
      g.sayings[g.sayings.length - 1].sev = cite(S, sev.id); if (ev) cite(S, ev);
      break; // one new saying a year: a village does not grow wise all at once
    }
  }
}
// a daughter village carries its mother's sayings away
function inheritSayings(S, mother, child) {
  if (!mother || !child || !mother.sayings) return;
  const own = new Set((child.sayings || []).map(x => x.k));
  for (const x of mother.sayings) if (!own.has(x.k)) (child.sayings || (child.sayings = [])).push({ k: x.k, t: S.tick, ev: x.ev, g: mother.id, from: mother.name });
}
// the saying a head speaks about a deal: the one that fits the answer, if the village has it
function sayingFor(g, kind) {
  const ks = new Set((g && g.sayings || []).map(x => x.k));
  const order = { refuse: ['word', 'granary', 'bound', 'aid'], accept: ['word', 'aid', 'granary'] }[kind] || [];
  const k = order.find(x => ks.has(x)); return k ? SAYINGS[k].text : null;
}
function sayingsView(S, gid) {
  const g = S._g.get(gid); if (!g) return [];
  return (g.sayings || []).map(x => ({ k: x.k, text: SAYINGS[x.k].text, why: SAYINGS[x.k].why, year: Math.floor(x.t / 360), from: x.from || null, ev: x.ev, sev: x.sev || null }));
}
/* ---------- Б5: places of meeting — the bath, the assembly ground, the fair, the games, the winter evenings ---------- */
// The bathhouse (the Slavic «баня», the Norse sauna) keeps the body clean and was part of rites before a wedding and
// after a birth: fewer fall sick. The assembly ground — a ring of stones, an old oak, a mound — is where the village
// meets as one (the thing, the «вече»); where the assembly rules it holds the village together, under a tyrant it is
// overgrown; once a year a people's villages meet there too and settle their quarrels. The fair is held on neutral
// ground between trading villages after the harvest, under a peace of the fair: goods change hands, news travels and
// matches are made between villages (Hodges 1982 on emporia; seasonal fairs). At the harvest feast the young men
// compete; the winner is the talk of the girls. On winter evenings the young women spin together and talk.
Object.assign(BUILD_KINDS, {
  bath: { fp: [6, 5], wood: 3, stone: 0, need: 25, life: 25, word: 'баня', phases: BUILD_KINDS.house.phases, repair: BUILD_KINDS.house.repair, owners: ['community'], place: ['river', 'edge'] },
  inn: { fp: [14, 9], wood: 6, stone: 0, need: 50, life: 30, word: 'постоялый двор', phases: BUILD_KINDS.house.phases, repair: BUILD_KINDS.house.repair, owners: ['family'], place: ['road', 'shore'] },
  thing: { fp: [14, 14], wood: 0, stone: 0, need: 20, life: 200, word: 'место схода', phases: [['clear', 0.4], ['stones', 1]], owners: ['community'], place: ['edge'] }
});
const MEET_WORKS = new Set(['bath', 'thing', 'inn']);
function meetStats(S) { return S.stats.meet || (S.stats.meet = { baths: 0, things: 0, overgrown: 0, peopleThings: 0, fairs: 0, fairsHeld: 0, fairMarriages: 0, games: 0, championWed: 0, inns: 0, innsReopened: 0, innGuests: 0, innPaid: 0 }); }
const buildOf = (g, kind) => g && (g.builds || []).find(b => b.kind === kind && b.state !== 'ruin');
/* ---------- starting the works (from jobs) ---------- */
function meetSite(S, g) {
  const n = g.members.length; if (!g.home || livingHouses(g).length < (g.wantH || 0)) return null;
  if (!buildOf(g, 'bath') && n >= 10 && g.wood >= BUILD_KINDS.bath.wood + 6) {
    const t = placeBy(S, g, 'tower'), site = placeBy(S, g, 'bath') || (t && { ...t, kind: 'bath', need: BUILD_KINDS.bath.need });
    if (site) return site;
  }
  // the assembly ground: where the village is ruled by its assembly or a council, or has a court of custom
  if (!buildOf(g, 'thing') && n >= 12 && (g.gov === 'assembly' || (g.depth || 1) >= 2 || (g.cases || []).length >= 3)) {
    const t = placeBy(S, g, 'tower'), site = placeBy(S, g, 'thing') || (t && { ...t, kind: 'thing', need: BUILD_KINDS.thing.need });
    if (site) return site;
  }
  // the inn: where merchants come and go — on three trade roads or more, or at a landing with boats and two roads — a
  // family that can afford it opens one, a tavern-keeper first; one inn serves the roads for a day's walk around
  if (!innOf(g) && !buildOf(g, 'inn') && n >= 15 && g.wood >= BUILD_KINDS.inn.wood + 6) {
    const roads = Object.values(S.routes || {}).filter(r => (r.a === g.id || r.b === g.id) && r.n >= 2).length;
    const near = S.groups.some(o => o !== g && o.home && !o.dead && innOf(o) && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 300);
    if (!near && (roads >= 3 || (g.landing && (g.fboats || 0) >= 2 && roads >= 2))) {
      const tv = (g.builds || []).find(b => b.kind === 'tavern' && b.state !== 'ruin'), tk = tv && tv.owner && S._a.get(tv.owner.id);
      const host = tk && tk.group === g.id ? tk : g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 20 && m.id !== g.leader && m.wealth >= 10).sort((a, b) => b.wealth - a.wealth)[0];
      const site = host && (placeBy(S, g, 'inn') || placeBy(S, g, 'tavern'));
      if (site) return { ...site, kind: 'inn', need: BUILD_KINDS.inn.need, owner: { type: 'family', id: host.id } };
    }
  }
  return null;
}
const innOf = g => { const b = buildOf(g, 'inn'); return b && !b.closed ? b : null; };
// a merchant on the road (from caravans): at a village with an inn, once a trip, he stays the night and pays; the keeper
// hears the news from afar and gets to know him
function innStop(S, a, c, A) {
  if (c.inn) return;
  for (const H of S.groups) {
    if (!H.home || H.dead || H === A || (S.hostility[key(H.id, A.id)] || 0) >= 0.6) continue;
    const b = innOf(H); if (!b || !walkedNear(a, H.home, 120)) continue;
    const k = b.owner && S._a.get(b.owner.id); c.inn = H.id;
    const pay = Math.min(0.4, Math.max(0, a.wealth)); a.wealth -= pay; a.energy = Math.min(1, a.energy + 0.1);
    if (k && k.group === H.id) { k.wealth += pay + 0.2; k.status += 0.02; bump(a, k, 0.04); bump(k, a, 0.04); } else H.treasury += pay;
    const M = meetStats(S); M.innGuests++; M.innPaid += pay; return;
  }
}
// merchants prefer to trade where they can stay the night (from tradeMonth)
const innPull = B => innOf(B) ? 0.2 : 0;
function meetFinish(S, g, st) {
  const M = meetStats(S), b = addBuilding(S, g, st);
  if (st.kind === 'bath') { M.baths++; note(S, 'tech', `В «${g.name}» ставят баню`, st.x, st.y, g.hue, { why: sent(['париться — чище и здоровее', 'перед свадьбой невесту ведут в баню, после родов — мать']), gs: [g.id] }); return; }
  if (st.kind === 'inn') {
    M.inns++; if (st.owner) b.owner = st.owner; const k = st.owner && S._a.get(st.owner.id);
    b.ev = note(S, 'market', `${k ? `${k.name} ${fem(k, 'открывает', 'открывает')}` : `В «${g.name}» открывают`} постоялый двор${k ? ` в «${g.name}»` : ''}`, st.x, st.y, g.hue, { why: sent(['через деревню идут купцы и лодки', 'путнику нужен ночлег, стойло и горячая еда', 'хозяин слышит новости со всего острова']), who: k ? [k.id] : [], gs: [g.id] }).id;
    if (k) bio(S, k, 'build', 'Открывает постоялый двор', b.ev);
    return;
  }
  M.things++;
  b.ev = log(S, 'gov', `«${g.name}» ставит камни места схода`, st.x, st.y, g.hue, { why: sent([g.gov === 'assembly' ? 'деревня решает дела сходом' : 'спорные дела теперь судят при всех', 'здесь собираются все взрослые', 'место держит деревню вместе']), gs: [g.id] }).id;
}
/* ---------- the monthly round ---------- */
function meetMonth(S, g) {
  if (!g.home || g.dead) return;
  const M = meetStats(S);
  g.bath = !!buildOf(g, 'bath');
  const inn = innOf(g); if (inn) buildingHeir(S, g, inn); // the inn passes to the keeper's family or shuts
  // a shut inn is taken up by another family that can afford it
  const shut = (g.builds || []).find(b => b.kind === 'inn' && b.state !== 'ruin' && b.closed);
  if (shut && S.tick % 360 < 30) {
    const k = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 20 && m.id !== g.leader && m.wealth >= 10 && !m.captive && !m.thrall).sort((a, b) => b.wealth - a.wealth)[0];
    if (k) { delete shut.closed; shut.owner = { type: 'family', id: k.id }; k.wealth -= 4; M.innsReopened = (M.innsReopened || 0) + 1; bio(S, k, 'build', 'Берёт пустующий постоялый двор'); note(S, 'market', `${k.name} снова открывает постоялый двор в «${g.name}»`, shut.x, shut.y, g.hue, { why: 'двор стоял без хозяина', who: [k.id], gs: [g.id] }); }
  }
  // the assembly ground overgrows under a tyrant and is cleared again when the assembly meets once more
  const th = buildOf(g, 'thing');
  if (th) {
    const tyr = g.tyr && S.tick - g.tyr.t < 360 * 10 && g.gov !== 'assembly';
    if (tyr && !th.overgrown && S.tick - g.tyr.t > 360 * 3) { th.overgrown = S.tick; M.overgrown++; note(S, 'gov', `Место схода «${g.name}» зарастает травой`, th.x, th.y, g.hue, { why: 'при нынешнем вожде сход не собирают', gs: [g.id], causes: g.tyr.ev ? [g.tyr.ev] : undefined }); }
    else if (!tyr && th.overgrown) { th.overgrown = 0; note(S, 'gov', `Место схода «${g.name}» снова расчищают`, th.x, th.y, g.hue, { why: 'деревня снова решает дела вместе', gs: [g.id] }); }
  }
  g.thingAlive = !!(th && !th.overgrown);
}
// once a year after the harvest: the games at the feast, the people's assembly, the fair
function meetYear(S) {
  const M = meetStats(S);
  // the people's assembly: the villages of one people meet at the ground of the biggest of them
  for (const p of S.peoples || []) {
    const vs = p.villages.map(id => S._g.get(id)).filter(g => g && g.home && !g.dead); if (vs.length < 2) continue;
    const host = vs.slice().sort((a, b) => b.members.length - a.members.length)[0], th = buildOf(host, 'thing'); if (!th || th.overgrown) continue;
    M.peopleThings++;
    for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) { const k = key(vs[i].id, vs[j].id); if (S.hostility[k]) S.hostility[k] *= 0.8; const a = S._a.get(vs[i].leader), b = S._a.get(vs[j].leader); if (a && b) { bump(a, b, 0.05); bump(b, a, 0.05); } }
    note(S, 'gov', `Сход народа ${p.self} у камней «${host.name}»: ${vs.length} ${pl(vs.length, 'деревня', 'деревни', 'деревень')}`, th.x, th.y, host.hue, { why: 'раз в год вожди и старейшины своих деревень собираются вместе; старые обиды разбирают при всех', gs: vs.map(g => g.id) });
  }
  // fairs: on neutral ground between two villages that trade a lot; one per pair, held each autumn
  S.fairs ||= [];
  for (const k in S.routes || {}) {
    const r = S.routes[k]; if (r.n < 4) continue;
    const A = S._g.get(r.a), B = S._g.get(r.b); if (!A || !B || A.dead || B.dead || !A.home || !B.home) continue;
    const x = (A.home.x + B.home.x) / 2, y = (A.home.y + B.home.y) / 2, c = cellAt(x, y);
    // one fair serves a whole district: no new one within a day's walk of another
    if (S.fairs.some(f => Math.hypot(f.x - x, f.y - y) < 250)) continue;
    if (!'grfh'.includes(S.ter[c] || '') || (S.own && S.own[c] && S.own[c] !== A.id && S.own[c] !== B.id)) continue;
    S.fairs.push({ id: (S.fairId = (S.fairId || 0) + 1), a: A.id, b: B.id, x, y, born: S.tick, last: 0, name: `Торжище «${A.name}» и «${B.name}»` }); M.fairs++;
  }
  for (const f of S.fairs) {
    const A = S._g.get(f.a), B = S._g.get(f.b); if (!A || !B || A.dead || B.dead) { f.gone = true; continue; }
    // who comes: the two hosts and every village within a walk that trades with either of them
    // each village goes to the nearest fair it can reach
    const nearest = g => S.fairs.filter(o => !o.gone).reduce((b, o) => !b || Math.hypot(o.x - g.home.x, o.y - g.home.y) < Math.hypot(b.x - g.home.x, b.y - g.home.y) ? o : b, null);
    const come = S.groups.filter(g => g.home && !g.dead && nearest(g) === f && (g === A || g === B || ((S.routes[key(g.id, A.id)] || S.routes[key(g.id, B.id)]) && Math.hypot(g.home.x - f.x, g.home.y - f.y) < 350)));
    if (come.length < 2) continue;
    f.last = S.tick; f.came = come.map(g => g.id); M.fairsHeld++;
    for (let i = 0; i < come.length; i++) for (let j = i + 1; j < come.length; j++) { const k = key(come[i].id, come[j].id); S.truce[k] = Math.max(S.truce[k] || 0, S.tick + 60); if (S.routes[k]) S.routes[k].n++; }
    if (f.last && !f.told) { f.told = true; log(S, 'market', `Первое торжище между «${A.name}» и «${B.name}»`, f.x, f.y, A.hue, { why: sent(['деревни часто меняются товаром', 'на ничьей земле, после жатвы', 'на время торга оружие не поднимают']), gs: come.map(g => g.id) }); }
  }
  S.fairs = S.fairs.filter(f => !f.gone);
}
// at the harvest feast (from harvestFeast): the young men compete; the winner is the village's champion for a year
function gamesAt(S, g, mem) {
  if (mem.length < 12) return;
  const young = mem.filter(m => m.sex === 'm' && m.age >= 16 && m.age < 30);
  if (young.length < 3) return;
  const champ = young.slice().sort((a, b) => (b.skill * b.energy + 0.3 * b.ambition) - (a.skill * a.energy + 0.3 * a.ambition))[0];
  champ.status += 1; champ.rep = clamp((champ.rep || 0) + 0.05, -1, 1); g.champion = { id: champ.id, t: S.tick }; meetStats(S).games++;
  bio(S, champ, 'games', 'Побеждает в состязаниях на игрищах праздника урожая');
}
// the match: a girl looks kindly on the champion of the games, and on a lad met at the fair this autumn
function meetPull(S, f, m) {
  let v = 0; const gm = S._g.get(m.group), gf = S._g.get(f.group);
  if (gm && gm.champion && gm.champion.id === m.id && S.tick - gm.champion.t < 360) v += 0.3;
  if (gm && gf && gm !== gf && fairTogether(S, gm, gf)) v += 0.35;
  return v;
}
function fairTogether(S, a, b) { return (S.fairs || []).some(f => f.came && S.tick - f.last < 150 && f.came.includes(a.id) && f.came.includes(b.id)); }
// a wedding (from marry): count the matches made at fairs and the champions married
function meetWedding(S, f, m) {
  const M = meetStats(S), gm = S._g.get(m.group), gf = S._g.get(f.group);
  if (gm && gf && gm !== gf && fairTogether(S, gm, gf)) M.fairMarriages++;
  if (gm && gm.champion && gm.champion.id === m.id && S.tick - gm.champion.t < 360) M.championWed++;
}
// winter evenings: the young women spin together and talk (for the gossip)
function spinningBee(S, g) { if (!g || seasonOf(S.tick, S.climate) !== 0) return false; let n = 0; for (const id of g.members) { const a = S._a.get(id); if (a && a.sex === 'f' && a.age >= 14 && a.age < 30) n++; } return n >= 4; }
// for the observer
function meetView(S, g) {
  if (!g) return null;
  const th = buildOf(g, 'thing'), fairs = (S.fairs || []).filter(f => f.a === g.id || f.b === g.id || (f.came || []).includes(g.id));
  const inn = innOf(g);
  return { inn: inn ? { keeper: ((inn.owner && S._a.get(inn.owner.id)) || {}).name || null } : null, bath: !!buildOf(g, 'bath'), thing: th ? { overgrown: !!th.overgrown } : null, champion: g.champion && S.tick - g.champion.t < 360 ? (S._a.get(g.champion.id) || {}).name || null : null, fairs: fairs.map(f => ({ name: f.name, x: f.x, y: f.y, last: f.last, came: (f.came || []).length })) };
}
/* ---------- memory of communities and places (К1, see docs/CULTURE.md) ---------- */
// A village (and a lineage) remembers what struck it: its founding, blood, disasters, turns of power, help. A memory has a
// weight and witnesses: every adult of the village at the time. While witnesses live it hardly fades (Assmann's living
// memory); after the last of them dies it fades within two or three generations unless something holds it: a named
// place, a monument (a mound, a mass grave, a memorial stone), a memorial day (Whitehouse). The founding fades slowest
// (Vansina's floating gap: origins and recent times are remembered, the middle drops out). Places keep their names after
// the memory is gone (Basso): the name outlives the story — the seed of a myth (К2).
// g.mem: [{ id, ev, kind, tone, w, w0, t, wit: [ids], what, place, mon, other, hero, lin, lastWit }]
// g.memGone: forgotten memories, kept for myths. S.places: [{ id, name, kind, x, y, ev, t, g, mon, forgot }]
const MEM_FORGET = 0.15;
const MEM_RATE = { living: 0.004, heard: 0.012 };
const hash01 = n => (Math.imul((n | 0) ^ 0x9e3779b1, 0x85ebca6b) >>> 0) / 4294967296;
const pickBy = (arr, n) => arr[Math.floor(hash01(n) * arr.length) % arr.length];

// remember an event in village g. o: { ev, kind, tone, w, what, place, mon, other, hero, lin }
function remember(S, g, o) {
  if (!g || g.dead || !o.ev) return null;
  const wit = g.members.filter(id => { const m = S._a.get(id); return m && m.age >= 16; }).slice(0, 60);
  const m = Object.assign({ id: (S.memId = (S.memId || 0) + 1), t: S.tick, w0: o.w, wit, lastWit: null }, o);
  // names are kept with the memory: the people and villages it speaks of may be long gone when it becomes a legend (К2)
  const h = o.hero && personOf(S, o.hero); if (h) { m.heroName = h.name; m.heroSex = h.sex; m.heroLin = h.lin || h.linId || null; }
  const og = o.other && S._g.get(o.other); if (og) m.otherName = og.name;
  const pl0 = o.place && placeById(S, o.place); if (pl0) m.placeName = pl0.name;
  m.gname = g.name; m.faith = g.faith && S.faiths && S.faiths[g.faith] ? S.faiths[g.faith].base : null;
  (g.mem || (g.mem = [])).push(m);
  // a village keeps at most twenty memories: the weakest goes first
  if (g.mem.length > 20) { g.mem.sort((a, b) => b.w - a.w); forget(S, g, g.mem[g.mem.length - 1], true); }
  cite(S, o.ev);
  S.stats.memories = (S.stats.memories || 0) + 1;
  return m;
}
const memOf = (g, id) => g && (g.mem || []).find(m => m.id === id);
// the living witnesses of a memory
const witnesses = (S, m) => m.wit.filter(id => S._a.has(id)).length;

/* ---------- places with names ---------- */
function terrainAt(S, x, y) {
  const c = cellAt(x, y), t = S.ter[c];
  if (riverDist(S, x, y) < 40) return 'ford';
  if (t === 'h') return 'hill';
  if (t === 'f') return 'wood';
  if (t === 'b' || t === 's' || t === 'w') return 'shore';
  return 'field';
}
const PLACE_NAMES = {
  battle: { ford: ['Кровавый брод', 'Брод сечи'], hill: ['Красный холм', 'Холм сечи'], wood: ['Чёрная роща', 'Роща павших'], shore: ['Берег сечи', 'Красный берег'], field: ['Поле сечи', 'Красное поле'] },
  sea: ['Заводь Невернувшихся', 'Вдовий мыс', 'Мыс Невернувшихся'],
  plague: ['Моровая яма', 'Моровой лог'],
  hunger: ['Голодная могила', 'Голодный лог']
};
// a unique name on the island: the second «Кровавый брод» becomes «Новый кровавый брод», the next ones name the village
const NOUN_GENDER = { брод: 'm', холм: 'm', берег: 'm', мыс: 'm', лог: 'm', камень: 'm', курган: 'm', роща: 'f', заводь: 'f', яма: 'f', могила: 'f', поле: 'n' };
function uniqueName(S, name, g) {
  const taken = new Set((S.places || []).map(p => p.name));
  if (!taken.has(name)) return name;
  const noun = name.toLowerCase().split(' ').find(w => NOUN_GENDER[w]), gen = NOUN_GENDER[noun] || 'm';
  const second = `${gen === 'f' ? 'Новая' : gen === 'n' ? 'Новое' : 'Новый'} ${name.charAt(0).toLowerCase() + name.slice(1)}`;
  if (!taken.has(second)) return second;
  return g ? `${name} (${g.name})` : `${name} (${(S.places || []).length})`;
}
function namePlace(S, o) {
  const p = Object.assign({ id: (S.placeId = (S.placeId || 0) + 1), t: S.tick }, o);
  p.name = uniqueName(S, o.name, o.g && S._g.get(o.g));
  (S.places || (S.places = [])).push(p);
  S.stats.places = (S.stats.places || 0) + 1;
  return p;
}
const placeById = (S, id) => id && (S.places || []).find(p => p.id === id);

/* ---------- events that a community remembers ---------- */
// a battle: both sides remember it, the winners as a victory, the losers as a defeat; with three or more dead the fallen
// lie in a mass grave on the field; if the defenders do not bury the attackers they left behind, that is a grudge apart
function memBattle(S, A, B, win, deadA, deadB, ev) {
  const dead = deadA.length + deadB.length;
  if (!dead && !win) return;
  if (dead) { const bp = S.stats.bloodPairs || (S.stats.bloodPairs = []); bp.push([key(A.id, B.id), S.tick]); if (bp.length > 200) bp.shift(); }
  const LA = S._a.get(A.leader), LB = S._a.get(B.leader);
  const x = B.home.x + (A.home.x - B.home.x) * 0.15, y = B.home.y + (A.home.y - B.home.y) * 0.15;
  desecration(S, x, y, A, ev); // В2: a battle at another faith's holy place
  let place = null;
  if (dead >= 2) {
    const kind = terrainAt(S, x, y), base = pickBy(PLACE_NAMES.battle[kind], ev.id);
    place = namePlace(S, { name: base, kind: 'battle', x, y, ev: ev.id, g: B.id, mon: dead >= 3 ? 'massgrave' : null });
    if (place.mon) S.stats.massGraves = (S.stats.massGraves || 0) + 1;
  }
  const what = place ? `битву на месте, что зовут «${place.name}»` : `битву у «${B.name}»`;
  // attackers who lost leave their dead on enemy land; a hard leader does not bury them
  const unburied = !win && deadA.length && LB && LB.coop < 0.4;
  // the fallen of each side are its heroes; the side that lost remembers the battle harder
  const ma = remember(S, A, { ev: ev.id, kind: 'blood', tone: win ? 'win' : 'loss', w: clamp(0.5 + 0.12 * dead + (win ? 0 : 0.2) + (unburied ? 0.3 : 0), 0.4, 2), what, place: place && place.id, mon: place && place.mon, other: B.id, hero: deadA[0] && deadA[0].id, unburied: unburied || undefined, dead: deadA.length, foeDead: deadB.length, att: true });
  const mb = remember(S, B, { ev: ev.id, kind: 'blood', tone: win ? 'loss' : 'win', w: clamp(0.6 + 0.12 * dead + (win ? 0.2 : 0), 0.4, 2), what, place: place && place.id, mon: place && place.mon, other: A.id, hero: deadB[0] && deadB[0].id, dead: deadB.length, foeDead: deadA.length });
  for (const [g, m] of [[A, ma], [B, mb]]) if (m && m.mon && hash01(ev.id + g.id) < (g.cult && g.cult.day === 'fallen' ? 0.7 : 0.4)) memorialFor(S, g, m);
  if (place && place.mon) note(S, 'rite', `${unburied ? `Павших «${A.name}» оставляют без погребения, своих` : 'Павших'} хоронят в братской могиле: ${place.name}`, x, y, B.hue, { rite: 'grave', who: deadA.concat(deadB).slice(0, 6).map(m => m.id), gs: [B.id, A.id], causes: [ev.id] });
  if (unburied) S.stats.unburied = (S.stats.unburied || 0) + 1;
}
// a boat that never came back: a stone at the landing for those the sea did not give back, if the village has stone
function memSea(S, g, m, ev) {
  if (!g || !g.home) return;
  const at = g.landing || g.home, x = at.x, y = at.y;
  const stone = (g.stone || 0) >= 1;
  if (stone) g.stone -= 1;
  const place = namePlace(S, { name: stone ? `Камень ${nameCase(m, 'genitive')}` : pickBy(PLACE_NAMES.sea, ev.id), kind: 'sea', x, y, ev: ev.id, g: g.id, mon: stone ? 'stone' : null });
  if (stone) S.stats.stones = (S.stats.stones || 0) + 1;
  remember(S, g, { ev: ev.id, kind: 'woe', tone: 'grief', w: 0.7, what: `лодку ${nameCase(m, 'genitive')}, что не вернулась с моря`, place: place.id, mon: place.mon, hero: m.id, dead: 1, sub: 'sea' });
}
// a plague that killed many: the dead go into a pit at the edge of the burial ground, a place people fear
function memPlague(S, g, dead, ev) {
  if (!g || !g.home || dead < 4) return;
  const cem = g.cemetery || g.home, x = cem.x + 18, y = cem.y + 12;
  const place = namePlace(S, { name: pickBy(PLACE_NAMES.plague, ev.id), kind: 'plague', x, y, ev: ev.id, g: g.id, mon: 'massgrave', dread: true });
  S.stats.massGraves = (S.stats.massGraves || 0) + 1;
  remember(S, g, { ev: ev.id, kind: 'woe', tone: 'grief', w: clamp(0.6 + dead * 0.05, 0.6, 2), what: `мор, унёсший ${dead} ${pl(dead, 'человека', 'человек', 'человек')}`, place: place.id, mon: 'massgrave', dead, sub: 'plague' });
}
function memFamine(S, g, hungry, n, ev) { remember(S, g, { ev: ev.id, kind: 'woe', tone: 'grief', w: clamp(0.3 + hungry / Math.max(1, n), 0.4, 1.3), what: `голодную зиму г.${Math.floor(S.tick / 360)}`, sub: 'famine' }); }
// the founding of a village: a stone where the first house stood
function memFounding(S, g, L, ev, how) {
  if (!g || !L) return;
  // К2: a daughter village carries its mother's legends
  if (how === 'colony' || how === 'schism') { const mother = ev.gs && S._g.get(ev.gs.find(id => id !== g.id)); inheritMyths(S, mother, g); inheritSayings(S, mother, g); inheritCulture(S, mother, g, how, ev); }
  const at = g.home || { x: g.cx, y: g.cy };
  const place = g.home ? namePlace(S, { name: `Камень ${nameCase(L, 'genitive')}`, kind: 'origin', x: at.x - 14, y: at.y + 10, ev: ev.id, g: g.id, mon: 'stone' }) : null;
  remember(S, g, { ev: ev.id, kind: 'origin', tone: 'pride', w: 1, what: `основание деревни ${L.name}`, place: place && place.id, mon: place && 'stone', hero: L.id, lin: L.lin, how: how || (S.tick < 360 * 8 ? 'landing' : 'found'), from: ev.gs && ev.gs.length > 1 ? (S._g.get(ev.gs.find(id => id !== g.id)) || {}).name : undefined });
}
// a village founded on the march gets its stone when it settles
function originStone(S, g) {
  const m = (g.mem || []).find(x => x.kind === 'origin' && !x.place); if (!m) return;
  const L = personOf(S, m.hero); if (!L) return;
  const p = namePlace(S, { name: `Камень ${nameCase(L, 'genitive')}`, kind: 'origin', x: g.home.x - 14, y: g.home.y + 10, ev: m.ev, g: g.id, mon: 'stone' });
  m.place = p.id; m.mon = 'stone'; m.placeName = p.name;
}
function memAid(S, from, to, ev) { remember(S, to, { ev: ev.id, kind: 'good', tone: 'thanks', w: 0.6, what: `зерно от «${from.name}» в голодную зиму`, other: from.id }); }
function memPower(S, g, o) { remember(S, g, Object.assign({ kind: 'power' }, o)); }

/* ---------- the ruler's mound and the burial plots of the lines ---------- */
// on a burial: the lineage's plot grows; a founder or a long ruler gets a mound if the village can feed the diggers;
// a tyrant does not (Parker Pearson 1999: the dead do not bury themselves — a mound is the living's claim)
// К3: ashes and the sea leave no graves to claim land by
function burialPlot(S, g, a) { const cem = g.cemetery; if (!cem || !a.lin || (g.cult && (g.cult.burial === 'pyre' || g.cult.burial === 'sea'))) return; const P = cem.plots || (cem.plots = {}); P[a.lin] = (P[a.lin] || 0) + 1; }
function rulerMound(S, g, a, fev) {
  if (g.leader !== a.id || !g.cemetery) return;
  const years = Math.round((S.tick - (g.since || g.founded)) / 360), founder = g.gen <= 1, n = g.members.length;
  const moundFolk = g.cult && g.cult.burial === 'mound'; // К3: where the custom is to raise mounds, more rulers get one
  if ((!founder && years < (moundFolk ? 5 : 10)) || n < (moundFolk ? 5 : 8)) return; // a hamlet does not raise a mound
  const tyrant = g.tyr && g.tyr.L === a.id && S.tick - g.tyr.t < 360 * 30;
  if (tyrant) { note(S, 'rite', `${a.name} ${fem(a, 'брал', 'брала')} хлеб у голодных — кургана ${fem(a, 'ему', 'ей')} не насыпают`, g.cemetery.x, g.cemetery.y, g.hue, { rite: 'grave', who: [a.id], gs: [g.id], causes: [g.tyr.ev, fev].filter(Boolean) }); return; }
  if (g.treasury < n * 2 || g.famY === Math.floor(S.tick / 360)) return;
  g.treasury -= n * 0.6;
  for (const id of g.members) { const m = S._a.get(id); if (m && m.age >= 16 && m.age < 55) m.energy = Math.max(0.1, m.energy - 0.05); }
  const cem = g.cemetery, x = cem.x - 20 + hash01(a.id) * 10, y = cem.y - 16;
  const place = namePlace(S, { name: `Курган ${nameCase(a, 'genitive')}`, kind: 'mound', x, y, ev: fev, g: g.id, mon: 'mound', lin: a.lin });
  plantTree(S, 'mound', x, y - 4); // Л4: a tree on the ruler's mound
  S.stats.mounds = (S.stats.mounds || 0) + 1;
  const ev = log(S, 'rite', `«${g.name}» насыпает курган над ${fem(a, 'вождём', 'вождём')} ${nameCase(a, 'instrumental')}`, x, y, g.hue, { rite: 'mound', why: sent([founder ? `${a.name} ${fem(a, 'основал', 'основала')} деревню` : `${a.name} ${fem(a, 'правил', 'правила')} ${yrs(years)}`, 'всё лето мужчины носят землю; деревня кормит работников из общего амбара', 'курган будет виден издалека и напомнит, чей род здесь первый']), who: [a.id], gs: [g.id], causes: [fev].filter(Boolean) });
  place.ev = ev.id;
  remember(S, g, { ev: ev.id, kind: founder ? 'origin' : 'power', tone: 'pride', w: founder ? 1.2 : 0.9, what: `${fem(a, 'вождя', 'вождя')} ${nameCase(a, 'accusative')}, что лежит в кургане`, place: place.id, mon: 'mound', hero: a.id, lin: a.lin, years });
}
// an ancestor's mound that is still remembered: the line of its hero holds the right to rule more firmly
function ancestorMound(S, g, lin) { return (g.mem || []).find(m => m.mon === 'mound' && m.lin === lin && m.w >= 0.4); }
// graves of one's line in the village: leaving them is harder, and the line's word weighs more when fields are divided
const linGraves = (g, lin) => (g && g.cemetery && g.cemetery.plots && lin && g.cemetery.plots[lin]) || 0;

/* ---------- the memorial day ---------- */
// after a heavy loss with a monument, a village may keep a day when everyone goes to the grave or the mound; that day the
// memory is retold and does not fade. Adults walk there in the day plan (a rite), so the observer sees it on the map
function memorialFor(S, g, m) {
  if (g.memDay || !m.mon || m.w0 < 1) return;
  g.memDay = m.id;
  const p = placeById(S, m.place);
  log(S, 'rite', `«${g.name}» будет каждый год поминать ${p ? `тех, кто лежит у места «${p.name}»` : m.what}`, p ? p.x : g.home.x, p ? p.y : g.home.y, g.hue, { rite: 'memorial', why: sent(['боль слишком велика, чтобы её забыть', 'раз в год вся деревня приходит к могиле', 'так помнят и те, кто родится потом']), gs: [g.id], causes: [m.ev] });
}
function memorialDay(S, g) {
  const m = memOf(g, g.memDay); if (!m) { g.memDay = null; return; }
  const p = placeById(S, m.place) || g.cemetery; if (!p) return;
  for (const id of g.members) { const a = S._a.get(id); if (a && a.age >= 12) a.rite = { x: p.x, y: p.y, until: S.tick + 1 }; }
  m.w = Math.min(m.w0, m.w + 0.01); m.kept = S.tick;
  S.stats.memorials = (S.stats.memorials || 0) + 1;
}

/* ---------- a year of memory ---------- */
function memoryYear(S, g) {
  if (!g.mem || !g.mem.length) return;
  for (const m of g.mem.slice()) {
    const live = witnesses(S, m);
    if (!live && m.lastWit === null) {
      m.lastWit = S.tick;
      if (m.w0 >= 1) note(S, 'arc', `В «${g.name}» не осталось никого, кто сам помнил бы ${m.what}`, g.home ? g.home.x : g.cx, g.home ? g.home.y : g.cy, g.hue, { gs: [g.id], causes: [m.ev] });
    }
    let rate = live ? MEM_RATE.living : MEM_RATE.heard;
    if (m.place) rate *= 0.5;
    if (m.mon) rate *= 0.5;
    if (m.kind === 'origin') rate *= g.cult && g.cult.day === 'founding' ? 0 : 0.5; // К3: a village that keeps its founding day does not forget it
    if (g.memDay === m.id) rate = 0;
    m.w -= rate;
    if (m.w < MEM_FORGET) forget(S, g, m);
  }
}
function forget(S, g, m, quiet) {
  g.mem = g.mem.filter(x => x !== m);
  (g.memGone || (g.memGone = [])).push({ ev: m.ev, kind: m.kind, tone: m.tone, what: m.what, t: m.t, gone: S.tick, place: m.place, other: m.other, hero: m.hero, lin: m.lin });
  if (g.memGone.length > 30) g.memGone.shift();
  cite(S, m.ev);
  const p = placeById(S, m.place);
  if (p) p.forgot = p.forgot || S.tick;
  S.stats.forgotten = (S.stats.forgotten || 0) + 1;
  if (!quiet) { const life = S.stats.memLife || (S.stats.memLife = { bare: [0, 0], place: [0, 0], mon: [0, 0] }), k = m.mon ? 'mon' : m.place ? 'place' : 'bare'; life[k][0] += (S.tick - m.t) / 360; life[k][1]++; }
  if (!quiet) note(S, 'arc', `В «${g.name}» больше не помнят ${m.what}${p ? `. Место по-прежнему зовут ${p.name}, но уже не знают почему` : ''}`, g.home ? g.home.x : g.cx, g.home ? g.home.y : g.cy, g.hue, { gs: [g.id], causes: [m.ev] });
}

/* ---------- what memory changes in the world ---------- */
// blood between two villages, still remembered: the enmity does not cool below a floor; help: it cools faster
function memoryTies(S) {
  const grudge = {}, thanks = {};
  for (const g of S.groups) for (const m of g.mem || []) {
    if (!m.other) continue;
    const k = key(g.id, m.other);
    if (m.kind === 'blood') { if (!grudge[k] || grudge[k].w < m.w) grudge[k] = m; }
    else if (m.kind === 'good') thanks[k] = Math.max(thanks[k] || 0, m.w);
  }
  // К2: a legend of defeat or of a Great War keeps the grudge after the last witness is gone
  for (const g of S.groups) for (const y of g.myths || []) {
    if (!y.other || !(y.kind === 'war' || (y.kind === 'blood' && y.tone === 'loss'))) continue;
    const k = key(g.id, y.other); if (!grudge[k] || grudge[k].w < 0.6) grudge[k] = { w: 0.6, ev: y.ev, myth: true };
  }
  return { grudge, thanks };
}
const GRUDGE_FLOOR = 0.35;
// fear of a place: a plague pit or a mass grave, still remembered, keeps settlers and fields away
function dreadAt(S, x, y, r = 70) {
  for (const p of S.places || []) {
    if (!p.cursed && (p.forgot || !(p.dread || p.mon === 'massgrave'))) continue; // К2: a haunted place keeps its fear
    if (Math.hypot(p.x - x, p.y - y) < r) return p;
  }
  return null;
}
// a monument takes ground: no field on a grave or a mound
function onMonument(S, x, y) { for (const p of S.places || []) if (p.mon && Math.hypot(p.x - x, p.y - y) < 22) return true; return false; }
// a child named after someone the village remembers: a fallen hero, a founder in his mound, a grandparent
function memoryName(S, a, g) {
  const cands = [];
  for (const m of (g && g.mem) || []) { if (!m.hero || m.w < 0.5) continue; const h = personOf(S, m.hero); if (h && h.sex === a.sex && h.name !== a.name) cands.push([h, m]); }
  for (const y of (g && g.myths) || []) { if (!y.heroName || y.villain || y.heroSex !== a.sex || y.version === 'old') continue; cands.push([{ name: y.heroName, sex: y.heroSex }, { w: 0.8, ev: y.ev, what: `предание о ${y.heroName}` }]); }
  const gps = [a.mother, a.father].map(id => personOf(S, id)).filter(Boolean).flatMap(p => [p.mother, p.father]).map(id => personOf(S, id)).filter(p => p && p.sex === a.sex && !S._a.has(p.id));
  const u = hash01(a.id * 31 + S.tick);
  const nf = g && g.cult ? (g.cult.names === 'ancestors' ? 2 : 0.3) : 1; // К3: the custom of names
  if (cands.length && u < 0.12 * nf * cands[0][1].w) { const [h, m] = cands[Math.floor(hash01(a.id) * cands.length) % cands.length]; return { name: h.name, why: `в честь ${h.id ? nameCase(h, 'genitive') : h.name}: в «${g.name}» ${m.what.startsWith('предание') ? 'рассказывают ' + m.what : 'помнят ' + m.what}`, ev: m.ev, hero: h.id }; }
  if (gps.length && u > 1 - 0.1 * nf) { const h = gps[0]; return { name: h.name, why: `в честь ${h.sex === 'f' ? 'бабушки' : 'деда'} ${nameCase(h, 'genitive')}`, hero: h.id }; }
  return null;
}
/* ---------- Б3б: the mill, the tavern, bee-trees and hives ---------- */
// The water mill spreads through early medieval Europe (some six thousand in Domesday, 1086). It saves the hours women
// spent at the hand quern, and it is someone's: the lord's, the community's or a rich family's. The miller takes his
// toll (multure, about a sixteenth; more at a lord's mill), and in folklore he is a cheat. A lord may forbid grinding at
// home (suit of mill) and break the querns, as the abbots of St Albans did, and that is long remembered (Holt 1988).
// The alehouse grows out of the brewing yard where roads meet (Bennett 1996): drink is sold, news and secrets travel,
// fights start, young men gather for a raid, a man drinks away his harvest; a strict faith does not suffer it.
// Honey comes from bee-trees in the old forest (Slavic «бортничество») and from log hives by the yard; mead keeps and is
// the drink of a great feast, wax goes to the shrine. When the forest is felled, the bee-trees go with it.
Object.assign(BUILD_KINDS, {
  mill: { fp: [9, 9], wood: 10, stone: 2, need: 60, life: 30, word: 'мельница', phases: BUILD_KINDS.workshop.phases, repair: BUILD_KINDS.workshop.repair, owners: ['chief', 'family', 'community'], place: ['river', 'road'] },
  tavern: { fp: [12, 10], wood: 7, need: 45, life: 30, word: 'корчма', phases: BUILD_KINDS.house.phases, repair: BUILD_KINDS.house.repair, owners: ['family'], place: ['road', 'edge'] },
  hives: { fp: [5, 3], wood: 1, need: 12, life: 15, word: 'пасека', phases: BUILD_WORK.yardOut, owners: ['family'], place: ['yard'] }
});
BUILD_KINDS.mill.stone ??= 2; BUILD_KINDS.tavern.stone ??= 0; BUILD_KINDS.hives.stone ??= 0;
YARD_OUT.hives = { wood: 1, need: 12, word: 'пасека' };
const MILL_TOLL = { community: 1 / 20, family: 1 / 16, chief: 1 / 10 };
const MILL_OWNER = { community: 'общинная', family: 'частная', chief: 'господская' };
const MILL_OWNER_ACC = { community: 'общинную', family: 'частную', chief: 'господскую' };
const MILL_WORKS = new Set(['mill', 'tavern']);
function millStats(S) { return S.stats.mill || (S.stats.mill = { mills: 0, millChief: 0, millFamily: 0, millCommunity: 0, toll: 0, served: 0, querns: 0, suspect: 0, taverns: 0, tavernSales: 0, drunk: 0, sober: 0, tavernBrawls: 0, tavernClosed: 0, honeyTrees: 0, honeyHives: 0, beeEmpty: 0, mead: 0, wax: 0 }); }
const millOf = g => g && (g.builds || []).find(b => b.kind === 'mill' && b.state !== 'ruin');
const tavernOf = g => g && (g.builds || []).find(b => b.kind === 'tavern' && b.state !== 'ruin' && !b.closed);
const ownerOf = (S, b) => b && b.owner && b.owner.type !== 'community' ? S._a.get(b.owner.id) : null;
// the mill a village grinds at: its own, else a friendly neighbour's within a short cart ride
function millFor(S, g) {
  const own = millOf(g); if (own) return [g, own];
  // КМ1.6: a village with a right to grind at a neighbour's mill grinds there, feud or no feud
  if (g.millRight) { const o = S._g.get(g.millRight), m = o && !o.dead && millOf(o); if (m) return [o, m]; }
  let best = null, bd = 220;
  for (const o of S.groups) { if (o === g || o.dead || !o.home) continue; const m = millOf(o); if (!m) continue; const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d < bd && (S.hostility[key(g.id, o.id)] || 0) < 0.3) { bd = d; best = [o, m]; } }
  return best;
}
// a field's grain this month, for the toll (from grainIn)
function grainMonthIn(g, v) { g.grainM = (g.grainM || 0) + v; }
/* ---------- starting the works (from jobs) ---------- */
function millSite(S, g) {
  const n = g.members.length;
  // homes first: no mill while families wait for a roof
  if (millOf(g) || !S.river || g.fields.length < (g.monastery ? 4 : 6) || (g.grain || 0) < n * 2 || livingHouses(g).length < (g.wantH || 0) || millFor(S, g)) return null;
  const L = S._a.get(g.leader);
  // who pays and owns: a greedy, ambitious ruler; else a rich family where land is private; else the community
  const rich = g.members.map(id => S._a.get(id)).filter(m => m && m !== L).sort((a, b) => b.wealth - a.wealth)[0];
  let owner = { type: 'community', id: g.id };
  // Б7: a monastery's mill is the brethren's
  if (g.monastery) {}
  else if (L && L.wealth >= 20 && L.ambition > 0.65 && ((g.take || 0) > 0.22 || (g.dynasty && (g.take || 0) > 0.15))) owner = { type: 'chief', id: L.id };
  else if (g.land === 'private' && rich && rich.wealth >= 18) owner = { type: 'family', id: rich.id };
  const site = placeBy(S, g, 'mill'); if (!site) return null;
  return { ...site, owner };
}
function tavernSite(S, g) {
  const n = g.members.length; if (tavernOf(g) || n < 20 || livingHouses(g).length < (g.wantH || 0)) return null;
  const brewer = brewersOf(S, g).sort((a, b) => b.wealth - a.wealth)[0]; if (!brewer || brewer.wealth < 8) return null;
  const onRoad = Object.values(S.routes || {}).some(r => r.a === g.id || r.b === g.id) || (S.road && S.road[cellAt(g.home.x, g.home.y)] > 0) || (g.landing && (g.fboats || 0) >= 2);
  if (!onRoad) return null;
  const f = S.faiths && g.faith && S.faiths[g.faith]; if (f && f.zeal === 'fanatic') return null;
  const site = placeBy(S, g, 'tavern'); if (!site) return null;
  return { ...site, owner: { type: 'family', id: brewer.id } };
}
/* ---------- a work is done (from finishSite) ---------- */
function millFinish(S, g, st) {
  const M = millStats(S), b = addBuilding(S, g, st, { owner: st.owner });
  const ow = ownerOf(S, b);
  if (st.kind === 'mill') {
    const t = b.owner.type; M.mills++; M['mill' + t[0].toUpperCase() + t.slice(1)]++;
    if (ow) { ow.wealth -= 8; g.treasury += 8; }
    const first = !S.firstMill; S.firstMill = true;
    const ev = log(S, 'tech', `${first ? 'Первая водяная мельница в мире' : 'Водяная мельница'}: «${g.name}» ставит ${MILL_OWNER_ACC[t]} мельницу на реке`, st.x, st.y, g.hue, { first, why: sent([`зерна с ${g.fields.length} полей больше, чем успевают смолоть ручными жерновами`, ow ? `${ow.name} ${fem(ow, 'платит', 'платит')} за жернова и колесо и будет брать долю муки — ${Math.round(MILL_TOLL[t] * 100)} %` : `мельница общая: доля мельника идёт на её починку`, 'женщины больше не мелют дома часами']), who: ow ? [ow.id] : [], gs: [g.id] }).id;
    b.ev = ev;
    if (ow) bio(S, ow, 'build', `Ставит на реке мельницу и становится ${fem(ow, 'мельником', 'мельничихой')}`, ev);
    if (g.millDeal) dealsMillBuilt(S, g, b, ev); // КМ1.1
    // a lord's mill: grinding at home is forbidden
    // (the ruler who ordered it may have died while it was built: then it is no lord's mill any more)
    if (t === 'chief' && !ow) { b.owner = { type: 'community', id: g.id }; }
    else if (t === 'chief') { b.querns = true; note(S, 'law', `${ow.name} запрещает в «${g.name}» молоть дома: всё зерно — на господскую мельницу`, st.x, st.y, g.hue, { why: 'ручные жернова велено сдать', who: [ow.id], gs: [g.id], causes: [ev] }); for (const id of g.members) { const m = S._a.get(id); if (m && m !== ow) m.res = clamp((m.res || 0) + 0.05, 0, 1); } }
  } else {
    M.taverns++;
    const ev = log(S, 'tech', `В «${g.name}» открывается корчма${ow ? ` ${nameCase(ow, 'genitive')}` : ''}`, st.x, st.y, g.hue, { why: sent([ow ? `${ow.name} варит пиво на всю деревню` : '', 'через деревню ходят люди: здесь сходятся дороги', 'здесь пьют, торгуются, узнают новости и ссорятся']), who: ow ? [ow.id] : [], gs: [g.id] }).id;
    b.ev = ev;
    if (ow) bio(S, ow, 'build', `Открывает корчму`, ev);
  }
}
/* ---------- the monthly round ---------- */
// a mill or a tavern whose owner is gone: to the spouse or the eldest child in the village; else a mill goes to the
// community and a tavern shuts
function buildingHeir(S, g, b) {
  if (!b || b.owner.type === 'community') return;
  const ow = S._a.get(b.owner.id); if (ow && ow.group === g.id) return;
  const prev = S.legends && S.legends.find(p => p.id === b.owner.id) || ow;
  const heir = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16 && (m.spouse === b.owner.id || m.father === b.owner.id || m.mother === b.owner.id)).sort((x, y) => (y.spouse === b.owner.id) - (x.spouse === b.owner.id) || y.age - x.age)[0];
  if (heir) { b.owner = { type: b.owner.type === 'chief' && heir.id !== g.leader ? 'family' : b.owner.type, id: heir.id }; bio(S, heir, 'inherit', `Наследует ${BUILD_KINDS[b.kind].word}${prev ? ` от ${nameCase(prev, 'genitive')}` : ''}`); return; }
  if (b.kind === 'mill') { b.owner = { type: 'community', id: g.id }; b.querns = false; }
  else b.closed = S.tick;
}
function millMonth(S, g) {
  if (!g.home || g.dead) return;
  const M = millStats(S), mem = g.members.map(id => S._a.get(id)).filter(Boolean);
  for (const b of g.builds || []) if (MILL_WORKS.has(b.kind) && b.state !== 'ruin' && !b.closed) buildingHeir(S, g, b);
  // the mill: the toll on this month's grain, to the owner or (a community mill) kept for its upkeep
  const use = millFor(S, g); g.milled = !!use;
  if (use && g.grainM) {
    // the toll is taken on what is ground for eating: at most the month's shares of the village
    const [mg, mb] = use, rate = MILL_TOLL[mb.owner.type], toll = Math.min(g.treasury * 0.2, Math.min(g.grainM, mem.length * 1.6) * rate), ow = ownerOf(S, mb);
    if (toll > 0 && mb.owner.type !== 'community') { g.treasury -= toll; if (ow) ow.wealth += toll; M.toll += toll; }
    if (mg !== g) { M.served++; g.millAt = mg.id; }
    // the miller is trusted less; now and then the village says he takes more than his share
    const miller = ow || (mb.miller && S._a.get(mb.miller));
    if (miller && mg === g) for (const m of mem) if (m !== miller && rnd(S) < 0.05) bump(m, miller, -0.02);
    if (miller && rnd(S) < 0.012) {
      const farmer = mem.filter(m => m !== miller && m.age >= 20 && m.job === 'farm').sort((a, b) => b.ambition - a.ambition)[0];
      if (farmer) { M.suspect++; const ev = note(S, 'rumor', `В «${g.name}» говорят, что ${fem(miller, 'мельник', 'мельничиха')} ${miller.name} недосыпает муки`, mb.x, mb.y, g.hue, { why: sent([`так считает ${farmer.name}`, `${fem(miller, 'мельник', 'мельничиха')} берёт ${Math.round(rate * 100)} % зерна`, 'мельнику никогда не верят до конца']), who: [farmer.id, miller.id], gs: [g.id], causes: mb.ev ? [mb.ev] : undefined }).id; bond(S, farmer, miller, 'rival', 'обвешивает на мельнице', 0.35, false, ev); }
    }
    // under a lord's mill some still grind at home, and are caught
    if (mb.querns && mg === g && rnd(S) < 0.03) {
      const p = mem.filter(m => m !== ow && m.wealth < 8 && m.sex === 'f' && m.age >= 18)[0];
      if (p && ow) { M.querns++; const fine = Math.min(2, Math.max(0, p.wealth)); p.wealth -= fine; ow.wealth += fine; const ev = note(S, 'law', `У ${nameCase(p, 'genitive')} в «${g.name}» разбивают ручные жернова`, p.x, p.y, g.hue, { why: sent(['молоть дома запрещено', `${ow.name} велит молоть на своей мельнице и брать долю`]), who: [p.id, ow.id], gs: [g.id], causes: mb.ev ? [mb.ev] : undefined }).id; bio(S, p, 'law', 'Ручные жернова разбиты: молоть дома запрещено', ev); bond(S, p, ow, 'enemy', 'разбил мои жернова', 0.45, false, ev); p.res = clamp((p.res || 0) + 0.1, 0, 1); }
    }
  }
  g.grainM = 0;
  // a community mill needs a miller: the most skilled man not already busy ruling
  const own = millOf(g); if (own && own.owner.type === 'community' && !(own.miller && S._a.get(own.miller) && S._a.get(own.miller).group === g.id)) { const m = mem.filter(x => x.sex === 'm' && x.age >= 20 && x.id !== g.leader).sort((a, b) => b.skill - a.skill)[0]; own.miller = m ? m.id : null; }
  tavernMonth(S, g, mem);
  if (seasonOf(S.tick, S.climate) === 3 && S.tick % 90 < 30) beesYear(S, g, mem);
}
function tavernMonth(S, g, mem) {
  const t = tavernOf(g); if (!t) return;
  const M = millStats(S), keeper = ownerOf(S, t);
  // a faith that will not suffer drink: a fanatic priest who rules shuts the tavern
  const f = S.faiths && g.faith && S.faiths[g.faith];
  if (f && f.zeal === 'fanatic' && g.priestRule) { t.closed = S.tick; M.tavernClosed++; log(S, 'faith', `Жрец закрывает корчму в «${g.name}»`, t.x, t.y, f.hue, { why: sent([`${faithCase(f, 'nom')} не терпит пьянства`, keeper ? `${keeper.name} теряет своё дело` : '']), who: keeper ? [keeper.id] : [], gs: [g.id], causes: t.ev ? [t.ev] : undefined }); if (keeper) keeper.res = clamp((keeper.res || 0) + 0.2, 0, 1); return; }
  if (!keeper || keeper.group !== g.id) return;
  // drink is sold; passing traders spend their coin
  const drinkers = mem.filter(m => m !== keeper && m.age >= 16 && m.sex === 'm' && m.wealth > 4 && rnd(S) < 0.35);
  for (const m of drinkers) { m.wealth -= 0.15; keeper.wealth += 0.08; M.tavernSales++; }
  keeper.wealth += 0.3 * Object.values(S.routes || {}).filter(r => r.a === g.id || r.b === g.id).length;
  // a man with a grievance and no restraint may take to drink; some come back from it
  for (const m of drinkers) if (!m.drunk && (m.res || 0) > 0.5 && (m.coop === undefined || m.coop < 0.4) && rnd(S) < 0.02) { m.drunk = S.tick; M.drunk++; bio(S, m, 'drink', 'Пропадает в корчме и спивается'); const sp = m.spouse && S._a.get(m.spouse); if (sp) bump(sp, m, -0.2); }
  for (const m of mem) if (m.drunk) {
    const pay = Math.min(0.5, Math.max(0, m.wealth)); m.wealth -= pay; keeper.wealth += pay * 0.6; m.energy = Math.max(0.1, m.energy - 0.03); m.status = Math.max(0, m.status - 0.05);
    if (rnd(S) < 0.02 + 0.04 * (m.piety || 0)) { m.drunk = null; M.sober++; bio(S, m, 'drink', 'Бросает пить'); }
  }
  // a fight over the cups
  if (drinkers.length >= 2 && rnd(S) < 0.05) {
    const hot = drinkers.filter(m => m.ambition > 0.55); const a = (hot.length ? hot : drinkers)[Math.floor(rnd(S) * (hot.length || drinkers.length))];
    const b = drinkers.filter(m => m !== a)[Math.floor(rnd(S) * (drinkers.length - 1))];
    if (a && b) { M.tavernBrawls++; const x = a.bonds && a.bonds[b.id] && (a.bonds[b.id][0] === 'rival' || a.bonds[b.id][0] === 'enemy') ? a.bonds[b.id] : null; brawl(S, g, a, b, x, 'tavern', t.ev); }
  }
}
// once a year, after the harvest: honey from bee-trees in the old forest and from the hives in the yards
function beesYear(S, g, mem) {
  const M = millStats(S), trees = Math.min(6, matureNear(S, g, 150)), had = g.honeyTrees || 0;
  g.honeyTrees = trees;
  if (had >= 2 && trees === 0) { M.beeEmpty++; note(S, 'forest', `Борти «${g.name}» опустели: старый лес вокруг сведён`, g.home.x, g.home.y, g.hue, { why: 'пчёлы жили в дуплах старых деревьев; деревьев не стало — не стало и мёда', gs: [g.id], causes: g.forestCut ? [g.forestCut] : undefined }); }
  let honey = 0;
  if (trees) {
    // the bee-tree keepers: the two families with the most hands in the forest
    const keepers = mem.filter(m => m.sex === 'm' && m.age >= 18 && m.age < 60).sort((a, b) => ((b.xp && b.xp.gather) || 0) - ((a.xp && a.xp.gather) || 0)).slice(0, 2);
    for (const k of keepers) { const h = trees * 0.35; k.wealth += h; honey += h; M.honeyTrees += h; }
  }
  for (const h of livingHouses(g)) if (h.out && h.out.hives) { const ow = h.owner && S._a.get(h.owner); if (ow && ow.group === g.id) { ow.wealth += 1.2; honey += 1.2; M.honeyHives += 1.2; } }
  g.honey = Math.min(g.members.length, (g.honey || 0) + honey * 0.5);
  // wax for the shrine: the faithful are the more devout for the candles
  if (g.shrine && g.honey >= 1) { g.honey -= 0.5; M.wax++; for (const m of mem) if (g.faith && m.faith === g.faith) m.piety = Math.min(1, (m.piety || 0.5) + 0.01); }
}
// mead at the harvest feast, where there is honey: the host's renown grows the more
function meadAt(S, g, guests, host) {
  const need = guests.length * 0.05; if ((g.honey || 0) < need || guests.length < 4) return false;
  g.honey -= need; millStats(S).mead++;
  for (let i = 0; i < guests.length; i++) { const a = guests[i], b = guests[(i + 1) % guests.length]; if (a !== b) { bump(a, b, 0.01); bump(b, a, 0.01); } }
  if (host) host.status += 0.5;
  return true;
}
// for the observer
function millView(S, g) {
  if (!g) return null;
  const m = millOf(g), t = tavernOf(g), use = millFor(S, g);
  return {
    mill: m ? { owner: m.owner.type, word: MILL_OWNER[m.owner.type], miller: ((ownerOf(S, m) || (m.miller && S._a.get(m.miller))) || {}).name || null, toll: Math.round(MILL_TOLL[m.owner.type] * 100), querns: !!m.querns } : null,
    grindsAt: use && use[0] !== g ? use[0].name : null,
    tavern: t ? { keeper: (ownerOf(S, t) || {}).name || null, drunk: g.members.filter(id => (S._a.get(id) || {}).drunk).length } : null,
    honey: Math.round((g.honey || 0) * 10) / 10, beeTrees: g.honeyTrees || 0
  };
}
/* ---------- myths: how what happened becomes what is told (К2, see docs/CULTURE.md) ---------- */
// A memory whose last witness has died becomes a legend. Every generation (about 25 years) retells it and the telling
// drifts (Bartlett 1932): numbers grow, the many shrink to one hero, causes turn moral, similar events merge into one
// (Vansina's telescoping), the ruling line claims the hero. A place whose story is forgotten but whose name lives on gets an
// explanation (an etiological myth). Gods, spirits and giants appear in the words only: the world has no magic.
// A new ruler may have a legend retold his way; the old version stays with the deposed line. Every legend keeps a link to
// the true event, and its differences from the truth are listed for the observer.
// g.myths: [{ id, ev, kind, tone, step, t, told, text, diff, hero, heroName, heroSex, heroLin, claimLin, villain, other,
//            otherName, place, placeName, merged, version, lin, src }]
const MYTH_STEP = 360 * 25;
const MYTH_MAX = 12;
const sexW = (sex, m, f) => sex === 'f' ? f : m;
function crowd(n, step) {
  if (step >= 3) return 'сотни';
  if (step === 2) return n > 1 ? 'многие' : 'многие';
  return n <= 1 ? 'один' : n === 2 ? 'двое' : n === 3 ? 'трое' : n === 4 ? 'четверо' : `${n} человек`;
}
const DEITY = { 'культ Реки': 'Река', 'культ Горы': 'Гора', 'культ Леса': 'Лес', 'культ Огня': 'Огонь', 'культ Предков': 'предки' };
const deityOf = src => DEITY[src.faith] || 'предки';
const angry = src => { const d = deityOf(src); return d === 'предки' ? 'гнев предков' : `гнев ${d === 'Река' ? 'Реки' : d === 'Гора' ? 'Горы' : d === 'Лес' ? 'Леса' : 'Огня'}`; };
// the hero as the subject of a sentence: «Исол, праматерь Миэличей,» — with the claimed line set off by commas
const subj = (h, claim, sex) => h ? `${h}${claim ? `, ${sexW(sex, 'предок', 'праматерь')} ${claim},` : ''}` : '';
const at = src => src.placeName ? `у места, что зовут ${src.placeName},` : '';
// how many were killed, in the accusative: «убили троих»
const killed = n => n <= 1 ? 'одного' : n === 2 ? 'двоих' : n === 3 ? 'троих' : n === 4 ? 'четверых' : `${n} человек`;

// the telling at a given step; returns { text, diff } — diff lists how the telling departs from the truth
function tellMyth(S, g, y) {
  const s = y.src, n = y.step, H = y.heroName, hs = y.heroSex, diff = [];
  const claim = y.claimLin && y.claimLin !== y.heroLin ? clanName(S, y.claimLin, true) : null;
  const heroOf = subj(H, claim, hs), heroTail = H ? `${H}${claim ? ` (${sexW(hs, 'предок', 'праматерь')} ${claim})` : ''}` : '';
  if (claim) diff.push(`${H} не был${sexW(hs, '', 'а')} из ${claim}: ${sexW(hs, 'его', 'её')} приписал себе правящий род`);
  let text = '';
  if (y.kind === 'name') {
    const p = s.placeName, k = s.placeKind;
    text = k === 'battle' ? `Говорят, ${p} зовут так потому, что здесь ${n >= 2 ? 'бились великаны и земля до сих пор красная' : 'когда-то пролилась кровь предков'}.`
      : k === 'plague' ? `${p} обходят стороной: говорят, там живёт мор, и кто разроет землю, тот его выпустит.`
      : k === 'sea' ? `Про ${p} рассказывают, что духи утонувших зовут оттуда рыбаков в туманные ночи.`
      : k === 'mound' ? `Говорят, в кургане спит ${n >= 2 ? 'великан' : 'древний царь'}, и пока его не тревожат, деревня стоит.`
      : `Говорят, ${p} поставили ${n >= 2 ? 'сами боги' : 'первые люди'}, но кто они были, никто не знает.`;
    diff.push(`на деле имя дано ${k === 'battle' ? 'по битве' : k === 'plague' ? 'по мору' : k === 'sea' ? 'по тем, кто не вернулся с моря' : k === 'mound' ? `по кургану вождя ${H || ''}` : 'в память об основании'} в г.${Math.floor(s.t / 360)}`);
    return { text, diff };
  }
  if (y.kind === 'war') {
    const years = y.merged.map(e => e[1]);
    text = `Рассказывают о Великой войне с «${s.otherName}»: ${n >= 3 ? 'она шла три поколения, и' : 'долго'} ${n >= 3 ? 'реки текли кровью' : 'обе стороны теряли лучших'}.${H ? ` Громче всех поют о ${H}.` : ''}`;
    diff.push(`на деле это ${years.length} ${pl(years.length, 'битва', 'битвы', 'битв')} в разные годы: г.${years.join(', г.')}`);
    return { text, diff };
  }
  if (y.kind === 'blood') {
    const dead = s.dead || 0, foe = s.foeDead || 0;
    if (s.tone === 'win') {
      text = n >= 3 ? `Говорят, у ${s.placeName || `стен «${s.otherName}»`} ${heroOf || 'наши'} ${H ? sexW(hs, 'стоял', 'стояла') : 'стояли'} против целого войска, и ${deityOf(s)} ${deityOf(s) === 'предки' ? 'встали' : 'встала'} на нашу сторону.`
        : n === 2 ? `Помнят, как ${heroOf || 'наши'} ${H ? sexW(hs, 'один', 'одна') + ' разбил' + sexW(hs, '', 'а') : 'разбили'} войско «${s.otherName}»${s.placeName ? ` у места ${s.placeName}` : ''}.`
        : `Старики рассказывают: ${s.placeName ? `${at(s)} ` : ''}наши ${s.att ? 'разбили' : 'отбили'} «${s.otherName}»${H ? `, а ${H} пал${sexW(hs, '', 'а')} ${sexW(hs, 'первым', 'первой')}` : ''}.`;
      if (n >= 2 && H) diff.push(`${H} не ${sexW(hs, 'побеждал', 'побеждала')} в одиночку: ${sexW(hs, 'он', 'она')} пал${sexW(hs, '', 'а')} в общей битве`);
      if (n === 1) diff.push(dead + foe ? `уже не говорят, что павших было ${dead + foe} с обеих сторон и кто вёл войско` : 'уже не говорят, что дошло лишь до стычки и добычи');
    } else {
      if (n === 1) diff.push(foe ? `уже не говорят, что и «${s.otherName}» потеряли ${foe}` : 'уже не говорят, что войско отбили');
      text = n >= 3 ? `С тех пор ${s.placeName ? `у места ${s.placeName}` : 'там'} по ночам слышны голоса павших: «${s.otherName}» убили сотни наших, потому что нас прогневили ${deityOf(s) === 'предки' ? 'предки' : deityOf(s)}.`
        : n === 2 ? (s.att ? `Помнят, как наши ходили на «${s.otherName}», и там погибли многие.` : `Помнят, как «${s.otherName}» пришли${s.placeName ? ` к месту ${s.placeName}` : ''} и убили многих.`) + ` ${s.unburied ? 'Наших оставили лежать без погребения — этого не прощают.' : `Это был ${angry(s)}.`}`
        : s.att ? `Рассказывают, как наши ходили войной на «${s.otherName}» и вернулись ни с чем${dead ? `, потеряв ${killed(dead)}` : ''}.${s.unburied ? ' Павших оставили там без погребения.' : ''}` : dead ? `Рассказывают, что ${s.placeName ? `${at(s)} ` : ''}«${s.otherName}» убили ${killed(dead)} наших.` : `Рассказывают, как «${s.otherName}» пришли к нам войной и взяли добычу.`;
      if (n >= 2) diff.push(`причина не ${angry(s)}: это был поход «${s.otherName}»`);
    }
    if (n >= 2) diff.push(dead + foe ? `павших было ${dead + foe} с обеих сторон, а в предании — ${crowd(dead + foe, n)}` : `в той битве никто не погиб, а в предании — ${crowd(2, n)}`);
    return { text, diff };
  }
  if (y.kind === 'woe') {
    const sea = s.sub === 'sea', plague = s.sub === 'plague';
    if (sea) {
      text = n >= 3 ? `Говорят, ${H || 'рыбак'} ушёл в море за край света, и с тех пор духи утонувших зовут рыбаков${s.placeName ? ` с места ${s.placeName}` : ''}.`
        : n === 2 ? `Помнят, как море забрало многих, и первым — ${H || 'лучшего рыбака'}.`
        : `Рассказывают, что ${H || 'рыбак'} ${sexW(hs, 'ушёл', 'ушла')} в море и не вернул${sexW(hs, 'ся', 'ась')}.`;
      diff.push(n >= 2 ? 'море забрало одну лодку, а не многих' : 'уже не помнят, в какое время года и зачем лодка вышла в море');
    } else if (plague) {
      const v = (g.myths || []).find(x => x.villain && x !== y);
      text = n >= 3 ? `Говорят, в ${s.placeName || 'яме у кладбища'} до сих пор живёт мор, и туда не ходят.`
        : n === 2 ? `Помнят мор, который унёс многих. Его наслали за ${v ? `жадность ${v.heroName}` : 'то, что забыли предков'}.`
        : `Рассказывают, как мор унёс ${killed(s.dead || 0)}.`;
      if (n === 1) diff.push('уже не помнят, откуда пришёл мор');
      if (n >= 2) diff.push(`умерло ${s.dead || 0}, а мор пришёл от соседей, а не как кара`);
    } else {
      text = n >= 2 ? `Помнят голодную зиму, которую наслал ${angry(s)}.` : `Рассказывают о голодной зиме, когда ели кору.`;
      diff.push(n >= 2 ? 'голод был от неурожая, а не от гнева богов' : 'коры не ели: в ту зиму кормились запасом деревни, его не хватило');
    }
    return { text, diff };
  }
  if (y.kind === 'origin') {
    const how = s.how;
    text = n >= 3 ? `Говорят, ${heroOf} ${sexW(hs, 'был сыном', 'была дочерью')} ${deityOf(s) === 'предки' ? 'первых предков' : deityOf(s) === 'Река' ? 'Реки' : deityOf(s) === 'Гора' ? 'Горы' : deityOf(s) === 'Лес' ? 'Леса' : 'Огня'}, и камень, что ${sexW(hs, 'он', 'она')} поставил${sexW(hs, '', 'а')}, до сих пор тёплый.`
      : n === 2 ? `Помнят, как ${heroOf} получил${sexW(hs, '', 'а')} знак от ${deityOf(s) === 'предки' ? 'предков' : deityOf(s) === 'Река' ? 'Реки' : deityOf(s) === 'Гора' ? 'Горы' : deityOf(s) === 'Лес' ? 'Леса' : 'Огня'} и ${how === 'landing' ? `привёл${sexW(hs, '', 'а')} первых людей из-за моря` : how === 'schism' ? `вывел${sexW(hs, '', 'а')} своих из несправедливой деревни${s.from ? ` «${s.from}»` : ''}` : `выбрал${sexW(hs, '', 'а')} это место`}.`
      : how === 'landing' ? `Рассказывают, что ${heroOf} пришёл${sexW(hs, '', 'а')} из-за моря и поставил${sexW(hs, '', 'а')} здесь первый дом.`
      : how === 'schism' ? `Рассказывают, что ${heroOf} увёл${sexW(hs, '', 'а')} своих от жадного вождя${s.from ? ` «${s.from}»` : ''} и основал${sexW(hs, '', 'а')} деревню.`
      : `Рассказывают, что деревню основал${sexW(hs, '', 'а')} ${heroTail}.`;
    if (n === 1) diff.push(how === 'schism' ? `«${s.from || 'прежняя деревня'}» была жадной только в глазах ушедших: раскол вырос из обид на вождя и борьбы за власть` : how === 'found' ? 'основали деревню двое, второго уже не называют' : how === 'colony' ? 'это была дочерняя деревня: в рассказе уже нет, откуда пришли' : 'в рассказе уже нет спутников основателя');
    if (n >= 2) diff.push(`никакого знака не было: ${how === 'schism' ? 'это был раскол из-за обид на вождя' : how === 'colony' ? 'это была дочерняя деревня, ушедшая на свободную землю' : 'люди искали землю и воду'}`);
    if (n >= 3) diff.push(`${H} — обычный человек, ${sexW(hs, 'сын', 'дочь')} своих родителей`);
    return { text, diff };
  }
  if (y.villain) {
    text = n >= 3 ? `Говорят, ${H} ${sexW(hs, 'был проклят', 'была проклята')} за то, что ел${sexW(hs, '', 'а')}, когда дети умирали, и род ${sexW(hs, 'его', 'её')} с тех пор несчастлив.`
      : n === 2 ? `Помнят, как ${H} ел${sexW(hs, '', 'а')} досыта, когда дети умирали от голода.`
      : `Рассказывают, что в голодную зиму ${H} не отдал${sexW(hs, '', 'а')} своей доли хлеба.`;
    if (n === 1) diff.push('уже не помнят, что в ту зиму голодали не все');
    if (n >= 2) diff.push(`${H} брал${sexW(hs, '', 'а')} обычную долю вождя; детей в ту зиму умерло не больше, чем в другие голодные годы`);
    if (n >= 3) diff.push('проклятия не было: о роде просто помнят дурное');
    return { text, diff };
  }
  if (y.kind === 'power') {
    if (s.mon === 'mound') {
      text = n >= 2 ? `Говорят, ${heroOf} правил${sexW(hs, '', 'а')} так мудро, что при ${sexW(hs, 'нём', 'ней')} не было голода, и потому над ${sexW(hs, 'ним', 'ней')} насыпали курган.`
        : `Рассказывают, что в кургане лежит ${heroTail}, ${sexW(hs, 'правивший', 'правившая')} ${s.years ? yrs(s.years) : 'долго'}.`;
      if (n === 1) diff.push('о том, как правил, уже не рассказывают: остался только курган');
      if (n >= 2) diff.push(`о мудрости ${sexW(hs, 'его', 'её')} правления в летописи ничего нет: её добавил пересказ`);
    } else {
      const ours = y.version !== 'old';
      text = ours ? `Рассказывают, что ${H || 'прежний вождь'} правил${sexW(hs, '', 'а')} жестоко, и деревню освободили.` : `Рассказывают, что ${H || 'законного вождя'} свергли изменой.`;
      diff.push(ours ? 'переворот подняли из-за обид и борьбы родов, жестокостью его объяснили потом' : 'свергнутого вождя поддерживала только часть деревни');
    }
    return { text, diff };
  }
  return { text: `Рассказывают ${s.what}.`, diff };
}

// a legend is born from a memory whose last witness has died
function newMyth(S, g, o) {
  const y = Object.assign({ id: (S.mythId = (S.mythId || 0) + 1), t: S.tick, told: S.tick, step: 1, merged: [] }, o);
  const t = tellMyth(S, g, y); y.text = t.text; y.diff = t.diff;
  (g.myths || (g.myths = [])).push(y);
  if (g.myths.length > MYTH_MAX) g.myths.shift();
  cite(S, y.ev);
  S.stats.myths = (S.stats.myths || 0) + 1;
  const first = !S.firstMyth; S.firstMyth = true;
  const ev = (first || o.kind === 'origin' ? log : note)(S, 'myth', `${first ? 'Первое предание в мире: ' : ''}в «${g.name}» рассказывают: ${y.text.charAt(0).toLowerCase()}${y.text.slice(1)}`, g.home ? g.home.x : g.cx, g.home ? g.home.y : g.cy, g.hue, { first, why: 'Последние, кто видел это сами, умерли; теперь это знают только по рассказам.', gs: [g.id], causes: [y.ev] });
  y.born = ev.id;
  return y;
}
// the next generation retells it; similar blood legends against one village merge into a Great War; the ruling line claims
// the hero of a proud legend
function retell(S, g, y) {
  if (y.step >= 3) return;
  y.step++; y.told = S.tick;
  const L = S._a.get(g.leader);
  if (y.step >= 2 && L && L.lin && y.heroName && (y.tone === 'win' || y.tone === 'pride') && y.heroLin !== L.lin && !y.claimLin) y.claimLin = L.lin;
  if (y.kind === 'blood' && y.step >= 2) {
    const same = g.myths.filter(x => x !== y && x.kind === 'blood' && x.other === y.other && x.version !== 'old');
    if (same.length) {
      y.kind = 'war'; y.merged = [y, ...same].map(x => [x.ev, Math.floor(x.src.t / 360)]).sort((a, b) => a[1] - b[1]);
      g.myths = g.myths.filter(x => !same.includes(x));
      S.stats.mythMerged = (S.stats.mythMerged || 0) + same.length;
    }
  }
  const t = tellMyth(S, g, y); y.text = t.text; y.diff = t.diff;
  // a legend that ends in a haunted place keeps people away even after the truth is gone
  if (y.step >= 3 && (y.tone === 'loss' || y.src.sub === 'sea' || y.src.sub === 'plague')) { const p = placeById(S, y.place); if (p && !p.cursed) { p.cursed = S.tick; S.stats.cursed = (S.stats.cursed || 0) + 1; } }
  S.stats.retold = (S.stats.retold || 0) + 1;
}
// the yearly round: legends are born from memories without witnesses and from forgotten names; old legends are retold
function mythYear(S, g) {
  if (!g.home) return;
  for (const m of g.mem || []) {
    if (m.myth || m.w < 0.3 || m.kind === 'good' || S.tick - m.t < 360 * 25) continue;
    // a memory turns into a legend once a generation has passed and few of those who saw it are left (a quarter, at most two)
    const live = witnesses(S, m); if (m.lastWit === null && live > Math.max(2, m.wit.length * 0.25)) continue;
    m.myth = true;
    newMyth(S, g, { ev: m.ev, kind: m.villain || m.mon === 'mound' ? 'power' : m.kind, tone: m.tone, villain: m.villain, hero: m.hero, heroName: m.heroName, heroSex: m.heroSex, heroLin: m.heroLin, other: m.other, otherName: m.otherName, place: m.place, placeName: m.placeName, lin: m.lin, src: m });
  }
  for (const m of g.memGone || []) {
    if (m.named || !m.place || S.tick - m.gone < 360 * 5) continue;
    const p = placeById(S, m.place); if (!p) continue;
    m.named = true;
    if ((g.myths || []).some(x => x.place === p.id)) continue;
    newMyth(S, g, { ev: m.ev, kind: 'name', tone: 'wonder', place: p.id, placeName: p.name, heroName: m.heroName, src: Object.assign({ placeName: p.name, placeKind: p.kind }, m) });
  }
  for (const y of g.myths || []) if (S.tick - y.told >= MYTH_STEP) retell(S, g, y);
}
// after a coup a new line has the proud legends retold its way; the old telling stays with the deposed line
function mythRewrite(S, g, oldL, newL, coupEv) {
  if (!oldL || !newL || !newL.lin || oldL.lin === newL.lin || !g.myths) return;
  let n = 0;
  for (const y of g.myths.slice()) {
    if (y.version === 'old' || (y.claimLin || y.heroLin) !== oldL.lin || !(y.tone === 'win' || y.tone === 'pride')) continue;
    const old = Object.assign({}, y, { id: (S.mythId = (S.mythId || 0) + 1), version: 'old', lin: oldL.lin });
    g.myths.push(old);
    y.claimLin = newL.lin; const t = tellMyth(S, g, y); y.text = t.text; y.diff = t.diff.concat([`после переворота г.${Math.floor(S.tick / 360)} героя стали считать предком ${clanName(S, newL.lin, true)}; род ${clanName(S, oldL.lin, true)} рассказывает по-старому`]);
    n++;
  }
  if (!n) return;
  while (g.myths.length > MYTH_MAX) g.myths.shift();
  S.stats.mythRewritten = (S.stats.mythRewritten || 0) + n;
  log(S, 'myth', `${newL.name} велит рассказывать по-новому: герои ${pl(n, 'старого предания', 'старых преданий', 'старых преданий')} «${g.name}» теперь предки ${clanName(S, newL.lin, true)}`, g.home ? g.home.x : g.cx, g.home ? g.home.y : g.cy, g.hue, { why: sent([`род ${clanName(S, oldL.lin, true)} рассказывает по-старому`, 'кто правит, тот и решает, чьи предки были героями']), who: [newL.id, oldL.id], gs: [g.id], causes: [coupEv] });
}
// a proud legend whose hero the line claims: the line's right to rule is firmer (like two remembered mounds)
function mythAncestor(S, g, lin) { return lin && (g.myths || []).find(y => y.version !== 'old' && (y.tone === 'win' || y.tone === 'pride') && (y.claimLin || y.heroLin) === lin); }
// a legend about a tyrant: his line loses votes while it is told
function mythVillain(S, g, lin) { return lin && (g.myths || []).find(y => y.villain && y.heroLin === lin); }

// a daughter village carries away its mother's legends; from then on each retells them its own way (its own rulers claim
// the heroes, its own gods punish), so the same event comes to be told differently in the two villages
function inheritMyths(S, mother, child) {
  if (!mother || !child || !mother.myths || !mother.myths.length) return;
  child.myths = child.myths || [];
  for (const y of mother.myths) {
    if (y.version === 'old' || child.myths.length >= MYTH_MAX) continue;
    child.myths.push(Object.assign({}, y, { id: (S.mythId = (S.mythId || 0) + 1), carried: mother.name, told: S.tick, merged: (y.merged || []).slice(), diff: y.diff.slice(), src: Object.assign({}, y.src, { faith: child.faith && S.faiths && S.faiths[child.faith] ? S.faiths[child.faith].base : y.src.faith }) }));
  }
  S.stats.mythCarried = (S.stats.mythCarried || 0) + 1;
}
/* ---------- Л4: plantings — coppice, orchards, hedges and memorial trees ---------- */
// When the old forest is gone (Л1), a careful village does what woodland people did for centuries (Rackham 1976): it
// takes scrub and young wood near home as coppice, fences it from the goats and cuts it in turn; the stools sprout again
// and give firewood and poles for ever, without felling a forest. A wealthy yard in a quiet village plants an orchard that
// bears after some eight years and grows old in fifty; in war the enemy may cut it down, which is not forgotten. Where land
// is private, fields get hedges that shelter the crop and give brushwood. A tree is planted on a ruler's mound, by a
// burial ground, by a shrine. A managed cell is taken by its village (S.occ), so the forest's own growth (Л1) and other
// woodcutters leave it alone.
const COPPICE_GROW = 0.45, COPPICE_CUT = 30, COPPICE_MAX = 40, ORCHARD_BEARS = 8, ORCHARD_LIFE = 50, HEDGE_GROWN = 7;
function plantStats(S) { return S.stats.plant || (S.stats.plant = { coppiceCells: 0, coppiceCuts: 0, coppiceFuel: 0, orchards: 0, orchardHarvest: 0, orchardsCut: 0, orchardsOld: 0, hedges: 0, hedgeFuel: 0, trees: 0 }); }
const plotXY = c => ({ x: (c % N) * CS + 10, y: Math.floor(c / N) * CS + 10 });
function freePlantCell(S, g, c) { return !S.occ[c] && !(S.own && S.own[c] && S.own[c] !== g.id) && !(S.groves && S.groves[c]) && !townKeepsOut(S, cellCenter(c)); } // Ж4
// once a year: what each village plants
function plantingsYear(S, g) {
  if (!g.home || g.dead) return;
  const P = plantStats(S), mem = g.members.map(id => S._a.get(id)).filter(Boolean), n = mem.length;
  // coppice: where mature wood near home has run low; a village with a strong community (assembly, elders, a common
  // ban) starts while some old wood still stands, others only after a hard winter without firewood
  const mature = matureNear(S, g, 170), strong = g.gov === 'assembly' || elders(S, g) > 0.4 || (g.forestBan && g.forestBan.kind === 'common');
  const want = Math.ceil((g.hearths || 0) * 2.5), have = (g.coppice || []).length;
  if (have < want && ((strong && mature <= 12) || (g.coldRun || 0) >= 6)) {
    const cand = [];
    for (let c = 0; c < S.forest.length; c++) {
      const st = S.forest[c]; if (st < FOREST.stumps || st === FOREST.mature || !freePlantCell(S, g, c)) continue;
      const { x, y } = plotXY(c), d = Math.hypot(x - g.home.x, y - g.home.y); if (d < 40 || d > 170 || !reach(S, g.home.x, g.home.y, x, y)) continue;
      cand.push([c, d]);
    }
    cand.sort((a, b) => a[1] - b[1]);
    const take = cand.slice(0, Math.min(want - have, 6));
    if (take.length) {
      g.coppice ||= [];
      for (const [c] of take) { S.occ[c] = g.id; if (S.own) S.own[c] = g.id; g.coppice.push({ c, t: S.tick, cut: S.tick }); if (S.forest[c] < FOREST.scrub) { S.forest[c] = FOREST.scrub; S.wood[c] = Math.max(S.wood[c], 1); } }
      P.coppiceCells += take.length;
      if (!have) note(S, 'forest', `«${g.name}» огораживает порослевую рощу: ${take.length} ${pl(take.length, 'участок', 'участка', 'участков')} у деревни`, g.home.x, g.home.y, g.hue, { why: sent([`старого леса рядом осталось ${mature} ${pl(mature, 'участок', 'участка', 'участков')}`, (g.coldRun || 0) >= 6 ? 'зиму сидели без дров' : 'старики решили беречь то, что растёт', 'пни дают побеги; их будут срезать по очереди, раз в несколько лет']), gs: [g.id], causes: g.forestBan && g.forestBan.ev ? [g.forestBan.ev] : undefined });
    }
  }
  // orchards: a wealthy household of a quiet village with fields plants one near the yard
  if ((g.threat || 0) < 0.3 && g.fields.length >= 3 && n >= 8) {
    const fam = familiesOf(S, g), mid = midWealth(fam), orch = g.orchards || (g.orchards = []);
    for (const [k, ms] of fam) {
      const H = S._a.get(k); if (!H || orch.some(o => o.owner === H.id) || hhWealth(ms) < mid * 1.2 || rnd(S) > 0.15) continue;
      const h = livingHouses(g).find(x => x.owner === H.id); if (!h) continue;
      let best = null, bd = 1e9; const hc = cellAt(h.x, h.y), hi = hc % N, hj = Math.floor(hc / N);
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const i = hi + di, j = hj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; const c = j * N + i; if (!'gr'.includes(S.ter[c]) || !freePlantCell(S, g, c) || S.forest[c] !== FOREST.open) continue; const q = plotXY(c), d = Math.hypot(q.x - h.x, q.y - h.y); if (d < 18 || g.houses.some(o => dist(o, q) < 14)) continue; if (d < bd) { bd = d; best = c; } }
      if (best === null) continue;
      S.occ[best] = g.id; if (S.own) S.own[best] = g.id;
      const q = plotXY(best); orch.push({ c: best, x: q.x, y: q.y, owner: H.id, ownerName: H.name, planted: S.tick }); P.orchards++;
      bio(S, H, 'build', 'Сажает у двора сад: яблони и груши дадут плоды лет через восемь');
    }
    // the harvest, and orchards grown old
    for (let i = orch.length - 1; i >= 0; i--) {
      const o = orch[i], age = (S.tick - o.planted) / 360;
      if (age > ORCHARD_LIFE) { P.orchardsOld++; S.occ[o.c] = 0; orch.splice(i, 1); continue; }
      if (age < ORCHARD_BEARS) continue;
      let ow = S._a.get(o.owner);
      if (!ow || ow.group !== g.id) { const heir = mem.filter(m => m.father === o.owner || m.mother === o.owner || m.spouse === o.owner).sort((a, b) => b.age - a.age)[0]; if (heir) { o.owner = heir.id; o.ownerName = heir.name; ow = heir; } }
      if (ow && ow.group === g.id) ow.wealth += 2.5; g.treasury += 1; P.orchardHarvest++;
    }
  }
}
// once a month: coppice grows; when firewood runs low, a ready coppice is cut; mature hedges give brushwood
function plantingsMonth(S, g) {
  if (!g.coppice) return;
  const P = plantStats(S);
  if (g.dead || !g.home) { for (const k of g.coppice) S.occ[k.c] = 0; g.coppice = null; return; }
  const low = (g.fuel || 0) < (g.hearths || 0) * 20;
  for (const k of g.coppice) {
    const c = k.c; S.wood[c] = Math.min(COPPICE_MAX, (S.wood[c] || 0) + COPPICE_GROW);
    S.forest[c] = S.wood[c] >= 12 ? FOREST.young : FOREST.scrub;
    if (low && S.wood[c] >= COPPICE_CUT) {
      const take = S.wood[c] * 0.9; S.wood[c] -= take; S.forest[c] = FOREST.scrub; k.cut = S.tick;
      g.fuel = (g.fuel || 0) + take * 0.8; g.wood = (g.wood || 0) + take * 0.2;
      P.coppiceCuts++; P.coppiceFuel += take * 0.8;
    }
  }
}
// once a year after the harvest: hedges are planted along private fields and, grown, sheltering and lopped for brushwood
function hedgesYear(S, g) {
  if (!g.home || g.dead) return;
  const P = plantStats(S);
  for (const f of g.fields) {
    if (!f.hedge && f.owner && (g.land === 'private' || f.assart) && rnd(S) < 0.08) { f.hedge = S.tick; P.hedges++; }
    if (f.hedge && S.tick - f.hedge > HEDGE_GROWN * 360) { g.fuel = (g.fuel || 0) + 1.5; P.hedgeFuel += 1.5; }
  }
}
// a hedge grown shelters the crop (from the farm work)
const hedgeShelter = (S, f) => f && f.hedge && S.tick - f.hedge > HEDGE_GROWN * 360 ? 1.05 : 1;
// war: the winners may cut down an orchard of the beaten village (from battle)
function orchardsCut(S, A, B, ev) {
  const orch = B.orchards || []; if (!orch.length || rnd(S) > 0.35) return;
  const o = orch.splice(Math.floor(rnd(S) * orch.length), 1)[0]; S.occ[o.c] = 0; plantStats(S).orchardsCut++;
  const k = key(A.id, B.id); S.hostility[k] = clamp((S.hostility[k] || 0) + 0.2, 0, 1.5);
  const ow = S._a.get(o.owner);
  const cev = note(S, 'battle', `Воины «${A.name}» вырубают сад ${ow ? nameCase(ow, 'genitive') : o.ownerName ? `${o.ownerName}` : ''} в «${B.name}»`, o.x, o.y, A.hue, { why: sent(['сад растили годами', 'такого не прощают']), gs: [A.id, B.id], causes: ev ? [ev] : undefined }).id;
  if (ow) { bio(S, ow, 'battle', `Враги из «${A.name}» вырубают ${fem(ow, 'его', 'её')} сад`, cev); const L = S._a.get(A.leader); if (L) bond(S, ow, L, 'enemy', 'вырубил мой сад', 0.6, false, cev); }
}
// a tree on a ruler's mound, by a burial ground, by a shrine (data for the map)
function plantTree(S, where, x, y) { (S.trees || (S.trees = [])).push({ x, y, t: S.tick, where }); plantStats(S).trees++; if (S.trees.length > 400) S.trees.shift(); }
// for the observer
function plantingsView(S, g) {
  if (!g) return null;
  return { coppice: (g.coppice || []).map(k => ({ ...plotXY(k.c), stock: Math.round(S.wood[k.c] || 0), cut: k.cut, since: k.t })), orchards: (g.orchards || []).map(o => ({ x: o.x, y: o.y, owner: o.ownerName, planted: o.planted, bears: S.tick - o.planted >= ORCHARD_BEARS * 360 })), hedges: g.fields.filter(f => f.hedge).length };
}
/* ---------- rites: a wedding feast, a funeral to the burial ground, the harvest festival ---------- */
// S.rites: gatherings the map shows for a few days [{ kind, x, y, t, until, g }]; g.cemetery = { x, y, graves }
function gathering(S, kind, x, y, days, gid) {
  (S.rites || (S.rites = [])).push({ kind, x, y, t: S.tick, until: S.tick + days, g: gid });
  if (S.rites.length > 40) S.rites.shift();
}
function cemeteryOf(S, g) {
  if (g.cemetery) return g.cemetery;
  const p = placeBy(S, g, 'cemetery'); if (!p) return null;
  g.cemetery = { x: p.x, y: p.y, graves: 0 };
  plantTree(S, 'cemetery', p.x + 6, p.y - 6); // Л4: a tree by the burial ground
  log(S, 'rite', `У «${g.name}» появляется кладбище`, p.x, p.y, g.hue, { rite: 'cemetery', why: 'умерших теперь хоронят в одном месте, на окраине деревни, в стороне от улицы', gs: [g.id] });
  return g.cemetery;
}
// the wedding: kin gather at the groom's house, the families and the village spend on a feast, the two kins draw closer
function weddingFeast(S, f, m, wev) {
  const gm = S._g.get(m.group), gf = S._g.get(f.group), g = gm && gm.home ? gm : gf && gf.home ? gf : null;
  if (!g) return;
  const cost = Math.min(g.treasury * 0.04, 2 + 0.15 * g.members.length); g.treasury -= cost;
  const side = p => S.agents.filter(o => o !== f && o !== m && o.group === g.id && kin(o, p));
  const fk = side(f), mk = side(m);
  for (const a of fk.slice(0, 6)) for (const b of mk.slice(0, 6)) { bump(a, b, 0.04); bump(b, a, 0.04); }
  const h = houseOf(g, m.house) || houseOf(g, f.house) || g.home;
  for (const o of fk.concat(mk).slice(0, 12)) o.rite = { x: h.x, y: h.y, until: S.tick + 2 };
  gathering(S, 'wedding', h.x, h.y, 3, g.id);
  S.stats.weddings = (S.stats.weddings || 0) + 1;
  const L = S._a.get(g.leader), notable = L && (L === m || L === f || kin(L, m) || kin(L, f));
  beerAt(S, g, fk.concat(mk, [m, f]), 'wedding', m.wealth >= f.wealth ? m : f, wev, [m, f]); // Б3а: beer at the wedding feast
  if (notable) log(S, 'rite', `Свадьба ${nameCase(m, 'genitive')} и ${nameCase(f, 'genitive')} в «${g.name}»: пир у дома ${nameCase(m, 'genitive')}`, h.x, h.y, g.hue, { rite: 'wedding', why: sent([L === m || L === f ? 'женится сам вождь' : `${kin(L, m) ? m.name : f.name} — родня вождя ${nameCase(L, 'genitive')}`, `на пир уходит ${qty(cost, 'food')}`, 'роды жениха и невесты теперь ближе друг к другу']), who: [m.id, f.id, L.id], gs: [g.id], causes: wev ? [wev] : undefined });
}
// a funeral: kin walk to the burial ground; the grave stays; the leader's funeral is the whole village's
function funeral(S, a, why) {
  const g = a.group && S._g.get(a.group);
  if (!g || !g.home || why === 'lostAtSea' || why === 'move' || why === 'emigr') return null;
  const cem = cemeteryOf(S, g); if (!cem) return null;
  cem.graves++; burialPlot(S, g, a);
  const mourners = S.agents.filter(o => o !== a && o.group === g.id && (o.id === a.spouse || o.mother === a.id || o.father === a.id || o.id === a.mother || o.id === a.father));
  for (const o of mourners) { o.rite = { x: cem.x, y: cem.y, until: S.tick + 3 }; for (const p of mourners) if (p !== o) bump(o, p, 0.03); }
  gathering(S, 'funeral', cem.x, cem.y, 3, g.id);
  S.stats.funerals = (S.stats.funerals || 0) + 1;
  const isL = g.leader === a.id;
  const ex = { who: [a.id, ...mourners.map(o => o.id)].slice(0, 8), gs: [g.id], rite: 'funeral' };
  // К3: the custom of burial decides where the dead go
  const bur = (g.cult && g.cult.burial) || 'cemetery', how = { pyre: 'к погребальному костру', sea: 'к морю, где умерших отпускают на лодке', threshold: 'к родному дому, где умерших хоронят под порогом' }[bur] || 'на кладбище';
  const text = isL ? `Вся «${g.name}» провожает ${fem(a, 'вождя', 'вождя')} ${nameCase(a, 'accusative')} ${how}` : bur === 'pyre' ? `${a.name} сжигают на погребальном костре в «${g.name}»` : bur === 'sea' ? `${a.name} отпускают в море на лодке` : `Похороны ${nameCase(a, 'genitive')} в «${g.name}»`;
  const ev = isL ? log(S, 'rite', text, cem.x, cem.y, g.hue, Object.assign({ why: sent([`${a.name} ${fem(a, 'правил', 'правила')} «${g.name}» ${yrs(Math.max(1, Math.round((S.tick - (g.since || g.founded)) / 360)))}`, mourners.length ? `за гробом идут ${mourners.map(o => o.name).slice(0, 4).join(', ')}` : '', `на кладбище «${g.name}» уже ${cem.graves} ${pl(cem.graves, 'могила', 'могилы', 'могил')}`]) }, ex)) : note(S, 'rite', text, cem.x, cem.y, g.hue, ex);
  if (isL) rulerMound(S, g, a, ev.id);
  // Б3а: the wake — the heir brews for the mourners; the whole village drinks for its ruler
  if (a.age >= 25) { const heir = mourners.slice().sort((p, q) => q.wealth - p.wealth)[0]; if (isL) beerAt(S, g, g.members.map(id => S._a.get(id)).filter(o => o && o !== a), 'wake', null, ev.id); else if (heir && mourners.length >= 2) beerAt(S, g, mourners.concat(S.agents.filter(o => o.group === g.id && o !== a && !mourners.includes(o) && kin(o, a)).slice(0, 6)), 'wake', heir, ev.id); }
  return ev.id;
}
// the harvest festival at the end of autumn, on the village's own day (monthDays): a village with stores feasts together; a rich leader who hosts gains renown
function harvestFeast(S, g) {
  {
    if (!g.home || g.dead || g.members.length < 5) return;
    const n = g.members.length, L = S._a.get(g.leader); if (!L) return;
    const host = L.wealth > 20 + n * 0.3;
    if (!host && g.treasury < n * 3) return;
    const hallH = host && houseOf(g, L.house), inHall = !!(hallH && hallH.kind === 'hall' && hallH.owner === L.id);
    if (host) { L.wealth -= n * 0.3; L.status += inHall ? 2.25 : 1.5; L.rep = clamp((L.rep || 0) + (inHall ? 0.08 : 0.05), -1, 1); } else g.treasury -= n * 0.4;
    if (inHall) S.stats.hallFeasts = (S.stats.hallFeasts || 0) + 1; // Б1: a feast in the ruler's hall is remembered better
    const mem = g.members.map(id => S._a.get(id)).filter(Boolean);
    for (let i = 0; i < mem.length; i++) { const a = mem[i], b = mem[(i + 1) % mem.length]; bump(a, b, 0.03); bump(b, a, 0.03); if (host && a !== L) bump(a, L, 0.04); }
    gathering(S, 'feast', g.home.x, g.home.y, 3, g.id);
    S.stats.festivals = (S.stats.festivals || 0) + 1;
    offerings(S, g); // В1: the faith takes its share of the feast
    // К1: at the feast the old tell the heaviest memory again
    const told = (g.mem || []).slice().sort((p, q) => q.w - p.w)[0]; if (told) told.w = Math.min(told.w0, told.w + (g.cult && g.cult.day === 'harvest' ? 0.04 : 0.02));
    g.fests = (g.fests || 0) + 1;
    const beer = beerAt(S, g, mem, 'feast', host ? L : null); // Б3а
    const mead = meadAt(S, g, mem, host ? L : null); // Б3б
    gamesAt(S, g, mem); // Б5: the games at the feast
    const text = host ? `Праздник урожая в «${g.name}»: ${L.name} ${fem(L, 'угощает', 'угощает')} всю деревню` : `Праздник урожая в «${g.name}»`;
    const ex = { rite: 'feast', host: host ? L.id : undefined, why: sent([host ? `${L.name} ${fem(L, 'выставляет', 'выставляет')} на пир своё зерно, и слава ${fem(L, 'его', 'её')} растёт` : `запасов хватает до весны, и деревня собирается на пир`, 'соседи сидят за одним столом, и обиды до весны забываются']), who: host ? [L.id] : [], gs: [g.id] };
    if (beer) ex.why = (ex.why ? ex.why.replace(/\.$/, '; ') : '') + (beer === true ? 'пиво сварили из своего зерна' : `пиво варит ${beer.name}`) + '.';
    if (mead) ex.why = (ex.why ? ex.why.replace(/\.$/, '; ') : '') + 'пьют медовуху из своего мёда.';
    // the first festival of a village and a leader's feast go to the chronicle; ordinary years leave a quiet record
    if (g.fests === 1 || (host && S.tick - (g.feastLog || -1e9) > 360 * 5)) { log(S, 'rite', text, g.home.x, g.home.y, g.hue, ex); if (host) g.feastLog = S.tick; } else note(S, 'rite', text, g.home.x, g.home.y, g.hue, ex);
  }
}
/* ---------- Л6: the meaning of roads — whose way it is, what it is called, what happens on it ---------- */
// Codex's trails (Л5) are worn lines; a road is a way people take for a reason. A way between two villages that trade
// often is a trade road; the walk of pilgrims to a holy place is a pilgrim path; the way tribute goes to an overlord is a
// tribute road, and a lord with vassals has it mended by their labour (the corvée of road-work, a common burden of the
// early medieval peasantry). Roads are named after what they pass: a battlefield, a mound, a plague pit, a holy grove —
// the island's memory (К1) on the land. Outlaws — those driven out and living alone — rob travellers on lonely stretches;
// a road gets a bad name, traders shun it, and the villages hunt the robbers down.
const WAY_KIND = { trade: 'торговая дорога', pilgrim: 'паломничья тропа', tribute: 'даннический путь' };
function wayStats(S) { return S.stats.ways || (S.stats.ways = { trade: 0, pilgrim: 0, tribute: 0, named: 0, robbed: 0, robbers: 0, caught: 0, shunned: 0, corvee: 0, paved: 0 }); }
const wayPts = w => w.cells.map(c => ({ x: (c % N) * CS + 10, y: Math.floor(c / N) * CS + 10 }));
function wayNear(w, x, y, r) { for (const c of w.cells) { const cx = (c % N) * CS + 10, cy = Math.floor(c / N) * CS + 10; if (Math.hypot(cx - x, cy - y) < r) return true; } return false; }
// a place name after «через»: feminine names change («Моровая яма» → «Моровую яму»), others stay
function placeAcc(name) {
  const w = name.split(' ');
  if (/(ая|яя)$/.test(w[0])) { w[0] = w[0].replace(/ая$/, 'ую').replace(/яя$/, 'юю'); if (w[1]) w[1] = w[1].replace(/а$/, 'у').replace(/я$/, 'ю'); }
  else if (w.length === 1 && /[ая]$/.test(w[0])) w[0] = w[0].replace(/а$/, 'у').replace(/я$/, 'ю');
  return w.join(' ');
}
function wayName(S, w) {
  const A = S._g.get(w.a), B = w.kind === 'pilgrim' ? null : S._g.get(w.b), P = w.kind === 'pilgrim' ? (S.places || []).find(p => p.id === w.b) : null;
  const ends = w.kind === 'pilgrim' ? `из «${w.aName}» к ${P ? `месту «${P.name}»` : 'святому месту'}` : `«${w.aName}» — «${w.bName}»`;
  if (w.robbers >= 3) return `Разбойничья тропа (${ends})`;
  if (w.paved) return `Господская дорога ${ends}`;
  if (w.ware) return `${w.ware === 'salt' ? 'Соляной' : 'Железный'} путь ${ends}`; // Б4б
  if (w.place) return `${w.kind === 'pilgrim' ? 'Тропа' : 'Дорога'} через ${placeAcc(w.place)}`;
  return `${WAY_KIND[w.kind][0].toUpperCase()}${WAY_KIND[w.kind].slice(1)} ${ends}`;
}
function ensureWay(S, kind, A, b, bName, x1, y1, x2, y2) {
  const id = `${kind}:${A.id}:${b}`; S.ways ||= [];
  let w = S.ways.find(v => v.id === id);
  if (w) { w.last = S.tick; return w; }
  const path = getPath(S, cellAt(x1, y1), cellAt(x2, y2)); if (!path || path.length < 3) return null;
  w = { id, kind, a: A.id, aName: A.name, b, bName, born: S.tick, last: S.tick, cells: path, uses: 0, robbers: 0, paved: false, place: null, trails: [] };
  w.name = wayName(S, w); S.ways.push(w); wayStats(S)[kind]++;
  return w;
}
// once a year: the ways that are walked, their names and the trail segments that make them up
function waysYear(S) {
  S.ways ||= [];
  // trade roads: villages that have traded at least three times
  for (const k in S.routes || {}) {
    const r = S.routes[k]; if (r.n < 3) continue;
    const A = S._g.get(r.a), B = S._g.get(r.b); if (!A || !B || A.dead || B.dead || !A.home || !B.home) continue;
    const w = ensureWay(S, 'trade', A, B.id, B.name, A.home.x, A.home.y, B.home.x, B.home.y); if (w) { w.uses = r.n; ironWay(S, w, r); } // Б4б: salt and iron roads
  }
  // pilgrim paths: a village that has sent pilgrims to a holy place at least twice
  for (const k in S.pilgrimFlow || {}) {
    const [gid, pid] = k.split(':').map(Number), n = S.pilgrimFlow[k]; if (n < 2) continue;
    const A = S._g.get(gid), P = (S.places || []).find(p => p.id === pid); if (!A || A.dead || !A.home || !P || !P.sacred) continue;
    const w = ensureWay(S, 'pilgrim', A, P.id, P.name, A.home.x, A.home.y, P.x, P.y); if (w) w.uses = n;
  }
  // tribute roads: a vassal to its overlord
  for (const g of S.groups) {
    if (!g.home || g.dead || !g.lord) continue; const L = S._g.get(g.lord); if (!L || !L.home || L.dead) continue;
    ensureWay(S, 'tribute', g, L.id, L.name, g.home.x, g.home.y, L.home.x, L.home.y);
  }
  const W = wayStats(S);
  for (const w of S.ways) {
    // a way not walked for ten years, or whose village is gone, is forgotten
    const A = S._g.get(w.a); if (!A || A.dead || S.tick - w.last > 360 * 10) { w.gone = true; continue; }
    // named after a place of memory it passes
    // named after a place of memory on the way itself — not by either end — and one place names one road
    if (!w.place) {
      const pts = wayPts(w), a = pts[0], b = pts[pts.length - 1], taken = new Set(S.ways.filter(v => v.place).map(v => v.place));
      const p = (S.places || []).find(p => p.kind !== 'origin' && !p.forgot && !taken.has(p.name) && Math.hypot(p.x - a.x, p.y - a.y) > 60 && Math.hypot(p.x - b.x, p.y - b.y) > 60 && wayNear(w, p.x, p.y, 35));
      if (p) { w.place = p.name; w.placeEv = p.ev; W.named++; }
    }
    // the trail segments along it, for the map to label
    const near = new Set(); for (const c of w.cells) { const x = c % N, y = Math.floor(c / N); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near.add((y + dy) * N + x + dx); }
    w.trails = (S.trails || []).filter(t => t.pts && t.pts.length && t.pts.filter(p => near.has(cellAt(p.x, p.y))).length * 2 >= t.pts.length).map(t => t.id);
    w.name = wayName(S, w);
  }
  S.ways = S.ways.filter(w => !w.gone);
  // the lord's road: a lord with two vassals or more has the tribute roads mended by their labour
  const lords = new Map(); for (const g of S.groups) if (g.home && !g.dead && g.lord) lords.set(g.lord, (lords.get(g.lord) || 0) + 1);
  for (const [lid, k] of lords) {
    if (k < 2) continue; const L = S._g.get(lid); if (!L || L.dead) continue;
    for (const w of S.ways.filter(w => w.kind === 'tribute' && w.b === lid)) {
      const V = S._g.get(w.a); if (!V) continue;
      W.corvee++;
      for (const id of V.members) { const m = S._a.get(id); if (m && m.age >= 16 && m.age < 55) { m.energy = Math.max(0.1, m.energy - 0.04); m.res = clamp((m.res || 0) + 0.03, 0, 1); } }
      if (!w.paved && rnd(S) < 0.3) { w.paved = true; W.paved++; w.name = wayName(S, w); log(S, 'tax', `Данники «${V.name}» мостят дорогу господина в «${L.name}»: ${w.name}`, V.home.x, V.home.y, L.hue, { why: sent([`у «${L.name}» ${k} ${pl(k, 'данник', 'данника', 'данников')}`, 'каждый год взрослые идут на дорожную повинность', 'гать, мостки и канавы — их руками']), gs: [V.id, L.id] }); }
    }
  }
}
// every month: outlaws on lonely stretches rob those who walk the trade and pilgrim ways
function waysMonth(S) {
  if (!S.ways || !S.ways.length) return;
  const W = wayStats(S);
  const outlaws = S.agents.filter(a => !a.group && a.age >= 18 && a.age < 55 && a.sex === 'm' && (a.exiledFrom || (a.exiled && Object.keys(a.exiled).length)) && (a.coop === undefined || a.coop < 0.45));
  if (!outlaws.length) return;
  for (const w of S.ways) {
    // a chapel by the way (Б7): robbers keep off it
    if (w.kind === 'tribute' || rnd(S) > (w.chapel ? 0.04 : 0.08)) continue;
    const r = outlaws.find(a => wayNear(w, a.x, a.y, 120)); if (!r) continue;
    const A = S._g.get(w.a); if (!A || !A.home) continue;
    const v = A.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16 && m.wealth > 3).sort((p, q) => q.wealth - p.wealth)[0]; if (!v) continue;
    const take = Math.min(v.wealth * 0.3, 4); v.wealth -= take; r.wealth = (r.wealth || 0) + take; w.robbers++; W.robbed++;
    if (!r.robber) { r.robber = S.tick; W.robbers++; }
    const pts = wayPts(w), at = pts[Math.floor(pts.length / 2)];
    const ev = note(S, 'theft', `На дороге «${w.name}» ${r.name} грабит ${nameCase(v, 'accusative')} из «${A.name}»`, at.x, at.y, A.hue, { why: sent([w.kind === 'pilgrim' ? 'паломники шли без охраны' : 'торговый путь идёт через безлюдные места', `${r.name} живёт один, ${fem(r, 'изгнан', 'изгнана')} из своей деревни`, `отнято ${qty(take, 'food')}`]), who: [r.id, v.id], gs: [A.id] }).id;
    bio(S, v, 'theft', `На дороге «${w.name}» ${fem(v, 'его', 'её')} грабит ${r.name}`, ev); bio(S, r, 'theft', `Грабит на дороге ${nameCase(v, 'accusative')}`, ev);
    bond(S, v, r, 'enemy', 'ограбил на дороге', 0.6, false, ev);
    // a road with a bad name: traders shun it, and the trade between the two villages wanes
    if (w.robbers === 3) { W.shunned++; w.name = wayName(S, w); const k = w.kind === 'trade' ? key(w.a, w.b) : null; if (k && S.routes[k]) S.routes[k].n = Math.max(0, S.routes[k].n - 2); log(S, 'theft', `Дорогу между «${w.aName}» и «${w.bName}» прозвали разбойничьей`, at.x, at.y, A.hue, { why: 'на ней уже трижды грабили; торговцы ищут другой путь', gs: [w.a].concat(w.kind === 'trade' ? [w.b] : []), causes: [ev] }); }
    // the village sends men after the robber
    if (rnd(S) < 0.25 + 0.1 * w.robbers) {
      W.caught++; const L = S._a.get(A.leader);
      const kev = log(S, 'law', `Люди «${A.name}» ловят разбойника ${nameCase(r, 'accusative')} на дороге «${w.name}»`, at.x, at.y, A.hue, { why: sent([`${r.name} ${fem(r, 'грабил', 'грабила')} путников`, L ? `${L.name} ${fem(L, 'велел', 'велела')} ловить` : '']), who: [r.id].concat(L ? [L.id] : []), gs: [A.id], causes: [ev] }).id;
      bio(S, r, 'law', 'Пойман за разбой на дороге и казнён', kev); w.robbers = 0; w.name = wayName(S, w);
      removeAgent(S, r, 'killed');
      outlaws.splice(outlaws.indexOf(r), 1); if (!outlaws.length) return;
    }
  }
}
// for the observer and the map
function wayView(S) {
  return (S.ways || []).map(w => ({ id: w.id, kind: w.kind, word: WAY_KIND[w.kind], name: w.name, a: w.a, b: w.b, born: w.born, uses: w.uses, place: w.place, ware: w.ware || null, paved: w.paved, robbers: w.robbers, trails: w.trails, pts: wayPts(w) }));
}
/* ---------- Л2–Л3: clearing the forest for fields, and who may cut where ---------- */
// Л2. When no open land is left for a field, a family clears the forest (Rackham 1986; Slavic «подсека» and «росчисть»).
// Slash-and-burn is quick: the ash feeds the crop for two or three years, then the soil is spent; the fire may get away
// into the forest and onto the houses. Grubbing out the stumps is slow, and the stumps hinder the plough for years. In
// medieval Europe a field cleared from the waste (an assart) belonged to the one who cleared it even where the rest of
// the land was held in common.
// Л3. The forest is the village's. A community that sees its wood running out may close the young forest until it grows
// (a common ban, as in medieval by-laws, Ostrom 1990); a ruler may make the forest his own (a lord's forest, as in
// Norman forest law), and the poor cut there by night. A grove of a faith is not cut by its believers; another faith may
// fell it, and that is a desecration. A village with no wood left cuts across the border, and its neighbours take it
// badly; families with no wood to burn go where there is forest.
const CLEAR_WORD = { burn: 'подсекой: лес валят и жгут, сеют в золу', grub: 'росчистью: валят лес и корчуют пни' };
function woodStats(S) { return S.stats.wood || (S.stats.wood = { clear: 0, burn: 0, grub: 0, assart: 0, fires: 0, fireCells: 0, fireHouses: 0, groves: 0, groveCut: 0, banCommon: 0, banLord: 0, banLifted: 0, poach: 0, caught: 0, trespass: 0, trespassSeen: 0, leftForWood: 0, rights: 0, rightsPaid: 0, rightsLord: 0 }); }
const cellXY = c => ({ x: (c % N) * CS + 10, y: Math.floor(c / N) * CS + 10 });
/* ---------- Л3: who may cut a cell ---------- */
// closed for this village: its own ban, or a grove its faith (or any faith not hostile to the grove's) respects
function forestClosed(S, c, g) {
  if (!g) return false;
  if (g.forestBan && g.forestBan.cells.includes(c)) return true;
  const gr = S.groves && S.groves[c]; if (!gr) return false;
  const f = gr.faith && S.faiths && S.faiths[gr.faith];
  return !(g.faith && g.faith !== gr.faith && f && (S.faiths[g.faith] || {}).stance === 'hostile');
}
// a grove felled by another faith: a desecration, remembered as such (from cutWood)
function groveCut(S, g, c, ev) {
  const gr = S.groves && S.groves[c]; if (!gr) return;
  delete S.groves[c]; const W = woodStats(S); W.groveCut++;
  const owner = S._g.get(gr.g), f = S.faiths && S.faiths[gr.faith], p = (S.places || []).find(x => x.id === gr.place);
  if (p) { p.sacred = null; p.cursed = true; }
  const { x, y } = cellXY(c);
  const dev = log(S, 'faith', `«${g.name}» вырубает священную рощу${p ? ` ${p.name}` : ''}${f ? `: роща была святыней ${faithCase(f, 'gen')}` : ''}`, x, y, (f && f.hue) || g.hue, {
    why: sent([g.faith && f ? `в «${g.name}» другая вера, ${faithCase(S.faiths[g.faith], 'nom')} не чтит чужих рощ` : 'рубили, не зная святыни', owner ? `«${owner.name}» видит в этом осквернение` : '']), gs: [g.id].concat(owner ? [owner.id] : []), causes: ev ? [ev] : undefined });
  if (owner && owner !== g) { const k = key(g.id, owner.id); S.hostility[k] = clamp((S.hostility[k] || 0) + 0.3, 0, 1); }
  S.stats.desecrations = (S.stats.desecrations || 0) + 1;
  return dev;
}
// a faith with a shrine takes the nearest mature wood as its grove: the forest cult always, others when the grove is
// close and the faith keeps rites
function grovesYear(S, g) {
  if (!g.home || !g.shrine || !g.faith || g.grove) return;
  const f = S.faiths && S.faiths[g.faith]; if (!f) return;
  const forestFaith = /Леса/.test(f.base || f.name || '');
  if (!forestFaith && hash01(g.id * 13 + 5) > (f.mode === 'rites' ? 0.6 : 0.3)) return;
  let best = null, bd = forestFaith ? 160 : 90;
  for (let c = 0; c < S.forest.length; c++) {
    if (S.forest[c] !== FOREST.mature || (S.groves && S.groves[c]) || !usable(S, c, g)) continue;
    const { x, y } = cellXY(c), d = Math.hypot(x - g.shrine.x, y - g.shrine.y); if (d < bd) { bd = d; best = c; }
  }
  if (best === null) return;
  const { x, y } = cellXY(best), W = woodStats(S); W.groves++;
  const place = namePlace(S, { kind: 'grove', name: forestFaith ? 'Священная роща' : 'Заповедная роща', x, y, g: g.id, sacred: g.faith, hero: 'духов леса' });
  (S.groves || (S.groves = {}))[best] = { faith: g.faith, g: g.id, t: S.tick, place: place.id };
  g.grove = best;
  note(S, 'faith', `У «${g.name}» роща у святилища становится священной: ${place.name}`, x, y, f.hue, { why: sent([forestFaith ? `${faithCase(f, 'nom')} чтит лес` : 'у святилища справляют обряды', 'рубить её нельзя никому, кто чтит эту веру']), gs: [g.id] });
}
// mature wood within reach of the village's home
function matureNear(S, g, r) { let n = 0; for (let c = 0; c < S.forest.length; c++) { if (S.forest[c] !== FOREST.mature) continue; const { x, y } = cellXY(c); if (Math.hypot(x - g.home.x, y - g.home.y) < r && usable(S, c, g)) n++; } return n; }
function cellsNear(S, g, r, test) { const out = []; for (let c = 0; c < S.forest.length; c++) { if (!test(S.forest[c])) continue; const { x, y } = cellXY(c); if (Math.hypot(x - g.home.x, y - g.home.y) < r && usable(S, c, g) && !(S.groves && S.groves[c])) out.push(c); } return out; }
// the bans: a community closes its young forest when the mature wood is nearly gone; a ruler takes the forest for himself
function bansYear(S, g) {
  if (!g.home || g.members.length < 6) return;
  const W = woodStats(S), L = S._a.get(g.leader), mature = matureNear(S, g, 170);
  const ban = g.forestBan;
  if (ban) {
    // the forest has grown back, or the ruler who closed it is gone: it is open again
    const over = ban.kind === 'common' ? mature >= 14 : !L || L.id !== ban.by;
    if (over) {
      g.forestBan = null; W.banLifted++;
      note(S, 'forest', `В «${g.name}» снова можно рубить ${ban.kind === 'common' ? 'лес, который берегли' : 'господский лес'}`, g.home.x, g.home.y, g.hue, { why: ban.kind === 'common' ? `лес вырос: зрелых участков рядом ${mature}` : 'тот, кто закрыл лес, больше не правит', gs: [g.id] });
    } else if (ban.kind === 'common') ban.cells = cellsNear(S, g, 170, s => s >= FOREST.young);
    return;
  }
  if (mature > 8 || !L) return;
  // the last mature trees are the seed of the forest to come; the common ban keeps them with the young wood
  const young = cellsNear(S, g, 170, s => s >= FOREST.young);
  const greedy = (g.take || 0) > 0.2 || g.dynasty;
  const strong = g.gov === 'assembly' || (L.norm || 0.5) > 0.5 || elders(S, g) > 0.4;
  // a strong community decides first; where it is weak, a greedy ruler takes the forest
  if (young.length >= 2 && strong && !(greedy && L.ambition > 0.7)) {
    // the common ban: the young forest is closed until it grows; firewood is taken from the scrub
    g.forestBan = { kind: 'common', by: L.id, t: S.tick, cells: young };
    W.banCommon++;
    g.forestBan.ev = log(S, 'forest', `«${g.name}» запрещает рубить последний лес, пока он не вырастет`, g.home.x, g.home.y, g.hue, { why: sent([`зрелого леса рядом осталось ${mature} ${pl(mature, 'участок', 'участка', 'участков')}`, `под запрет идут ${young.length} ${pl(young.length, 'участок', 'участка', 'участков')} зрелого и молодого леса`, g.gov === 'assembly' ? 'так решил сход' : 'так решили старейшины', 'дрова пока берут с кустарника, а строят из того, что есть']), gs: [g.id] }).id;
  } else if (greedy && L.ambition > 0.55) {
    // the ruler's forest: all that grows near the village is his; he alone sells timber and firewood
    const cells = cellsNear(S, g, 170, s => s >= FOREST.young);
    if (cells.length < 2) return;
    g.forestBan = { kind: 'lord', by: L.id, t: S.tick, cells };
    W.banLord++;
    g.forestBan.ev = log(S, 'forest', `${L.name} объявляет лес у «${g.name}» своим: рубить там можно только с ${fem(L, 'его', 'её')} позволения`, g.home.x, g.home.y, g.hue, { why: sent([`зрелого леса рядом осталось ${mature} ${pl(mature, 'участок', 'участка', 'участков')}`, `${L.name} берёт с деревни ${Math.round((g.take || 0) * 100)} % урожая`, 'дерево теперь продаёт вождь']), who: [L.id], gs: [g.id] }).id;
    for (const id of g.members) { const m = S._a.get(id); if (m && m !== L) m.res = clamp((m.res || 0) + 0.06, 0, 1); }
  }

}
/* ---------- the monthly round: poaching, cutting across the border, leaving for the forest ---------- */
function woodlandMonth(S, g) {
  if (!g.home || g.dead) return;
  const W = woodStats(S), winter = seasonOf(S.tick, S.climate) === 0, mem = g.members.map(id => S._a.get(id)).filter(Boolean), n = mem.length;
  if (S.tick % 360 < 30) { grovesYear(S, g); bansYear(S, g); }
  const cold = (g.coldRun || 0) >= 1, short = cold || (winter && (g.wood || 0) < n * 0.3);
  // poaching in a closed forest: a poor family that has nothing to burn
  if (g.forestBan && short && rnd(S) < 0.3) {
    const p = mem.filter(m => m.age >= 16 && m.wealth < 5 && m.id !== g.forestBan.by).sort((a, b) => a.wealth - b.wealth)[0];
    const c = p && g.forestBan.cells.find(x => forestAvailable(S, x, true) > 1);
    if (p && c !== undefined) {
      W.poach++; const take = cutWood(S, g, c, 1.5, true); g.fuel = (g.fuel || 0) + take;
      if (rnd(S) < (g.forestBan.kind === 'lord' ? 0.45 : 0.3)) {
        W.caught++;
        const by = S._a.get(g.forestBan.by), fine = Math.min(Math.max(0, p.wealth), 3);
        p.wealth -= fine; if (g.forestBan.kind === 'lord' && by) by.wealth += fine; else g.treasury += fine;
        const ev = note(S, 'law', `${p.name} ${fem(p, 'пойман', 'поймана')} на рубке в ${g.forestBan.kind === 'lord' ? 'господском' : 'заказном'} лесу «${g.name}»`, p.x, p.y, g.hue, { why: sent([winter ? 'зимой нечем топить' : 'дров не хватает', `штраф — ${qty(fine, 'food')}`]), who: [p.id].concat(by ? [by.id] : []), gs: [g.id], causes: g.forestBan.ev ? [g.forestBan.ev] : undefined }).id;
        bio(S, p, 'law', `Ловят на рубке в ${g.forestBan.kind === 'lord' ? 'господском' : 'заказном'} лесу и штрафуют`, ev);
        p.res = clamp((p.res || 0) + (g.forestBan.kind === 'lord' ? 0.15 : 0.05), 0, 1);
        if (g.forestBan.kind === 'lord' && by) bond(S, p, by, 'enemy', 'оштрафовал за хворост из своего леса', 0.4, false, ev);
      }
    }
  }
  // no wood of its own within reach: first it tries to buy the right to cut from a neighbour with forest (a year, paid in
  // grain; a lord's forest is paid to the lord); only when none sells, or it cannot pay, does it cut across the border
  if (short && g.woodCell == null && g.fuelCell == null && !(g.cutRight && g.cutRight.until > S.tick) && buyCutRight(S, g)) {}
  else if (short && g.woodCell == null && g.fuelCell == null && rnd(S) < 0.35) {
    let best = null, bd = 300;
    for (let c = 0; c < S.forest.length; c++) {
      if (forestAvailable(S, c, true) < 2 || (S.groves && S.groves[c])) continue;
      const o = S.own && S.own[c]; if (!o || o === g.id || usable(S, c, g)) continue;
      const { x, y } = cellXY(c), d = Math.hypot(x - g.home.x, y - g.home.y); if (d < bd) { bd = d; best = c; }
    }
    if (best !== null) {
      const o = S._g.get(S.own[best]); W.trespass++;
      const take = cutWood(S, g, best, 3, true); g.fuel = (g.fuel || 0) + take;
      if (o && rnd(S) < 0.5) {
        W.trespassSeen++;
        const k = key(g.id, o.id); S.hostility[k] = clamp((S.hostility[k] || 0) + 0.05, 0, 1);
        const { x, y } = cellXY(best);
        note(S, 'border', `Люди из «${g.name}» рубят лес на земле «${o.name}»`, x, y, o.hue, { why: sent([`у «${g.name}» своего леса рядом не осталось`, 'в «' + o.name + '» считают это кражей']), gs: [g.id, o.id] });
      }
    }
  }
  // families with nothing to burn for a long time go where there is forest
  if ((g.coldRun || 0) >= 4 && rnd(S) < 0.08) {
    const fam = familiesOf(S, g), heads = [...fam.keys()].map(id => S._a.get(id)).filter(a => a && a.id !== g.leader && a.age < 50 && a.wealth < 15);
    const H = heads[Math.floor(rnd(S) * heads.length)];
    let dest = null, dv = -1;
    if (H) for (const o of S.groups) {
      if (o === g || o.dead || !o.home || o.members.length < 4 || (S.hostility[key(g.id, o.id)] || 0) > 0.4) continue;
      const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d > 500) continue;
      const v = matureNear(S, o, 170) - d / 100; if (v > dv) { dv = v; dest = o; }
    }
    if (H && dest && dv > 2) {
      W.leftForWood++;
      const ms = fam.get(H.id) || [H];
      const ev = log(S, 'quit', `Семья ${nameCase(H, 'genitive')} уходит из «${g.name}» в «${dest.name}»: там ещё есть лес`, g.home.x, g.home.y, g.hue, { why: sent([`${g.coldRun} ${pl(g.coldRun, 'месяц', 'месяца', 'месяцев')} подряд в «${g.name}» не хватает дров`, 'топят соломой и кизяком, в домах дым и холод']), who: ms.map(m => m.id).slice(0, 6), gs: [g.id, dest.id] }).id;
      for (const m of ms) { if (!S._a.has(m.id)) continue; join(S, m, dest, H.id); bio(S, m, 'move', `Уходит в «${dest.name}», где есть лес: дома нечем топить`, ev); }
    }
  }
}
/* ---------- Л2: clearing a field out of the forest ---------- */
// a forest cell to clear for a field, when the village needs fields and no open land is left
function clearSpot(S, g) {
  const hc = cellAt(g.home.x, g.home.y), ci = hc % N, cj = Math.floor(hc / N);
  const layout = villageLayout(S, g);
  let best = null, bv = -1e9;
  for (let dj = -8; dj <= 8; dj++) for (let di = -8; di <= 8; di++) {
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue;
    const c = j * N + i, stage = S.forest[c];
    if (stage < FOREST.stumps || (S.own && S.own[c] && S.own[c] !== g.id) || forestClosed(S, c, g) || (S.groves && S.groves[c])) continue;
    const cl = clearanceOf(S, c); if (!cl) continue;
    const { x, y } = cellXY(c), d = Math.hypot(x - g.home.x, y - g.home.y);
    if (d < 48 || d > 190 || riverDist(S, x, y) < 28 || onMonument(S, x, y) || dreadAt(S, x, y, 40) || !streetClear(g, { x, y }, 10) || townKeepsOut(S, { x, y })) continue; // Ж4
    let adj = 0; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = c + ox + oy * N; if (S.occ[q] === g.id) adj++; }
    let v = -cl.work / 40 - d / 110 + adj * 0.45;
    if (v <= bv) continue;
    const p = { x, y };
    if (fordOnWay(S, g.home, p) && (v -= 1.5) <= bv) continue; // Ж4: not across a ford from the village
    const plan = fieldPlan(g, layout, p);
    if (!plan) continue;
    const strip = fieldStrip(S, c, p, plan.angle, plan.yard, layout.type);
    if (fieldFits(S, g, p, strip)) { bv = v; best = { c, x, y, cl, stage, strip }; }
  }
  if (!best) return null;
  // who clears: the family with the most hands and the fewest fields of its own; the field will be theirs
  const fam = familiesOf(S, g), owns = new Map(); for (const f of g.fields) if (f.owner) owns.set(f.owner, (owns.get(f.owner) || 0) + 1);
  let clearer = null, cv = -1e9;
  for (const [k, ms] of fam) { const H = S._a.get(k), hands = ms.filter(m => m.age >= 15 && m.age < 60).length; if (!H || !hands) continue; const v = hands - 2 * ms.reduce((s, m) => s + (owns.get(m.id) || 0), 0) + H.ambition; if (v > cv) { cv = v; clearer = H; } }
  // slash-and-burn where there is wood or scrub to burn and it is summer (in the north, where the forest is the land, at
  // any time of tilling); grubbing out the stumps of a cut-over otherwise
  const summer = seasonOf(S.tick, S.climate) === 2, method = best.stage >= FOREST.scrub && (summer || S.climate === 'north') ? 'burn' : 'grub';
  S.occ[best.c] = g.id; if (S.own) S.own[best.c] = g.id;
  return { kind: 'clear', x: best.x, y: best.y, c: best.c, strip: best.strip, method, by: clearer ? clearer.id : null, stage0: best.stage, prog: 0, need: Math.round(best.cl.work * (method === 'burn' ? 0.6 : 1)) };
}
function clearFinish(S, g, st) {
  const W = woodStats(S), c = st.c, stage = S.forest[c], wood = S.wood[c] || 0;
  W.clear++; W[st.method]++;
  // the felled trees: grubbing keeps the timber, burning leaves little
  g.wood = (g.wood || 0) + wood * (st.method === 'burn' ? 0.1 : 0.6);
  forestLand(S, c, FOREST.open);
  if (S.ter[c] === 'f') { S.ter = S.ter.slice(0, c) + 'g' + S.ter.slice(c + 1); S.navV++; }
  const H = st.by && S._a.get(st.by), mine = H && H.group === g.id;
  const f = { x: st.x, y: st.y, c, fert: st.method === 'burn' ? 1.3 : 0.75, cleared: S.tick, method: st.method, owner: mine ? H.id : g.land === 'private' ? g.leader : null, assart: !!mine };
  if (st.strip) { f.angle = st.strip.angle; f.strip = st.strip; }
  if (st.method === 'burn') f.ashUntil = S.tick + 360 * 3; else f.stumpsUntil = S.tick + 360 * 5;
  g.fields.push(f); if (mine) W.assart++;
  const first = !g.cleared; g.cleared = (g.cleared || 0) + 1;
  const text = `${mine ? H.name : `«${g.name}»`} расчищает ${mine ? `в «${g.name}» ` : ''}лес под поле ${CLEAR_WORD[st.method].split(':')[0]}`;
  const why = sent([`свободной земли под поле поблизости не осталось`, CLEAR_WORD[st.method], mine ? `поле ${fem(H, 'его', 'её')} семьи: кто расчистил, тому и владеть` : '', st.method === 'burn' ? 'два-три года зола кормит хлеб, потом земля истощается' : 'пни ещё несколько лет мешают пахать']);
  const ev = (first ? log : note)(S, 'land', text, st.x, st.y, g.hue, { why, who: mine ? [H.id] : [], gs: [g.id] }).id;
  if (mine) bio(S, H, 'land', `Расчищает лес под своё поле (${st.method === 'burn' ? 'подсека' : 'росчисть'})`, ev);
  if (st.method === 'burn') clearFire(S, g, st, H, ev);
}
// the fire of a slash-and-burn may get away: into the forest around and onto the houses
function clearFire(S, g, st, H, ev) {
  const dry = S.tick < (S.drought || 0), p = (dry ? 0.12 : 0.05) * (S.climate === 'south' ? 1.5 : 1);
  if (rnd(S) > p) return;
  const W = woodStats(S); W.fires++;
  const ci = st.c % N, cj = Math.floor(st.c / N), burnt = [];
  for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N || (!di && !dj)) continue;
    const c = j * N + i; if (S.forest[c] < FOREST.scrub || (Math.abs(di) + Math.abs(dj) > 2) || rnd(S) > 0.55) continue;
    if (S.groves && S.groves[c]) groveCut(S, g, c, ev);
    forestLand(S, c, FOREST.stumps); delete S.forestStools[c];
    if (S.ter[c] === 'f') S.ter = S.ter.slice(0, c) + 'g' + S.ter.slice(c + 1);
    burnt.push(c);
  }
  S.navV++; W.fireCells += burnt.length;
  // houses next to the burning wood
  const lost = [];
  for (const o of S.groups) { if (!o.home || o.dead) continue; for (const h of o.houses) if (!h.ruined && burnt.some(c => { const q = cellXY(c); return Math.hypot(q.x - h.x, q.y - h.y) < 22; })) { h.ruined = true; h.ruinT = S.tick; h.ruin = 'burnt'; lost.push([o, h]); } }
  W.fireHouses += lost.length;
  const hit = [...new Set(lost.map(([o]) => o))];
  const fev = log(S, 'fire', `Подсека ${H ? nameCase(H, 'genitive') : `«${g.name}»`} уходит огнём в лес${burnt.length ? `: выгорает ${burnt.length} ${pl(burnt.length, 'участок', 'участка', 'участков')}` : ''}${lost.length ? `, сгорает ${lost.length} ${pl(lost.length, 'дом', 'дома', 'домов')}` : ''}`, st.x, st.y, g.hue, {
    why: sent([dry ? 'стоит засуха' : 'ветер поднялся', lost.length ? `горят дворы ${hit.map(o => `«${o.name}»`).join(', ')}` : '']), who: H ? [H.id] : [], gs: [g.id].concat(hit.filter(o => o !== g).map(o => o.id)), causes: [ev] }).id;
  for (const [o, h] of lost) {
    const ow = h.owner && S._a.get(h.owner);
    if (ow) { bio(S, ow, 'fire', `Дом сгорает в пожаре от подсеки ${H ? nameCase(H, 'genitive') : ''}`.trim(), fev); if (H && ow !== H) bond(S, ow, H, 'enemy', 'спалил мой дом своей подсекой', 0.6, false, fev); }
    if (o !== g) { const k = key(g.id, o.id); S.hostility[k] = clamp((S.hostility[k] || 0) + 0.2, 0, 1); }
  }
}
// once a year: ash runs out, stumps rot
function fieldsYear(S, g) {
  for (const f of g.fields) {
    if (f.ashUntil && S.tick > f.ashUntil) { f.fert = 0.8; f.ashUntil = 0; }
    if (f.stumpsUntil && S.tick > f.stumpsUntil) { f.fert = 1; f.stumpsUntil = 0; }
  }
}
// for the observer
// the right to cut in a neighbour's forest: a neighbour at peace, with forest of its own to spare, sells it for a year
function buyCutRight(S, g) {
  const n = g.members.length, price = 2 + n * 0.3; if (g.treasury < price * 1.5) return false;
  let best = null, bv = -1e9;
  for (const o of S.groups) {
    if (o === g || !o.home || o.dead || (S.hostility[key(g.id, o.id)] || 0) > 0.5 || (o.coldRun || 0) >= 1) continue;
    const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d > 320) continue;
    let wood = 0; for (let c = 0; c < S.own.length; c++) if (S.own[c] === o.id && S.forest[c] >= FOREST.young && S.wood[c] > 2 && !(S.groves && S.groves[c])) wood++;
    // a village keeps what it needs; it sells only where it has wood to spare
    if (wood < 6 + (o.hearths || 0)) continue;
    const v = wood - d / 40; if (v > bv) { bv = v; best = o; }
  }
  if (!best) return false;
  const W = woodStats(S), ban = best.forestBan, lordB = ban && ban.kind === 'lord' && S._a.get(ban.by), BL = S._a.get(best.leader);
  g.treasury -= price; if (lordB) lordB.wealth += price; else best.treasury += price;
  g.cutRight = { o: best.id, until: S.tick + 360, t: S.tick };
  W.rights++; W.rightsPaid += price; if (lordB) W.rightsLord++;
  const GL = S._a.get(g.leader); if (GL && BL) { bump(GL, BL, 0.04); bump(BL, GL, 0.04); }
  note(S, 'forest', `«${g.name}» покупает у «${best.name}» право рубить лес на год`, g.home.x, g.home.y, best.hue, { why: sent([`у «${g.name}» своего леса в округе не осталось`, `за ${Math.round(price)} ${pl(Math.round(price), 'меру', 'меры', 'мер')} зерна ${lordB ? `${lordB.name} ${fem(lordB, 'пускает', 'пускает')} в свой господский лес` : `«${best.name}» делится лесом, которого у неё вдоволь`}`, 'так лучше, чем рубить тайком']), gs: [g.id, best.id] });
  return true;
}
function woodlandView(S, g) {
  if (!g) return null;
  const ban = g.forestBan, gr = g.grove != null && S.groves && S.groves[g.grove];
  const cr = g.cutRight && g.cutRight.until > S.tick ? { from: (S._g.get(g.cutRight.o) || {}).name || null, until: g.cutRight.until } : null;
  return { cutRight: cr, ban: ban ? { kind: ban.kind, since: ban.t, cells: ban.cells.length, by: (S._a.get(ban.by) || {}).name || null } : null, grove: gr ? { place: ((S.places || []).find(p => p.id === gr.place) || {}).name, since: gr.t } : null, assarts: g.fields.filter(f => f.assart).length, cleared: g.cleared || 0, cold: g.coldRun || 0 };
}
/* ---------- КМ1.1: a deal, from the offer to the end ---------- */
// One action through the whole world: a person offers the head of their community a contribution to a common water mill
// (grain now and days of work) for grain back every year after the harvest, for so many years. The head answers by the
// same rule for anyone; a deal that is taken is kept or broken by what really happens in the world, and the rest is
// returned. A community mill takes no toll from its own families (see millMonth), so a share of the toll or free
// grinding would give the contributor nothing: he is paid in grain, and the head owes him gratitude.
// In this first version only commands make offers (SIM.propose): people of the world answer, they do not propose.
// A world without commands has no S.deals and runs exactly as before; every hook below is behind S.deals or g.millDeal.
// Offers are answered at the next day boundary (dealsMorning), work is counted at the end of the day (dealsEvening).
const DEAL_DAY = 0.6;            // what a day of work on the mill is worth to the village, in grain
const DEAL_MAX_YEARS = 20;       // the longest a village binds itself to pay
const DEAL_MIN_DAYS = 45;        // less time than this to the deadline: the mill cannot be put up
// КМ1.6: a neighbouring village in the deal. It gives timber or grain now and in return grinds at the new mill for the
// years of the deal, even in a feud. What grinding is worth to it: a mill adds some 4 % to the harvest (60-step.js),
// a field gives some 80 measures a year, and what is far off is weighed at half.
const DEAL_REACH = 220;          // as far as a village carts its grain to a neighbour's mill (millFor)
const DEAL_FIELD_YIELD = 80;
const DEAL_MILL_GAIN = 0.04;
const DEAL_WHY = {
  // a refusal: the reasons the head gives
  hasMill: g => `в «${g.name}» мельница уже стоит`,
  neighbourMill: (g, x) => `«${g.name}» мелет у соседей в «${x}»`,
  noRiver: () => 'реки рядом нет: ставить мельницу негде',
  noPlace: g => `у «${g.name}» нет места у реки под мельницу`,
  small: g => `в «${g.name}» зерна мало: мельнице нечего молоть`,
  cantPay: () => 'обещанного зерна у предлагающего нет',
  outsider: g => `работать на мельницу «${g.name}» могут только свои`,
  tooLate: () => 'до срока мельницу не поставить',
  little: () => 'мало за такую плату',
  distrust: () => 'не верит предлагающему',
  enemy: (g, x) => `для главы он ${x}`,
  greed: () => 'глава хочет держать мельницу в своих руках',
  unreliable: () => 'прошлый договор он не выполнил',
  // an acceptance: what the head counts on
  wantMill: g => `зерна в «${g.name}» больше, чем успевают смолоть руками`,
  trusts: () => 'глава ему доверяет',
  friend: (g, x) => `для главы он ${x}`,
  fair: () => 'вклад стоит такой платы',
  // КМ1.6: the host's head about the neighbours in the deal
  feud: (g, x) => `с «${x}» вражда: давать ей право молоть глава не хочет`,
  partnerGives: (g, x) => `«${x}» тоже вкладывается`,
  // КМ1.6: the neighbours' head
  pHasMill: g => `в «${g.name}» своя мельница`,
  pGrinds: (g, x) => `«${g.name}» и так мелет в «${x}»`,
  pFar: (g, x) => `от «${g.name}» до «${x}» далеко возить зерно`,
  pCantGive: g => `у «${g.name}» нет столько леса и зерна`,
  pFeud: (g, x) => `«${g.name}» во вражде с «${x}»`,
  pDistrust: g => `глава «${g.name}» не верит предлагающему`,
  pUnreliable: g => `глава «${g.name}» помнит, что прошлый договор он не выполнил`,
  pLittle: g => `«${g.name}» мало проку за такой вклад`,
  pNeed: g => `«${g.name}» мелет руками, а мельница будет рядом`,
  pTrusts: g => `глава «${g.name}» ему доверяет`,
  pOwn: g => `он сам глава «${g.name}»`
};
const BOND_RU = { friend: 'друг', sworn: 'побратим', love: 'любимый', rival: 'соперник', enemy: 'враг', debt: 'тот, кому он обязан', mentor: 'наставник', pupil: 'ученик' };
const dealWhy = (S, g, keys) => keys.map(([k, x]) => DEAL_WHY[k](g, x));
const dealById = (S, id) => (S.deals || []).find(d => d.id === id) || null;
const openMillDeals = (S, g) => (S.deals || []).filter(d => d.to === g.id && d.state === 'open');
const homeDist = (g, o) => Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y);
const hostilityOf = (S, g, o) => S.hostility[key(g.id, o.id)] || 0;
// what the village weighs against a contribution: all the grain it will pay, a greedy head weighs it heavier
const rentWeight = (d, L) => d.years * (1 + 0.5 * L.ambition);

// A command: a person offers. Returns { ok, id } or { ok: false, why } for an offer that cannot even be made.
function propose(S, o) {
  const a = S._a.get(o.from), g = S._g.get(o.to);
  if (!a || !g || g.dead || !g.home) return { ok: false, why: 'нет такого человека или общины' };
  if (a.id === g.leader) return { ok: false, why: 'глава не предлагает сам себе' };
  if (o.kind !== 'mill') return { ok: false, why: 'пока бывает только вклад в мельницу' };
  const grain = Math.max(0, +o.grain || 0), days = Math.max(0, Math.round(+o.days || 0)), rent = +o.rent || 0, years = Math.round(+o.years || 0);
  // КМ1.6: a neighbouring village gives its share too
  let partner = null;
  if (o.partner) {
    const b = S._g.get(o.partner.group), wood = Math.max(0, Math.round(+o.partner.wood || 0)), pg = Math.max(0, +o.partner.grain || 0);
    if (!b || b.dead || !b.home) return { ok: false, why: 'нет такой соседней общины' };
    if (b === g) return { ok: false, why: 'соседняя община — не та, что ставит мельницу' };
    if (!wood && !pg) return { ok: false, why: 'доля соседей пуста: нужен лес или зерно' };
    partner = { group: b.id, wood, grain: pg };
  }
  if (!grain && !days && !partner) return { ok: false, why: 'вклад пуст: нужно зерно или дни работы' };
  if (partner && !grain && !days) { if (rent) return { ok: false, why: 'сам ничего не вкладываешь — платы не будет' }; }
  else if (!(rent > 0)) return { ok: false, why: 'плата — сколько мер зерна в год, больше нуля' };
  if (!(years >= 1 && years <= DEAL_MAX_YEARS)) return { ok: false, why: `платить можно от 1 до ${DEAL_MAX_YEARS} лет` };
  const until = Math.round(+o.until || S.tick + 360);
  const D = S.deals || (S.deals = []);
  if (D.some(d => d.from === a.id && d.to === g.id && (d.state === 'offer' || d.state === 'open' || d.state === 'paying'))) return { ok: false, why: 'с этой общиной договор уже есть' };
  S.dealId = (S.dealId || 0) + 1;
  const d = { id: S.dealId, kind: 'mill', t: S.tick, from: a.id, to: g.id, grain, days, rent, years, until, state: 'offer' };
  if (partner) d.partner = partner;
  D.push(d);
  return { ok: true, id: d.id };
}

// The rule a head answers by. Pure: it reads the world and changes nothing.
function judgeDeal(S, d) {
  const a = S._a.get(d.from), g = S._g.get(d.to), L = g && S._a.get(g.leader);
  const hard = [], soft = [], plus = [];
  if (!a || !g || g.dead || !L) return { ok: false, gone: true, hard: [], soft: [], plus: [] };
  if (millOf(g)) hard.push(['hasMill']);
  else { const nb = millFor(S, g); if (nb) hard.push(['neighbourMill', nb[0].name]); }
  if (!S.river) hard.push(['noRiver']);
  else if (!hard.length && !placeBy(S, g, 'mill')) hard.push(['noPlace']);
  const pb = d.partner && S._g.get(d.partner.group), pAlive = pb && !pb.dead && pb.home;
  // with neighbours in the deal the mill has their grain to grind too
  if (g.members.length + (pAlive ? pb.members.length : 0) < 5 || g.fields.length + (pAlive ? pb.fields.length : 0) < 3) hard.push(['small']);
  if (a.wealth < d.grain) hard.push(['cantPay']);
  if (d.days && a.group !== g.id) hard.push(['outsider']);
  if (d.until - S.tick < DEAL_MIN_DAYS) hard.push(['tooLate']);
  // value: what the village gets, more where the mill is wanted; cost: the grain it will pay back; both in grain
  const want = (g.grain || 0) > g.members.length * 2;
  const pGive = d.partner ? (d.partner.grain || 0) + (d.partner.wood || 0) * woodPrice(S) : 0;
  const value = (d.grain + d.days * DEAL_DAY + pGive) * (want ? 1.5 : 1.2);
  // a right to grind given to the neighbours binds the village: more so to a greedy head, much more in a feud
  const feud = pAlive ? hostilityOf(S, g, pb) : 0;
  const cost = d.rent * rentWeight(d, L) + (d.partner ? d.years * (0.5 * (1 + L.ambition) + 6 * feud) : 0);
  const trust = (L.trust && L.trust[a.id]) || 0, bw = bondW(L, a), bk = bondOf(L, a);
  const record = (a.dealsKept || 0) * 0.1 - (a.dealsBroken || 0) * 0.35;
  const lean = 1 + 1.2 * trust + bw + 0.4 * (L.coop - 0.5) + record;
  const got = value * Math.max(0.05, lean);
  if (trust > 0.15) plus.push(['trusts']);
  if (bk && BOND_W[bk[0]] > 0) plus.push(['friend', BOND_RU[bk[0]] || bk[0]]);
  if (want) plus.push(['wantMill']);
  if (pAlive) plus.push(['partnerGives', pb.name]);
  if (got < cost) {
    if (feud >= 0.3) soft.push(['feud', pb.name]);
    if (bk && BOND_W[bk[0]] < 0) soft.push(['enemy', BOND_RU[bk[0]] || bk[0]]);
    if (trust < -0.1) soft.push(['distrust']);
    if (a.dealsBroken) soft.push(['unreliable']);
    if (L.ambition > 0.65) soft.push(['greed']);
    soft.push(['little']);
  } else plus.push(['fair']);
  const ok = !hard.length && got >= cost;
  // the counter-condition: the most grain a year the head would pay for this contribution, as long
  const counter = !ok && !hard.length && d.rent ? Math.floor((got - (cost - d.rent * rentWeight(d, L))) / rentWeight(d, L) * 10) / 10 : 0;
  const j = { ok, hard, soft, plus, value, cost, got, counter: counter >= 0.5 && counter < d.rent ? counter : 0 };
  if (d.partner) { j.host = { ok }; j.p = judgePartner(S, d); j.ok = ok && j.p.ok; }
  return j;
}
const woodPrice = S => (S.price && S.price.wood) || 1.5;
// КМ1.6: the neighbours' head answers by the same kind of rule: what grinding at the new mill is worth to the village
// for the years of the deal, weighed by how he stands to the one who offers and to the village that builds,
// against the timber and grain it gives now
function judgePartner(S, d) {
  const a = S._a.get(d.from), g = S._g.get(d.to), b = S._g.get(d.partner.group), Lb = b && S._a.get(b.leader);
  const P = { wood: d.partner.wood || 0, grain: d.partner.grain || 0 };
  const hard = [], soft = [], plus = [];
  if (!a || !g || !b || b.dead || !b.home || !Lb) return { ok: false, gone: true, hard, soft, plus };
  if (millOf(b)) hard.push(['pHasMill']);
  else { const nb = millFor(S, b); if (nb) hard.push(['pGrinds', nb[0].name]); }
  if (homeDist(g, b) >= DEAL_REACH) hard.push(['pFar', g.name]);
  if ((b.wood || 0) < P.wood || (b.treasury || 0) < P.grain) hard.push(['pCantGive']);
  const cost = P.wood * woodPrice(S) + P.grain;
  const value = DEAL_MILL_GAIN * b.fields.length * DEAL_FIELD_YIELD * d.years * 0.5;
  if (Lb === a) { plus.push(['pOwn']); return { ok: !hard.length, hard, soft, plus, value, cost, got: value, by: Lb.id }; }
  const L = S._a.get(g.leader), feud = hostilityOf(S, g, b);
  const trust = (Lb.trust && Lb.trust[a.id]) || 0, toL = L && Lb.trust ? (Lb.trust[L.id] || 0) : 0, bk = bondOf(Lb, a);
  const record = (a.dealsKept || 0) * 0.1 - (a.dealsBroken || 0) * 0.35;
  const lean = 1 + 1.2 * trust + bondW(Lb, a) + 0.6 * toL + 0.4 * (Lb.coop - 0.5) + record - 1.5 * feud;
  const got = value * Math.max(0.05, lean);
  if (trust > 0.15) plus.push(['pTrusts']);
  if (bk && BOND_W[bk[0]] > 0) plus.push(['friend', BOND_RU[bk[0]] || bk[0]]);
  plus.push(['pNeed']);
  if (got < cost) {
    if (bk && BOND_W[bk[0]] < 0) soft.push(['enemy', BOND_RU[bk[0]] || bk[0]]);
    if (feud >= 0.3) soft.push(['pFeud', g.name]);
    if (trust < -0.1) soft.push(['pDistrust']);
    if (a.dealsBroken) soft.push(['pUnreliable']);
    soft.push(['pLittle']);
  }
  const ok = !hard.length && got >= cost;
  // the counter-condition: the most timber the village would give for this, with the same grain
  const wc = !ok && !hard.length && P.wood ? Math.floor((got - P.grain) / woodPrice(S)) : 0;
  return { ok, hard, soft, plus, value, cost, got, by: Lb.id, counter: wc >= 1 && wc < P.wood ? wc : 0 };
}

// the day boundary: answers to yesterday's offers
function dealsMorning(S) {
  for (const d of S.deals) if (d.state === 'offer') answerDeal(S, d);
}
function answerDeal(S, d) {
  const a = S._a.get(d.from), g = S._g.get(d.to), L = g && S._a.get(g.leader), j = judgeDeal(S, d);
  d.answered = S.tick;
  if (j.gone || (j.p && j.p.gone)) { d.state = 'void'; return; }
  if (d.partner) { answerThree(S, d, a, g, L, j); return; }
  d.by = L.id;
  const pay = dealPay(d), what = dealWhat(d);
  if (!j.ok) {
    d.state = 'refused'; d.why = [...j.hard, ...j.soft].map(x => x[0]);
    if (j.counter) d.counter = j.counter;
    const reasons = dealWhy(S, g, [...j.hard, ...j.soft]); d.reasons = reasons;
    const ev = log(S, 'deal', `${L.name} отказывает ${nameCase(a, 'dative')}: ${what} в будущую мельницу «${g.name}» за ${pay}`, g.home.x, g.home.y, g.hue, {
      why: sent([...reasons, j.counter ? `за ${fmtM(j.counter)} в год согласился бы` : '']), who: [L.id, a.id], gs: [g.id], deal: d.id });
    d.ev = ev.id;
    bio(S, a, 'deal', `${L.name} отказывает в договоре о мельнице: ${reasons[0]}`, ev.id);
    return;
  }
  d.state = 'open'; d.why = j.plus.map(x => x[0]); d.reasons = dealWhy(S, g, j.plus); d.worked = 0;
  if (d.grain) { a.wealth -= d.grain; g.treasury += d.grain; g.grain = (g.grain || 0) + d.grain; }
  if (d.days) a.dealWork = d.id;
  g.millDeal = (g.millDeal || 0) + 1;
  bump(L, a, 0.05); bump(a, L, 0.05);
  const ev = log(S, 'deal', `${L.name} принимает вклад ${nameCase(a, 'genitive')} в мельницу «${g.name}»: ${what} за ${pay}`, g.home.x, g.home.y, g.hue, {
    why: sent([...dealWhy(S, g, j.plus), `срок — ${date(d.until, S.climate)}`]), who: [L.id, a.id], gs: [g.id], deal: d.id });
  d.ev = ev.id;
  bio(S, a, 'deal', `Договаривается с ${nameCase(L, 'instrumental')} о мельнице: ${what} за ${pay}`, ev.id);
  bio(S, L, 'deal', `Берёт вклад ${nameCase(a, 'genitive')} в мельницу «${g.name}»`, ev.id);
  // the contributor goes to the mill works at once, not at the next monthly plan
  if (d.days && a.group === g.id) dealJob(S, g, a, constructionSeason(S, g), inHarvest(S.tick));
}
// КМ1.6: the mill for three: both heads answer; either may refuse, each with his reasons
function answerThree(S, d, a, g, L, j) {
  const b = S._g.get(d.partner.group), Lb = S._a.get(b.leader), P = d.partner;
  d.by = L.id; P.by = Lb.id;
  const pay = dealPay(d), what = dealWhatAll(S, d), place = `мельница «${g.name}» вместе с «${b.name}»`;
  if (!j.ok) {
    const hostNo = !j.host.ok, partNo = !j.p.ok;
    d.state = 'refused'; d.refused = hostNo && partNo ? 'both' : hostNo ? 'to' : 'partner';
    d.why = hostNo ? [...j.hard, ...j.soft].map(x => x[0]) : []; P.why = partNo ? [...j.p.hard, ...j.p.soft].map(x => x[0]) : [];
    if (hostNo && j.counter) d.counter = j.counter;
    if (partNo && j.p.counter) P.counter = j.p.counter;
    const rh = hostNo ? dealWhy(S, g, [...j.hard, ...j.soft]) : [], rp = partNo ? dealWhy(S, b, [...j.p.hard, ...j.p.soft]) : [];
    d.reasons = rh; P.reasons = rp;
    const no = [hostNo && L, partNo && Lb !== a && Lb].filter(Boolean);
    const ev = log(S, 'deal', `${no.length ? `${no.map(x => x.name).join(' и ')} ${no.length > 1 ? 'отказывают' : 'отказывает'} ${nameCase(a, 'dative')}` : 'Не выходит'}: ${place} — ${what}`, g.home.x, g.home.y, g.hue, {
      why: sent([...rh.map(r => `${L.name}: ${r}`), ...rp.map(r => `${Lb.name}: ${r}`), d.counter ? `за ${fmtM(d.counter)} в год ${L.name} согласился бы` : '', P.counter ? `${Lb.name} дал бы ${P.counter} ${pl(P.counter, 'бревно', 'бревна', 'брёвен')}` : '']),
      who: [L.id, Lb.id, a.id].filter((x, i, A) => A.indexOf(x) === i), gs: [g.id, b.id], deal: d.id });
    d.ev = ev.id;
    bio(S, a, 'deal', `Мельницы на троих не будет: ${[...rh, ...rp][0]}`, ev.id);
    return;
  }
  d.state = 'open'; d.why = j.plus.map(x => x[0]); P.why = j.p.plus.map(x => x[0]); d.worked = 0;
  d.reasons = dealWhy(S, g, j.plus); P.reasons = dealWhy(S, b, j.p.plus);
  const said = [...d.reasons.map(r => `${L.name}: ${r}`), ...P.reasons.map(r => `${Lb.name}: ${r}`)];
  if (d.grain) { a.wealth -= d.grain; g.treasury += d.grain; g.grain = (g.grain || 0) + d.grain; }
  if (P.wood) { b.wood -= P.wood; g.wood += P.wood; }
  if (P.grain) { b.treasury -= P.grain; b.grain = Math.max(0, (b.grain || 0) - P.grain); g.treasury += P.grain; g.grain = (g.grain || 0) + P.grain; }
  if (d.days) a.dealWork = d.id;
  g.millDeal = (g.millDeal || 0) + 1;
  if (L !== a) { bump(L, a, 0.05); bump(a, L, 0.05); }
  if (Lb !== a) { bump(Lb, a, 0.05); bump(a, Lb, 0.05); }
  if (Lb !== L) { bump(L, Lb, 0.05); bump(Lb, L, 0.05); }
  const ev = log(S, 'deal', `${L.name} и ${Lb.name} сговариваются ставить мельницу «${g.name}» на троих с ${nameCase(a, 'instrumental')}: ${what}`, g.home.x, g.home.y, g.hue, {
    why: sent([...said, d.rent ? `${a.name} будет получать ${pay}` : '', `«${b.name}» будет молоть на ней ${d.years} ${pl(d.years, 'год', 'года', 'лет')}`, `срок — ${date(d.until, S.climate)}`]),
    who: [L.id, Lb.id, a.id].filter((x, i, A) => A.indexOf(x) === i), gs: [g.id, b.id], deal: d.id });
  d.ev = ev.id;
  bio(S, a, 'deal', `Сводит «${g.name}» и «${b.name}» ставить мельницу на троих`, ev.id);
  if (L !== a) bio(S, L, 'deal', `Сговаривается с «${b.name}» ставить мельницу «${g.name}»`, ev.id);
  if (Lb !== a) bio(S, Lb, 'deal', `Даёт долю «${b.name}» на мельницу «${g.name}»`, ev.id);
  if (d.days && a.group === g.id) dealJob(S, g, a, constructionSeason(S, g), inHarvest(S.tick));
}
const fmtM = v => { const r = Math.round(v * 10) / 10, n = Math.round(r); return `${String(r).replace('.', ',')} ${r === n ? pl(n, 'меру', 'меры', 'мер') : 'меры'}`; };
const dealPay = d => `${fmtM(d.rent)} зерна в год ${d.years} ${pl(d.years, 'год', 'года', 'лет')} после жатвы`;
const dealWhat = d => [d.grain ? `${Math.round(d.grain)} мер зерна` : '', d.days ? `${d.days} ${pl(d.days, 'день', 'дня', 'дней')} работы` : ''].filter(Boolean).join(' и ');
const partWhat = P => [P.wood ? `${P.wood} ${pl(P.wood, 'бревно', 'бревна', 'брёвен')}` : '', P.grain ? `${Math.round(P.grain)} мер зерна` : ''].filter(Boolean).join(' и ');
// the whole three-way deal in words: who gives what
function dealWhatAll(S, d) {
  const a = S._a.get(d.from), b = S._g.get(d.partner.group), mine = dealWhat(d);
  return [mine ? `${a ? a.name : 'вкладчик'} даёт ${mine}` : `${a ? a.name : 'вкладчик'} сводит стороны`, `«${b ? b.name : '?'}» даёт ${partWhat(d.partner)}`].join('; ');
}

// the end of the day: a day of work counted, deaths and departures, deadlines
function dealsEvening(S) {
  const harvestEnd = S.tick % 360 === HARVEST_END;
  for (const d of S.deals) {
    if (harvestEnd && d.partner && d.partner.right && d.partner.over === undefined) grindYear(S, d);
    if (d.state === 'paying' && harvestEnd) { payRent(S, d); continue; }
    if (d.state !== 'open') continue;
    const a = S._a.get(d.from), g = S._g.get(d.to);
    if (!g || g.dead) { endDeal(S, d, 'broken', 'village', 'общины больше нет'); continue; }
    if (a && a.dealWork === d.id) {
      if (a.group !== g.id) { a.dealWork = null; d.left = 1; }
      else if (!dealWorkAvailable(S, g)) d.idle = (d.idle || 0) + 1;       // nothing of the mill's to do today: not his fault
      else if (dealWorkedToday(S, g, a)) { d.worked++; if (d.worked >= d.days) a.dealWork = null; }
      else d.missed = (d.missed || 0) + 1;                                  // there was work and he did not come
    }
    if (S.tick >= d.until) {
      // his fault only if he left, or had days enough to give what he promised and did not
      const short = d.days - d.worked, his = short > 0 && (d.left || (d.missed || 0) >= short);
      const site = g.site?.kind === 'mill';
      endDeal(S, d, 'broken', his ? 'from' : 'village', his ? (d.left ? `${a ? a.name : 'вкладчик'} ${a ? fem(a, 'ушёл', 'ушла') : 'ушёл'} из «${g.name}», не отработав обещанного` : `${a ? a.name : 'вкладчик'} ${a ? fem(a, 'отработал', 'отработала') : 'отработал'} ${d.worked} из ${d.days} ${pl(d.days, 'дня', 'дней', 'дней')}, хотя работа была`)
        : site ? `мельницу в «${g.name}» начали, но к сроку не достроили` : `мельницу в «${g.name}» к сроку так и не начали`);
    }
  }
}
// is there any of the mill's work today: the works themselves, or the timber and stone they wait for
function dealWorkAvailable(S, g) {
  if (g.site?.kind === 'mill') return buildAllowed(S, g, g.site, constructionSeason(S, g));
  if (millOf(g)) return false;
  return (g.wood < BUILD_KINDS.mill.wood + 2 && g.woodCell != null) || ((g.stone || 0) < BUILD_KINDS.mill.stone && g.stoneCell !== null);
}
// the contributor did the mill's work today: at the works, not blocked, on a job of the mill
function dealWorkedToday(S, g, a) {
  if (a._workBlocked || a._travel || a.haul || (a.rite && S.tick < a.rite.until)) return false;
  if (a.job === 'build') return g.site?.kind === 'mill' && buildAllowed(S, g, g.site, constructionSeason(S, g));
  if (a.job === 'wood') return !a.firewood && g.woodCell != null && g.wood < BUILD_KINDS.mill.wood + 2;
  if (a.job === 'stone') return g.stoneCell !== null && (g.stone || 0) < BUILD_KINDS.mill.stone;
  return false;
}
// from jobs: the contributor works for the mill; a farmer still goes to the field at harvest
function dealJobs(S, g, mem, season, harvesting) {
  for (const m of mem) if (m && m.dealWork) dealJob(S, g, m, season, harvesting);
}
function dealJob(S, g, m, season, harvesting) {
  if (harvesting && m.job === 'farm') return;
  if (g.site?.kind === 'mill') { if (buildAllowed(S, g, g.site, season)) m.job = 'build'; return; }
  if (g.wood < BUILD_KINDS.mill.wood + 2 && g.woodCell != null) { m.job = 'wood'; m.firewood = false; return; }
  if ((g.stone || 0) < BUILD_KINDS.mill.stone && g.stoneCell !== null) m.job = 'stone';
}
// from jobs: a village that took a contribution starts its mill once the timber and stone are there
function pledgedMillSite(S, g) {
  if (millOf(g) || millFor(S, g)) return null;
  const site = placeBy(S, g, 'mill'); if (!site) return null;
  return { ...site, owner: { type: 'community', id: g.id } };
}
// from millFinish: the mill stands; every open contribution now waits for its pay, scaled by what was really given,
// and the head owes the contributor gratitude
function dealsMillBuilt(S, g, b, millEv) {
  const L = S._a.get(g.leader);
  for (const d of openMillDeals(S, g)) {
    const a = S._a.get(d.from), promised = d.grain + d.days * DEAL_DAY, given = d.grain + Math.min(d.worked, d.days) * DEAL_DAY;
    if (d.partner && !d.rent) { threeBuilt(S, d, g, L, a, millEv); continue; } // КМ1.6: he only brought the sides together
    d.rentGot = Math.round(d.rent * Math.min(1, given / promised) * 10) / 10;
    d.state = 'paying'; d.built = S.tick; d.paidYears = 0; d.paid = 0; d.unpaid = 0; d.holder = d.from;
    if (a && a.dealWork === d.id) a.dealWork = null;
    g.millDeal = Math.max(0, (g.millDeal || 0) - 1); if (!g.millDeal) delete g.millDeal;
    if (a && L && L !== a) bond(S, L, a, 'debt', `вложил${fem(a, 'ся', 'ась')} в мельницу «${g.name}»`, 0.5, false, millEv);
    const ev = log(S, 'deal', `Мельница «${g.name}» стоит: ${a ? a.name : 'вкладчик'} будет получать ${fmtM(d.rentGot)} зерна в год ${d.years} ${pl(d.years, 'год', 'года', 'лет')}`, g.home.x, g.home.y, g.hue, {
      why: sent([d.rentGot < d.rent ? `отработано ${d.worked} из ${d.days} ${pl(d.days, 'дня', 'дней', 'дней')}: плата меньше обещанной ${fmtM(d.rent)}` : 'вклад отдан сполна', L && a && L !== a ? `${L.name} теперь ${fem(L, 'обязан', 'обязана')} ${nameCase(a, 'dative')}` : '', d.partner && S._g.get(d.partner.group) ? `«${S._g.get(d.partner.group).name}» будет молоть на ней ${d.years} ${pl(d.years, 'год', 'года', 'лет')}` : '']),
      who: [a && a.id, L && L.id].filter(Boolean), gs: [g.id], deal: d.id, causes: [d.ev, millEv].filter(Boolean) });
    d.builtEv = ev.id;
    d.right = grantRight(S, d.from, 'rent', g.id, ev.id, { deal: d.id, amount: d.rentGot, years: d.years }).id; // КМ1.3
    if (a) bio(S, a, 'deal', `Мельница «${g.name}» поставлена с его вкладом`, ev.id);
    if (d.partner) grindRight(S, d, g, ev.id);
  }
}
// КМ1.6: the neighbours' right to grind at the mill, for the years of the deal, whatever comes between the villages
function grindRight(S, d, g, basis) {
  const b = S._g.get(d.partner.group); if (!b || b.dead) return;
  b.millRight = g.id;
  d.partner.right = grantRight(S, null, 'grind', g.id, basis, { group: b.id, deal: d.id, years: d.years }).id;
  d.partner.years = 0;
}
// a deal where he gave nothing himself: the mill stands and the deal is done; the neighbours' right runs on
function threeBuilt(S, d, g, L, a, millEv) {
  const b = S._g.get(d.partner.group);
  d.state = 'kept'; d.built = S.tick; d.end = S.tick; d.rentGot = 0;
  g.millDeal = Math.max(0, (g.millDeal || 0) - 1); if (!g.millDeal) delete g.millDeal;
  if (a) a.dealsKept = (a.dealsKept || 0) + 1;
  if (a && L && L !== a) bump(L, a, 0.1);
  const ev = log(S, 'deal', `Мельница «${g.name}» стоит: «${b ? b.name : 'соседи'}» будет молоть на ней ${d.years} ${pl(d.years, 'год', 'года', 'лет')}`, g.home.x, g.home.y, g.hue, {
    why: sent([a ? `стороны свёл ${a.name}` : '', b ? `«${b.name}» дала ${partWhat(d.partner)}` : '']), who: [a && a.id, L && L.id].filter(Boolean), gs: [g.id, b && b.id].filter(Boolean), deal: d.id, causes: [d.ev, millEv].filter(Boolean) });
  d.builtEv = ev.id; d.endEv = ev.id;
  if (a) bio(S, a, 'deal', `Мельница «${g.name}» поставлена: свёл стороны`, ev.id);
  grindRight(S, d, g, ev.id);
}
// after each harvest: a year of grinding used up; the right ends with its years, or when there is no mill or no village
function grindYear(S, d) {
  const P = d.partner, g = S._g.get(d.to), b = S._g.get(P.group);
  let why = null;
  if (!b || b.dead) why = 'общины больше нет';
  else if (!g || g.dead || !millOf(g)) why = `мельницы в «${g ? g.name : '?'}» больше нет`;
  else if (++P.years >= d.years) why = `${d.years} ${pl(d.years, 'год', 'года', 'лет')} прошли`;
  if (!why) return;
  P.over = S.tick;
  if (b && b.millRight === d.to) delete b.millRight;
  const x = g && g.home ? g.home.x : undefined, y = g && g.home ? g.home.y : undefined;
  const ev = note(S, 'deal', `Право «${b ? b.name : 'соседей'}» молоть на мельнице «${g ? g.name : '?'}» кончилось`, x, y, g ? g.hue : 0, { why: sent([why]), gs: [g && g.id, b && b.id].filter(Boolean), deal: d.id, causes: d.builtEv ? [d.builtEv] : undefined });
  P.endEv = ev.id;
  endRight(S, rightById(S, P.right), ev.id);
}
// after the harvest: the village pays what it owes, out of what it can spare above the people's bread
function payRent(S, d) {
  const g = S._g.get(d.to);
  if (!g || g.dead) { endDeal(S, d, 'broken', 'village', 'общины больше нет'); return; }
  let who = S._a.get(d.holder);
  if (!who) { // the pay goes to the spouse or the eldest child in the village, as a mill does (buildingHeir)
    const id = d.holder, heir = g.members.map(i => S._a.get(i)).filter(m => m && m.age >= 16 && (m.spouse === id || m.father === id || m.mother === id)).sort((x, y) => (y.spouse === id) - (x.spouse === id) || y.age - x.age)[0];
    if (!heir) { endDeal(S, d, 'void', null, 'получать плату больше некому'); return; }
    d.holder = heir.id; who = heir; bio(S, heir, 'inherit', `Наследует плату за вклад в мельницу «${g.name}»`);
    passRight(S, rightById(S, d.right), heir.id);
  }
  if (!millOf(g)) { endDeal(S, d, 'broken', 'village', `мельницы в «${g.name}» больше нет`); return; }
  const spare = Math.max(0, g.treasury - g.members.length * 2), pay = Math.min(d.rentGot, spare);
  if (pay >= d.rentGot * 0.5) {
    g.treasury -= pay; g.grain = Math.max(0, (g.grain || 0) - pay); who.wealth += pay;
    d.paid = Math.round((d.paid + pay) * 10) / 10; d.paidYears++; d.unpaid = 0;
    const ev = note(S, 'deal', `«${g.name}» отдаёт ${nameCase(who, 'dative')} ${fmtM(pay)} зерна за мельницу`, g.home.x, g.home.y, g.hue, { why: sent([`год ${d.paidYears} из ${d.years}`, pay < d.rentGot ? 'в скудный год — сколько смогли' : '']), who: [who.id], gs: [g.id], deal: d.id });
    bio(S, who, 'deal', `Получает ${fmtM(pay)} зерна за мельницу «${g.name}»`, ev.id);
    if (d.paidYears >= d.years) endDeal(S, d, 'kept', null, `за ${d.years} ${pl(d.years, 'год', 'года', 'лет')} отдано ${fmtM(d.paid)} зерна`);
    return;
  }
  d.unpaid++;
  const L = S._a.get(g.leader);
  if (L && L !== who) bump(who, L, -0.08);
  if (d.unpaid >= 2) { endDeal(S, d, 'broken', 'village', `второй год подряд «${g.name}» не платит за мельницу`); return; }
  const ev = log(S, 'deal', `«${g.name}» не платит ${nameCase(who, 'dative')} за мельницу`, g.home.x, g.home.y, g.hue, { why: sent(['зерна едва хватает на своих', 'ещё год без платы — и договор сорван']), who: [who.id, L && L.id].filter(Boolean), gs: [g.id], deal: d.id, causes: d.builtEv ? [d.builtEv] : undefined });
  bio(S, who, 'deal', `«${g.name}» не платит за мельницу: зерна нет`, ev.id);
}
// kept or broken; the rest is returned
function endDeal(S, d, state, fault, why, cause) {
  const g = S._g.get(d.to), L = g && S._a.get(g.leader), building = d.state === 'open';
  const a = S._a.get(building ? d.from : d.holder || d.from);
  d.state = state; d.end = S.tick; if (fault) d.fault = fault;
  if (a && a.dealWork === d.id) a.dealWork = null;
  if (building && g) { g.millDeal = Math.max(0, (g.millDeal || 0) - 1); if (!g.millDeal) delete g.millDeal; }
  let back = 0;
  if (building && state === 'broken' && d.grain && a && g && !g.dead) {
    // the grain not yet eaten goes back; the village pays out of what it has
    back = Math.min(d.grain, Math.max(0, g.treasury) * 0.5);
    g.treasury -= back; g.grain = Math.max(0, (g.grain || 0) - back); a.wealth += back; d.back = Math.round(back * 10) / 10;
  }
  const pb = d.partner && S._g.get(d.partner.group), Lb = pb && S._a.get(pb.leader);
  let pBack = '';
  if (building && state === 'broken' && pb && !pb.dead && g && !g.dead) {
    // КМ1.6: the neighbours get back what is left of their share
    const P = d.partner, w = Math.min(P.wood, Math.floor(Math.max(0, g.wood) * 0.5)), gr = Math.min(P.grain, Math.max(0, g.treasury) * 0.5);
    g.wood -= w; pb.wood += w; g.treasury -= gr; g.grain = Math.max(0, (g.grain || 0) - gr); pb.treasury += gr; pb.grain = (pb.grain || 0) + gr;
    P.back = { wood: w, grain: Math.round(gr * 10) / 10 };
    pBack = w || gr ? `«${pb.name}» получает назад ${partWhat({ wood: w, grain: gr })}` : `«${pb.name}» назад ничего не получает: всё ушло в дело`;
    if (Lb) { if (fault === 'from' && a && Lb !== a) bump(Lb, a, -0.15); else if (fault === 'village' && L && Lb !== L) bump(Lb, L, -0.15); }
  }
  if (a) { if (state === 'kept') a.dealsKept = (a.dealsKept || 0) + 1; else if (fault === 'from') a.dealsBroken = (a.dealsBroken || 0) + 1; }
  if (state === 'broken' && a && L) {
    if (fault === 'from') bump(L, a, -0.15); else bump(a, L, -0.15);
  }
  const name = g ? `«${g.name}»` : 'общины', x = g && g.home ? g.home.x : undefined, y = g && g.home ? g.home.y : undefined;
  const text = state === 'kept' ? `Договор о мельнице ${name} выполнен: плата отдана сполна`
    : state === 'void' ? `Договор о мельнице ${name} кончается сам собой`
    : `Договор о мельнице ${name} сорван${fault === 'from' ? ` по вине ${a ? nameCase(a, 'genitive') : 'вкладчика'}` : fault === 'village' ? ' по вине общины' : ''}`;
  const ev = log(S, 'deal', text, x, y, g ? g.hue : 0, {
    why: sent([why, back ? `${a.name} ${fem(a, 'получает', 'получает')} назад ${fmtM(back)} зерна` : building && state === 'broken' && d.grain ? 'зерно назад не вернуть: его уже съели' : '', pBack]),
    who: [a && a.id, L && L.id].filter(Boolean), gs: g ? (pb ? [g.id, pb.id] : [g.id]) : undefined, deal: d.id, causes: [d.ev, d.builtEv, cause].filter(Boolean) });
  d.endEv = ev.id;
  if (d.right) endRight(S, rightById(S, d.right), ev.id);
  if (a) bio(S, a, 'deal', state === 'kept' ? `Договор о мельнице ${name} выполнен` : state === 'void' ? `Договор о мельнице ${name} кончается` : `Договор о мельнице ${name} сорван: ${why}`, ev.id);
}
// for the page and the tools: a deal in words
function dealView(S, id) {
  const d = dealById(S, id); if (!d) return null;
  const a = S._a.get(d.from), g = S._g.get(d.to);
  const v = { ...d, fromName: a ? a.name : null, toName: g ? g.name : null, what: dealWhat(d), reasons: d.reasons || [] };
  if (d.partner) { const b = S._g.get(d.partner.group); v.partner = { ...d.partner, name: b ? b.name : null, what: partWhat(d.partner), reasons: d.partner.reasons || [] }; v.whatAll = dealWhatAll(S, d); }
  return v;
}
/* ---------- goals and arcs: what a person wants, the road to it and how it ends ---------- */
// a.goals: [{ k, t, txt, ev, turns: [[t, txt, ev]], end, out, endTxt, endEv, ...data }]
//   k:   revenge (avenge kin), power (become a leader), return (go back where one was cast out or left kin),
//        match (marry a daughter into a leader's family), house (win back the family house lost in a dispute)
//   out: done, failed, settled (revenge bought off), abandoned (given up with age or a new life), died
// The opening, the turns and the ending each point to a chronicle event; an ending with no event of its own gets a quiet
// one whose cause is the opening, so the chain «завязка → развязка» can be followed after the feed forgets both.
const GOAL_NAME = { revenge: 'Месть', power: 'Власть', return: 'Возвращение', match: 'Выгодная партия', house: 'Отцовский дом' };
const GOAL_OUT = { done: 'сбылось', failed: 'не сбылось', settled: 'кончилось выкупом', abandoned: 'оставлено', died: 'оборвалось со смертью' };
function goalOf(a, k, pred) { for (const x of (a && a.goals) || []) if (x.k === k && !x.end && (!pred || pred(x))) return x; return null; }
// open a goal; bioLine: also write the opening into the life chronicle (when no other line already tells it)
function goalOpen(S, a, k, txt, ev, data, bioLine) {
  if (!a || goalOf(a, k)) return null;
  // a road just ended is not taken up again at once
  if ((a.goals || []).some(y => y.k === k && y.end && S.tick - y.end < 360 * 6)) return null;
  const x = Object.assign({ k, t: S.tick, txt }, data || {});
  if (ev && eventById(S, ev)) x.ev = cite(S, ev);
  const G = a.goals || (a.goals = []);
  G.push(x);
  // keep every open goal and the latest closed ones
  while (G.length > 6) { const i = G.findIndex(y => y.end); if (i < 0) break; G.splice(i, 1); }
  if (bioLine) bio(S, a, 'goal', txt, x.ev);
  S.stats['goal_' + k] = (S.stats['goal_' + k] || 0) + 1;
  return x;
}
function goalTurn(S, a, x, txt, ev) {
  const T = x.turns || (x.turns = []);
  T.push(ev ? [S.tick, txt, cite(S, ev)] : [S.tick, txt]);
  if (T.length > 3) T.shift();
  bio(S, a, 'goalTurn', txt, ev);
}
// close a goal; quiet: another chronicle line already tells the ending, so only the arc records it
function goalEnd(S, a, x, out, txt, ev, quiet) {
  if (!x || x.end) return;
  x.end = S.tick; x.out = out; x.endTxt = txt;
  if (!ev || !eventById(S, ev)) { const g = S._g.get(a.group); ev = note(S, 'arc', `${a.name}: ${txt}`, a.x, a.y, g ? g.hue : 0, { who: [a.id], gs: g ? [g.id] : [], causes: x.ev ? [x.ev] : undefined }).id; }
  x.endEv = cite(S, ev);
  if (!quiet) bio(S, a, 'goalEnd', txt, ev);
  const k = 'arc_' + x.k + '_' + out; S.stats[k] = (S.stats[k] || 0) + 1;
}
// a life ends (or leaves the island): what was still wanted stays undone
function goalsOnDeath(S, a, why, ev) {
  const away = why === 'emigr' || why === 'move';
  for (const x of a.goals || []) if (!x.end) {
    if (away) {
      goalEnd(S, a, x, 'abandoned', 'уплывает с острова, так и не добившись своего', ev, true);
    } else {
      x.end = S.tick;
      if (ev) x.endEv = cite(S, ev);
      x.out = 'died';
      x.endTxt = 'умирает, так и не добившись своего';
      const key = 'arc_' + x.k + '_died';
      S.stats[key] = (S.stats[key] || 0) + 1;
    }
  }
}
// the event of the line just written about a.leadership (a coup, a succession, a founding): the ending of a road to power
function lastRef(a, kinds, since) { for (let i = (a.bio || []).length - 1; i >= 0 && a.bio[i][0] >= since; i--) if (kinds.includes(a.bio[i][1]) && a.bio[i][3]) return a.bio[i][3]; return null; }
const isLeaderKin = (S, m) => { if (!m) return null; if (m.role === 'leader') return m; for (const pid of [m.father, m.mother]) { const p = pid && S._a.get(pid); if (p && p.role === 'leader') return p; } return null; };

/* --- openings called from where the story turns --- */
// lost an election and did not accept it
function powerLost(S, R, g, W, ev) {
  if (!R || R.ambition < 0.5 || R.age < 20 || R.age > 52) return;
  goalOpen(S, R, 'power', `Проигрывает ${nameCase(W, 'dative')} выборы вождя «${g.name}», но не оставляет надежды на власть`, ev, { g: g.id }, true);
}
// a rival who openly aims at the leader's place
function powerAim(S, ch, L, g) {
  if (goalOf(ch, 'power') || ch.age > 55 || (ch.goals || []).some(y => y.k === 'power' && y.end && S.tick - y.end < 360 * 6)) return;
  const ev = note(S, 'arc', `${ch.name} ${fem(ch, 'метит', 'метит')} на место вождя «${g.name}» ${nameCase(L, 'genitive')}`, ch.x, ch.y, g.hue, { who: [ch.id, L.id], gs: [g.id] }).id;
  goalOpen(S, ch, 'power', `Метит на место вождя «${g.name}» ${nameCase(L, 'genitive')}`, ev, { g: g.id }, true);
  refBond(S, ch, L, ev); refBond(S, L, ch, ev);
}
// a deposed leader who stays wants the seat back
function powerDeposed(S, L, g, ev) { if (L.ambition > 0.45 && L.age < 56) goalOpen(S, L, 'power', `Хочет вернуть себе власть в «${g.name}»`, ev, { g: g.id, back: 1 }); }
// cast out, or left kin behind: wants to come back one day
function returnGoal(S, a, g, L, ev, how) { goalOpen(S, a, 'return', `Хочет вернуться в «${g.name}»`, ev, { g: g.id, gname: g.name, by: L ? L.id : null, byName: L ? L.name : '', how }); }
function kinLeftIn(S, a, g) { return g.members.map(id => S._a.get(id)).find(o => o && o !== a && o.id !== a.spouse && kin(o, a)) || null; }
// lost the family house in a dispute
function houseGoal(S, sib, heir, g, h, owner, ev) { goalOpen(S, sib, 'house', `Затаивает обиду: хочет вернуть себе дом ${nameCase(owner, 'genitive')}`, ev, { h: h.id, g: g.id, heir: heir.id, heirName: heir.name, oname: owner.name }); }

/* --- endings called from where they happen --- */
// a wedding settles a parent's plan for the daughter, one way or the other; eloping always breaks it
function matchWedding(S, f, m, wev, eloped) {
  for (const pid of [f.father, f.mother]) {
    const p = pid && S._a.get(pid), x = p && goalOf(p, 'match', y => y.d === f.id); if (!x) continue;
    const L = isLeaderKin(S, m);
    if (eloped) goalEnd(S, p, x, 'failed', `Дочь ${f.name} бежит с ${nameCase(m, 'instrumental')} против воли родни: о сыне вождя можно забыть`, wev);
    else if (L) goalEnd(S, p, x, 'done', `Выдаёт дочь ${nameCase(f, 'accusative')} за ${nameCase(m, 'accusative')}${L === m ? `, вождя` : `, ${fem(m, 'сына', 'дочь')} вождя ${nameCase(L, 'genitive')}`}`, wev);
    else { goalEnd(S, p, x, 'failed', `Дочь ${f.name} выходит за ${nameCase(m, 'accusative')}, а не за сына вождя`, wev); bump(p, m, -0.05); }
  }
}
// in the marriage choice: a daughter whose parent wants a leader's son for her; returns the extra pull toward m
function matchPull(S, f, m) {
  for (const pid of [f.father, f.mother]) { const p = pid && S._a.get(pid); if (p && goalOf(p, 'match', y => y.d === f.id)) return isLeaderKin(S, m) ? 0.9 : -0.2; }
  return 0;
}
// a house whose owner is gone: the one who lost it in the dispute may take it back over the dead heir's family
function houseClaimant(S, g, h) {
  for (const id of g.members) { const a = S._a.get(id); if (a && goalOf(a, 'house', x => x.h === h.id)) return a; }
  return null;
}
function houseSettled(S, g, h, prevOwner, next, claimed, deathEv) {
  const x = next && goalOf(next, 'house', y => y.h === h.id);
  if (x) {
    const liveHeir = S._a.get(x.heir);
    const heirDead = !liveHeir;
    const heir = liveHeir || S.legends.find(person => person.id === x.heir);
    const pastHeir = heir ? `дом по суду достался ${nameCase(heir, 'dative')}` : `дом по суду достался другому (${x.heirName})`;
    const ev = claimed ? log(S, 'case', `${next.name} забирает назад спорный дом в «${g.name}»${heirDead ? ` после смерти прежнего владельца` : ''}`, h.x, h.y, g.hue, { why: sent([`${yrs(Math.max(1, Math.round((S.tick - x.t) / 360)))} назад ${pastHeir}`, `${next.name} так и не ${fem(next, 'смирился', 'смирилась')}`, 'семья умершего остаётся без своего крова']), who: [next.id], gs: [g.id], causes: [x.ev, deathEv].filter(Boolean) }).id : deathEv;
    goalEnd(S, next, x, 'done', `Возвращает себе спорный дом`, ev);
    // the claimant's own house goes free: the dead heir's family moves there
    if (claimed) for (const o of livingHouses(g)) if (o !== h && o.owner === next.id) { o.owner = null; o.oname = null; o.emptyT = S.tick; }
    if (claimed) for (const id of g.members) { const o = S._a.get(id); if (o && o !== next && (o.mother === x.heir || o.father === x.heir || o.spouse === x.heir || o.id === x.heir)) bond(S, o, next, 'enemy', `${fem(next, 'отнял', 'отняла')} наш дом`, 0.6, false, ev); }
    return;
  }
  // the heir's line keeps it: whoever hoped to win it back sees it pass on
  for (const id of g.members) {
    const a = S._a.get(id), y = a && goalOf(a, 'house', z => z.h === h.id);
    if (y && prevOwner === y.heir) goalEnd(S, a, y, 'failed', next ? `Спорный дом переходит к ${nameCase(next, 'dative')}, и вернуть его уже не выйдет` : `Спорный дом пустеет, и бороться больше не за что`, deathEv);
  }
}

/* --- every month: goals open from long states, move on and resolve --- */
function goalsMonth(S) {
  const sons = S.agents.filter(m => m.sex === 'm' && !m.spouse && m.age >= 15 && m.age < 35 && isLeaderKin(S, m));
  for (const a of S.agents.slice()) {
    if (!S._a.has(a.id)) continue;
    const g = a.group && S._g.get(a.group);
    // revenge follows the feud the person swore
    const f = a.feud;
    if (f && f.t !== a.feudGoalT) {
      const old = goalOf(a, 'revenge'); if (old) goalEnd(S, a, old, 'abandoned', 'Новая обида заслоняет старую месть');
      a.feudGoalT = f.t;
      if (!f.done) goalOpen(S, a, 'revenge', `Клянётся отомстить за ${feudKin(f)}`, f.ev, { ft: f.t });
    }
    const rv = goalOf(a, 'revenge');
    if (rv) {
      if (f && f.t === rv.ft && f.done) {
        if (f.out === 'done') goalEnd(S, a, rv, 'done', `Месть за ${feudKin(f)} свершилась`, f.endEv, true);
        else if (f.settled) goalEnd(S, a, rv, 'settled', `Берёт виру за ${feudKin(f)} вместо крови`, f.endEv, true);
        else if (f.out === 'faded') goalEnd(S, a, rv, 'failed', `Обидчики из «${f.gname}» сошли со сцены`, null, true);
        else goalEnd(S, a, rv, 'failed', `${f.Lname || 'Обидчик'} умирает раньше, чем ${a.name} ${fem(a, 'успевает', 'успевает')} отомстить`);
      } else if (f && !f.done && (S.tick - f.t > 360 * 25 || a.age > 68)) {
        f.done = S.tick; f.out = 'abandoned';
        goalEnd(S, a, rv, 'abandoned', `${yrs(Math.round((S.tick - f.t) / 360))} ждёт мести за ${feudKin(f)} и наконец отпускает обиду`);
      }
    }
    // power: reached by a coup, a succession, a founding or a split; lost to exile; given up with age
    const pw = goalOf(a, 'power');
    if (pw) {
      if (a.role === 'leader' && g && g.members.length >= 3 && S.tick > pw.t) {
        const ev = lastRef(a, ['leader', 'heir', 'coup', 'found', 'schism'], S.tick - 40);
        goalEnd(S, a, pw, 'done', pw.back ? (g.id === pw.g ? `Возвращает себе власть: снова во главе «${g.name}»` : `Снова у власти, теперь во главе «${g.name}»`) : `Добивается своего: во главе «${g.name}»`, ev, !!ev && !pw.back);
      } else if (a.exiled && Object.values(a.exiled).some(t => t > pw.t)) goalEnd(S, a, pw, 'failed', 'Изгнание кладёт конец надеждам на власть');
      else if (a.age > 62 || S.tick - pw.t > 360 * 25) goalEnd(S, a, pw, 'abandoned', 'Стареет и оставляет мечту о власти');
    }
    // return: back home once the one who drove them out is gone
    const rt = goalOf(a, 'return');
    if (rt) returnStep(S, a, rt);
    // a parent's plan for a daughter of marrying age
    if (a.age >= 32 && a.age < 62 && a.ambition > 0.55 && g && g.home && a.role !== 'leader' && sons.length && !goalOf(a, 'match')) {
      const d = S.agents.find(o => o.sex === 'f' && !o.spouse && o.age >= 15 && o.age < 17 && o.group === a.group && (o.father === a.id || o.mother === a.id) && !o.matchSeen);
      if (d) {
        d.matchSeen = 1;
        const kinL = isLeaderKin(S, d);
        if (!kinL && rnd(S) < 0.5) {
          const target = sons.filter(s => s.group === a.group || Math.hypot(s.x - a.x, s.y - a.y) < 320)[0];
          const L = target && isLeaderKin(S, target); // the list is from the start of the month: the parent may have lost power since
          if (target && L) {
            const ev = note(S, 'arc', `${a.name} задумывает выдать дочь ${nameCase(d, 'accusative')} за ${target === L ? `вождя ${nameCase(L, 'accusative')}` : `${nameCase(target, 'accusative')}, сына вождя ${nameCase(L, 'genitive')}`}`, a.x, a.y, g.hue, { who: [a.id, d.id, target.id], gs: [g.id] }).id;
            goalOpen(S, a, 'match', `Задумывает выдать дочь ${nameCase(d, 'accusative')} за сына вождя`, ev, { d: d.id, dName: d.name }, true);
          }
        }
      }
    }
    const mt = goalOf(a, 'match');
    if (mt) { const d = S._a.get(mt.d); if (!d) goalEnd(S, a, mt, 'failed', `Дочь ${mt.dName} умирает незамужней`); else if (d.age > 28) goalEnd(S, a, mt, 'abandoned', `Дочь ${d.name} так и остаётся без мужа`); }
    // the family house: given up when one moves away for good or grows old
    const hs = goalOf(a, 'house');
    if (hs) { const hg = S._g.get(hs.g), h = hg && houseOf(hg, hs.h); if (!h || h.ruined) goalEnd(S, a, hs, 'failed', `Спорный дом разрушен, и спорить больше не о чем`); else if (a.group !== hs.g && !hs.away) hs.away = S.tick; else if (a.group === hs.g) hs.away = 0; if (!hs.end && ((hs.away && S.tick - hs.away > 360 * 4) || a.age > 66)) goalEnd(S, a, hs, 'abandoned', a.group !== hs.g ? `Обживается на новом месте и забывает о спорном доме` : `Стареет и перестаёт спорить за дом`); }
  }
}
// one month on the road home: wait while the one who cast you out rules; then ask the new leader to take you back
function returnStep(S, a, x) {
  const g = S._g.get(x.g);
  if (a.group === x.g) { goalEnd(S, a, x, 'done', `Снова живёт в «${x.gname}»`); return; }
  if (!g || g.dead || !g.home) { goalEnd(S, a, x, 'failed', `«${x.gname}» больше нет: возвращаться некуда`); return; }
  if (a.role === 'leader') { const h = S._g.get(a.group); if (h && h.members.length >= 3) { goalEnd(S, a, x, 'abandoned', `Во главе «${h.name}» больше не думает о возвращении в «${x.gname}»`); return; } }
  if (S.tick - x.t > 360 * 25 || a.age > 70) { goalEnd(S, a, x, 'abandoned', `Так и не возвращается в «${x.gname}»`); return; }
  const wait = x.how === 'exile' ? 360 * 5 : 360 * 2;
  const L = S._a.get(g.leader);
  if (!L || S.tick - x.t < wait || L.id === x.by || S.tick - (x.ask || 0) < 360 * 2 || rnd(S) > 0.12) return;
  if (!reach(S, a.x, a.y, g.home.x, g.home.y)) return;
  x.ask = S.tick;
  const yes = bondW(L, a) > -0.2 && (L.trust[a.id] || 0) > -0.3 && rnd(S) < 0.35 + 0.4 * L.coop + (kinLeftIn(S, a, g) ? 0.15 : 0) - (x.how === 'exile' ? 0.15 : 0);
  if (!yes) {
    x.no = (x.no || 0) + 1;
    const e = note(S, 'exile', `${L.name} не пускает ${nameCase(a, 'accusative')} обратно в «${g.name}»`, a.x, a.y, g.hue, { who: [a.id, L.id], gs: [g.id], causes: x.ev ? [x.ev] : undefined }).id;
    if (x.no >= 2) { goalEnd(S, a, x, 'failed', `${L.name} второй раз не пускает в «${g.name}»: дороги назад нет`, e); bond(S, a, L, 'rival', `не пустил${fem(L, '', 'а')} меня обратно в «${g.name}»`, 0.4, false, e); }
    else goalTurn(S, a, x, `Просится назад в «${g.name}», но ${L.name} ${fem(L, 'отказывает', 'отказывает')}`, e);
    return;
  }
  const by = x.by && S._a.get(x.by), was = x.how === 'exile' ? `${fem(a, 'изгнан', 'изгнана')}` : `${fem(a, 'ушёл', 'ушла')}`;
  if (a.exiledFrom === g.id) a.exiledFrom = null;
  if (a.exiled) delete a.exiled[g.id]; if (a.quit) delete a.quit[g.id];
  const sp = a.spouse && S._a.get(a.spouse), old = a.group;
  join(S, a, g, L.id);
  if (sp && sp.group === old && sp.role !== 'leader' && rnd(S) < 0.7) join(S, sp, g, L.id);
  const kinB = kinLeftIn(S, a, g);
  const why = sent([`${yrs(Math.max(1, Math.round((S.tick - x.t) / 360)))} назад ${a.name} ${was} из «${g.name}»${by ? ` при вожде ${nameCase(by, 'prepositional')}` : x.byName ? ` (вождь тогда — ${x.byName})` : ''}`, by && by.group === g.id ? '' : x.byName ? `${x.byName} ${by ? 'больше не правит' : 'уже нет в живых'}` : '', `${L.name} ${fem(L, 'принимает', 'принимает')} ${fem(a, 'его', 'её')} обратно`, kinB ? `в деревне ${fem(a, 'его', 'её')} ждёт ${kinB.name}` : '']);
  const ev = (x.how === 'exile' ? log : note)(S, 'exile', `${a.name} возвращается в «${g.name}»${x.how === 'exile' ? ', откуда был' + fem(a, '', 'а') + ' изгнан' + fem(a, '', 'а') : ''}`, a.x, a.y, g.hue, { why, who: [a.id, L.id], gs: [g.id], causes: x.ev ? [x.ev] : undefined });
  S.stats.homecomings = (S.stats.homecomings || 0) + 1;
  bio(S, a, 'returned', `Возвращается в «${g.name}»: ${L.name} ${fem(L, 'принимает', 'принимает')} обратно`, ev.id);
  goalEnd(S, a, x, 'done', `Снова живёт в «${g.name}»`, ev.id, true);
}
/* ---------- КМ1.3: what the hero knows, and the register of rights ---------- */
// The world is whole (S); the player sees it through one person. S.hero exists only after a command (SIM.setHero), so a
// world without commands is the world as it was; every hook is behind S.hero or S.rights.
// The hero knows an event: one he took part in (self), one of his own community (home), one he saw nearby (saw), news
// of another community that reached him later (heard), a secret someone told him (told), his own deals (deal).
// Each entry keeps the day he learned it and how. Nothing is ever read from the world that he could not know:
// a secret is known only once its knowers include him, a quiet small deed elsewhere is never known.
const KNOW_SIGHT = 160;          // how far a person sees what happens (world units; a cell is 20)
const KNOW_WALK = 60;            // news walks so far a day between communities
const KNOW_HOW = { self: 'сам участвовал', home: 'случилось в своей общине', saw: 'видел своими глазами', heard: 'дошли вести', told: 'рассказали', deal: 'его договор' };
function setHero(S, id) {
  const a = S._a.get(id);
  if (!a) return { ok: false, why: 'нет такого человека' };
  S.hero = { id, since: S.tick, last: S.evId || 0, ev: {}, far: [] };
  return { ok: true };
}
const knowsEv = (S, id) => !!(S.hero && S.hero.ev[id]);
// what concerns him himself (his deeds, his deals, a secret he was told) he keeps in his own memory; the rest fades with
// the chronicle. His memory is a copy: it never keeps an event in the world's archive, because the archive feeds the
// world's own decisions (precedents, legends), and a hero who only looks must not change the world.
const KNOW_KEEP = new Set(['self', 'told', 'deal']);
function heroLearn(S, H, id, t, how) {
  if (H.ev[id]) return;
  H.ev[id] = [t, how];
  if (KNOW_KEEP.has(how)) { const ev = eventById(S, id); if (ev) (H.mem || (H.mem = {}))[id] = { t: ev.t, type: ev.type, text: ev.text, why: ev.why || '' }; }
}
// the end of every day: what the hero came to know today
function heroDay(S) {
  const H = S.hero, a = S._a.get(H.id);
  if (!a) { if (!H.dead) H.dead = S.tick; return; }
  const g = a.group && S._g.get(a.group);
  for (let id = H.last + 1; id <= (S.evId || 0); id++) {
    const ev = eventById(S, id); if (!ev) continue;
    if (ev.secret) { if (ev.know && ev.know.includes(a.id)) heroLearn(S, H, id, S.tick, (ev.guilty || []).includes(a.id) ? 'self' : 'told'); continue; }
    const how = heroSees(S, a, ev);
    if (how) heroLearn(S, H, id, S.tick, how);
    else if (!ev.quiet && ev.x !== undefined) {
      // news of another community walks to him; a quiet small deed never does
      const from = g && g.home ? g.home : a;
      H.far.push([id, S.tick + 2 + Math.ceil(Math.hypot(ev.x - from.x, ev.y - from.y) / KNOW_WALK)]);
    }
  }
  H.last = S.evId || 0;
  // secrets he was told since: the gossip of the world added him to the knowers
  for (const id of S.secrets || []) { const ev = S.evArch && S.evArch[id]; if (ev && !H.ev[id] && ev.know.includes(a.id)) heroLearn(S, H, id, S.tick, 'told'); }
  // news that has walked far enough; news of an event the chronicle has already dropped never comes
  if (H.far.length) {
    const keep = [];
    for (const f of H.far) {
      if (f[1] > S.tick) { keep.push(f); continue; }
      if (eventById(S, f[0])) heroLearn(S, H, f[0], S.tick, 'heard');
    }
    H.far = keep;
  }
}
function heroSees(S, a, ev) {
  if (ev.deal) { const d = dealById(S, ev.deal); if (d && (d.from === a.id || d.holder === a.id)) return 'deal'; }
  if (ev.who && ev.who.includes(a.id)) return 'self';
  if (a.group && ev.gs && ev.gs.includes(a.group)) return 'home';
  if (ev.x !== undefined && Math.hypot(ev.x - a.x, ev.y - a.y) < KNOW_SIGHT) return 'saw';
  return null;
}
// for the page and the tools: what the hero knows, in words, newest first; ids are left out on purpose,
// so two worlds can be compared by what is known, not by how events were numbered
function heroKnowledge(S, n = 200) {
  const H = S.hero; if (!H) return [];
  const out = [];
  for (const id in H.ev) { const ev = eventById(S, +id) || (H.mem && H.mem[id]); if (!ev) continue; const k = H.ev[id]; out.push({ id: +id, learned: k[0], how: k[1], howWord: KNOW_HOW[k[1]], t: ev.t, type: ev.type, text: ev.text, why: ev.why || '' }); }
  out.sort((x, y) => y.learned - x.learned || y.t - x.t || (x.text < y.text ? -1 : 1));
  return out.slice(0, n);
}
/* ---------- the register of rights: who has a right to what, and the chronicle event it rests on ---------- */
// S.rights = [{ id, who, what, of, amount, since, basis, end, endEv }]. Its basis is never dropped while the right
// stands, even when everyone who saw it has died and the feed has long moved on (see archiveGC).
const RIGHT_WORD = { rent: 'плата зерном за вклад в мельницу', grind: 'право молоть на мельнице соседей' };
function grantRight(S, who, what, of, basis, extra) {
  const R = S.rights || (S.rights = []);
  S.rightId = (S.rightId || 0) + 1;
  const r = Object.assign({ id: S.rightId, who, what, of, since: S.tick, basis: cite(S, basis) }, extra || {});
  R.push(r);
  return r;
}
const rightById = (S, id) => (S.rights || []).find(r => r.id === id) || null;
function endRight(S, r, endEv) { if (!r || r.end !== undefined) return; r.end = S.tick; if (endEv) r.endEv = cite(S, endEv); }
function passRight(S, r, heir) { if (!r) return; (r.was || (r.was = [])).push([r.who, S.tick]); r.who = heir; }
// a person's rights; with { group } a village's (КМ1.6: the right to grind at a neighbour's mill)
function rightsOf(S, id, all) {
  const gid = id && typeof id === 'object' ? id.group : null;
  return (S.rights || []).filter(r => (gid != null ? r.group === gid : r.who === id) && (all || r.end === undefined)).map(r => {
    const g = S._g.get(r.of), b = eventById(S, r.basis);
    return { ...r, word: RIGHT_WORD[r.what] || r.what, ofName: g ? g.name : null, basisText: b ? b.text : null, basisT: b ? b.t : null };
  });
}
/* ---------- the observer (Н2): what matters to the whole island, and the story of the one you follow ---------- */
// Rites and border skirmishes of other people's villages fill the common feed: a harvest feast every few years in every
// village, the wedding of every leader's nephew. They stay in the chronicle, but the common feed shows them only when they
// matter to the island: a leader marries or is buried, blood is shed on the border or two feuding villages clash, or the
// thing happens for the first time in the world. A minor event still shows in the story of anyone it concerns.
const MINOR_CHECK = new Set(['rite', 'border', 'conflict']);
function minorEvent(S, ev) {
  const seen = S.firstSeen || (S.firstSeen = {}), kind = ev.type + ':' + (ev.rite || '');
  if (!seen[kind]) { seen[kind] = ev.id; return false; }
  const g = ev.gs && S._g.get(ev.gs[0]), L = g && g.leader;
  if (ev.type === 'rite') {
    // a leader's funeral: power passes to someone else
    if (ev.rite === 'funeral') return false;
    // a wedding: only the leader's own (the groom and the bride come first in who), not the kin's
    if (ev.rite === 'wedding') return !(L && ev.who && ev.who.slice(0, 2).includes(L));
    // a harvest feast: only a leader's first feast at his own cost in a village of fifteen or more, a show of power
    if (ev.rite === 'feast') {
      const h = ev.host && S._a.get(ev.host);
      if (!h || h.feastEv) return true;
      h.feastEv = ev.id;
      return !g || g.members.length < 15;
    }
    return true;
  }
  if (ev.type === 'border') {
    if (ev.kill || !ev.pair) return !ev.kill;
    const first = S.borderSeen || (S.borderSeen = {});
    if (!first[ev.pair]) { first[ev.pair] = ev.id; return false; }
    return (S.hostility[ev.pair] || 0) < 0.8;
  }
  if (ev.type === 'conflict') return !ev.big;
  return false;
}

// the family of a person: spouse, parents, children and brothers and sisters, the living and the dead
function personOf(S, id) { return S._a.get(id) || (S.legends || []).find(l => l.id === id) || (S.shades && S.shades[id]) || null; }
function familyOf(S, a) {
  const fam = new Map([[a.id, 'self']]);
  const put = (id, rel) => { if (id && !fam.has(id)) fam.set(id, rel); };
  put(a.spouse, 'spouse'); put(a.mother, 'parent'); put(a.father, 'parent');
  const dead = [...(S.legends || []), ...Object.values(S.shades || {})];
  for (const o of [...S.agents, ...dead]) {
    if (o.id === a.id) continue;
    if (o.mother === a.id || o.father === a.id) put(o.id, 'child');
    else if ((a.mother && o.mother === a.mother) || (a.father && o.father === a.father)) put(o.id, 'sibling');
  }
  return fam;
}
const linIdOf = (S, id) => { const o = S._a.get(id); return o ? o.lin : (S.shades && S.shades[id] && S.shades[id].linId) || null; };
// why an event belongs to someone's story: 'self', 'family', 'line' (another member of the lineage) or 'village'
function storyWhy(S, ev, a, fam, lin) {
  const ids = [...(ev.who || []), ...(ev.author ? [ev.author] : []), ...(ev.against || [])];
  let line = false;
  for (const id of ids) {
    if (id === a.id) return 'self';
    if (fam.has(id)) return 'family';
    if (lin && !line && linIdOf(S, id) === lin) line = true;
  }
  if (line) return 'line';
  if (!ev.quiet && !ev.minor && a.group && ev.gs && ev.gs.includes(a.group)) return 'village';
  return null;
}
// the story of one person: their events, their family's, their lineage's and the main events of their village, newest
// first, from the feed and the archive. Returns [{ ev, why }]
function storyOf(S, id, limit = 80) {
  const a = personOf(S, id); if (!a) return [];
  const fam = familyOf(S, a), lin = a.lin || a.linId || null, out = [], seen = new Set();
  const take = ev => { if (seen.has(ev.id)) return; seen.add(ev.id); const why = storyWhy(S, ev, a, fam, lin); if (why) out.push({ ev, why, rel: why === 'family' ? relOf(ev, fam) : undefined }); };
  for (const ev of S.events) take(ev);
  for (const k in S.evArch || {}) take(S.evArch[k]);
  out.sort((x, y) => y.ev.id - x.ev.id);
  return out.slice(0, limit);
}
// the closest relative among the participants: spouse, then children, parents, brothers and sisters; [relation, id]
const REL_RANK = { spouse: 0, child: 1, parent: 2, sibling: 3 };
function relOf(ev, fam) {
  let best = null;
  for (const id of [...(ev.who || []), ...(ev.author ? [ev.author] : []), ...(ev.against || [])]) { const r = fam.get(id); if (r && r !== 'self' && (!best || REL_RANK[r] < REL_RANK[best[0]])) best = [r, id]; }
  return best || undefined;
}

/* ---------- how a village became what it is (Н3) ---------- */
// The village keeps its own chronicle: the ids of its turning points (laws, regime changes, coups, successions, splits,
// conquests, hungry winters, a leader's share) and once a year a short line of figures: people, the ruler and his line,
// the leader's share, who holds the fields by lineage, the regime. The archive keeps the marked events, so the history page
// can open a law from sixty years ago and its causes.
const VILLAGE_TURNS = new Set(['regime', 'law', 'land', 'gov', 'debt', 'coup', 'succession', 'schism', 'exodus', 'conquest', 'revolt', 'famine', 'tyranny', 'tax', 'reform', 'found', 'colony', 'merge', 'state', 'battle', 'abandon', 'crisis', 'faith', 'money', 'plan']);
const VILLAGE_TURNS_MAX = 160;
// the village is the first in gs; a second village keeps only a war, a conquest, a merger or a vassal state
const VILLAGE_TURNS_BOTH = new Set(['battle', 'conquest', 'state', 'merge', 'revolt']);
function histMark(S, ev) {
  if (!VILLAGE_TURNS.has(ev.type) || !ev.gs || !S._g) return;
  let marked = false;
  ev.gs.forEach((id, i) => {
    if (i > 0 && !VILLAGE_TURNS_BOTH.has(ev.type)) return;
    const g = S._g.get(id); if (!g) return;
    const h = g.hev || (g.hev = []); if (h[h.length - 1] !== ev.id) h.push(ev.id); if (h.length > VILLAGE_TURNS_MAX) h.shift();
    marked = true;
  });
  // the village's own chronicle cites the event: it stays in the archive after it leaves the feed
  if (marked) (S.evArch || (S.evArch = {}))[ev.id] = ev;
}
// once a year: [year, people, ruler's name, ruler's line (genitive: «из Фааричей»), hereditary?, leader's share %, regime, rule, land, fields, holdings]
// holdings: [[line name, fields], ...] for private land, the three largest lines
function villageYear(S, g) {
  if (!g.home) return;
  const L = S._a.get(g.leader), by = {};
  if (g.land === 'private') for (const f of g.fields) { const o = f.owner && S._a.get(f.owner); const k = o && o.lin ? clanName(S, o.lin) : f.owner ? '?' : '—'; by[k] = (by[k] || 0) + 1; }
  const hold = Object.entries(by).filter(([k]) => k !== '—').sort((a, b) => b[1] - a[1]).slice(0, 3);
  (g.vrows || (g.vrows = [])).push([Math.floor(S.tick / 360), g.members.length, L ? L.name : '', L && L.lin ? clanName(S, L.lin, true) : '', g.dynasty ? 1 : 0, Math.round(g.take * 100), g.rtype || '', g.gov || '', g.land || 'common', g.fields.length, hold]);
}
// the history page of a village: its yearly lines and its turning points, oldest first, each with what caused it
function villageHistory(S, gid) {
  const g = S._g.get(gid); if (!g) return null;
  const turns = (g.hev || []).map(id => eventById(S, id)).filter(Boolean).sort((a, b) => a.id - b.id);
  // К1: what the village remembers, how strongly, who still saw it, what holds it; what it has forgotten
  const memories = (g.mem || []).slice().sort((a, b) => b.w - a.w).map(m => Object.assign({}, m, { living: witnesses(S, m), placeName: (placeById(S, m.place) || {}).name, memorial: g.memDay === m.id }));
  const forgotten = (g.memGone || []).map(m => Object.assign({}, m, { placeName: (placeById(S, m.place) || {}).name }));
  // К2: legends, each with the other villages' tellings of the same event
  const myths = (g.myths || []).map(y => Object.assign({}, y, { others: S.groups.filter(o => o !== g).flatMap(o => (o.myths || []).filter(x => x.ev === y.ev || (x.merged || []).some(e => e[0] === y.ev)).map(x => ({ village: o.name, text: x.text }))) }));
  return { id: g.id, name: g.name, founded: g.founded, founder: g.founder, rtype: g.rtype, rows: g.vrows || [], turns, memories, forgotten, myths };
}

/* ---------- the household (Н4): what the regime means at the level of one family ---------- */
// Five questions that tell regimes apart in daily life: whose field the family works, who takes a part of its harvest,
// who settles its disputes, whom it owes and who owes it, whose house it lives in. Everything is read from the world as it
// is: the field split (60-step.js), the leader's share and the tribute (61-monthly.js, 42-war.js), patrons and loans
// (61-monthly.js, 44-institutions.js), customs and the judge (55-customs.js), houses (54-households.js).
function householdView(S, id) {
  const a = S._a.get(id); if (!a) return null;
  const g = a.group && S._g.get(a.group), L = g && S._a.get(g.leader);
  const hm = housemates(S, a), people = hm ? [a, ...hm.with] : [a, ...(a.spouse && S._a.get(a.spouse) ? [S._a.get(a.spouse)] : [])];
  const inHouse = new Set(people.map(p => p.id));
  const herd = Math.round(people.reduce((s, p) => s + (p.herd || 0), 0)); // Б2: the household's cattle
  const animals = Object.fromEntries(STOCK_KINDS.map(k => [k, people.reduce((sum, p) => sum + (p.livestock?.[k] || 0), 0)]));
  const house = hm ? { herd, animals: { goat: herd, ...animals }, owner: hm.owner ? hm.owner.name : null, ownerId: hm.owner ? hm.owner.id : null, earth: !!hm.house.earth, built: hm.house.built, kids: hm.kids, ownHouse: !!(hm.owner && inHouse.has(hm.owner.id)), yard: yardView(S, g, hm.house) } : null;
  // whose field each worker of the house works, and how the harvest is split
  const work = people.filter(p => p.age >= 15).map(p => {
    const row = { id: p.id, name: p.name, job: p.job || null };
    if (p.job !== 'farm' || !g || !g.fields.length) return row;
    const f = g.fields[(p.slot || 0) % g.fields.length], ow = f.owner && S._a.get(f.owner);
    if (g.land !== 'private' || !ow || ow.group !== g.id) row.field = { kind: 'common' };
    else if (ow === p) row.field = { kind: 'own' };
    else if (inHouse.has(ow.id)) row.field = { kind: 'family', owner: ow.name };
    else row.field = { kind: 'hired', owner: ow.name, ownerId: ow.id, line: ow.lin ? clanName(S, ow.lin, true) : null };
    return row;
  });
  const owned = g && g.land === 'private' ? g.fields.filter(f => inHouse.has(f.owner)).length : 0;
  // who takes a part: the leader, a landlord, an overlord, a patron, a creditor
  const take = [];
  if (g && L) take.push(inHouse.has(L.id) ? { kind: 'leaderHouse', share: g.take } : { kind: 'leader', name: L.name, nid: L.id, share: g.take });
  for (const r of work) if (r.field && r.field.kind === 'hired') take.push({ kind: 'landlord', name: r.field.owner, nid: r.field.ownerId, worker: r.name });
  const lord = g && g.lord && S._g.get(g.lord);
  if (lord) take.push({ kind: 'tribute', name: lord.name, rate: Math.round(Math.min(g.tribRate || 0.02, 0.02) * 12 * 100) });
  for (const p of people) {
    const pt = p.patron && S._a.get(p.patron);
    if (pt && L && pt.id === L.id && !inHouse.has(pt.id)) take.push({ kind: 'retainer', name: p.name, patron: pt.name, nid: pt.id });
    else if (pt && !inHouse.has(pt.id)) take.push({ kind: 'client', name: p.name, patron: pt.name, nid: pt.id });
  }
  // debts both ways
  const owes = people.filter(p => p.debt > 0.5 && p.cred && !inHouse.has(p.cred)).map(p => { const c = S._a.get(p.cred); return { name: p.name, to: c ? c.name : '?', nid: c ? c.id : null, amount: Math.round(p.debt), rate: Math.round((p.rate || 0) * 100), bond: !!p.bond }; });
  const owed = S.agents.filter(o => o.debt > 0.5 && inHouse.has(o.cred) && !inHouse.has(o.id)).map(o => ({ name: o.name, to: (S._a.get(o.cred) || {}).name, amount: Math.round(o.debt), bond: !!o.bond }));
  const obliged = [];
  for (const p of people) for (const oid in p.bonds || {}) { const b = p.bonds[oid]; const o = S._a.get(+oid); if (b[0] === 'debt' && o && !inHouse.has(o.id)) obliged.push({ name: p.name, to: o.name, nid: o.id, why: b[3], ev: b[5] }); }
  // who settles a dispute: a custom, the assembly or the leader; in a blood feud the old people talk for blood money
  const customs = Object.entries((g && g.customs) || {}).map(([k, o]) => ({ kind: k, outcome: o, ev: g.customEv && g.customEv[k] }));
  const court = g ? { by: g.gov === 'assembly' ? 'assembly' : 'leader', leader: L ? L.name : null, nid: L ? L.id : null, customs, elders: g.members.filter(id => { const m = S._a.get(id); return m && m.age > 55; }).length } : null;
  return { name: a.name, village: g ? g.name : null, people: people.map(p => ({ id: p.id, name: p.name, age: Math.floor(p.age), sex: p.sex })), house, work, owned, fields: g ? g.fields.length : 0, land: g ? g.land || 'common' : null, take, owes, owed, obliged: obliged.slice(0, 4), court };
}
/* ---------- КМ1.2: player intentions at the day boundary ---------- */
const preparedDayEnds = new WeakMap();

function savedIntent(S, id) {
  const results = S.intentResults;
  return results && Object.hasOwn(results, id) ? results[id] : null;
}

function dayIntentView(S, id) {
  const result = savedIntent(S, id);
  if (result) return { ...result, result: { ...result.result } };
  const draft = S.dayIntents?.find(intent => intent.id === id);
  return draft ? { ...draft, ...(draft.offer && { offer: { ...draft.offer, ...(draft.offer.partner && { partner: { ...draft.offer.partner } }) } }) } : null;
}

function stageDayIntent(S, command, cancelled) {
  const { id, day, revision } = command ?? {};
  if (typeof id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,79}$/.test(id)) return null;
  if (savedIntent(S, id)) return dayIntentView(S, id);
  if (day !== S.tick || !Number.isSafeInteger(revision) || revision < 1) return null;
  const index = S.dayIntents?.findIndex(intent => intent.id === id) ?? -1;
  if (index >= 0 && S.dayIntents[index].revision >= revision) return dayIntentView(S, id);

  const draft = { id, day, revision, status: cancelled ? 'cancelled' : 'draft' };
  if (!cancelled) {
    if (command.kind !== 'mill' || !command.offer) return null;
    const { from, to, grain = 0, days = 0, rent, years, until, partner } = command.offer;
    if (![from, to].every(value => Number.isSafeInteger(value) && value > 0) ||
        ![grain, days, rent, years].every(Number.isFinite) ||
        (until !== undefined && !Number.isSafeInteger(until))) return null;
    // КМ1.6: a neighbouring village's share in the mill
    let share;
    if (partner !== undefined) {
      const { group, wood = 0, grain: pg = 0 } = partner || {};
      if (!Number.isSafeInteger(group) || group <= 0 || ![wood, pg].every(Number.isFinite)) return null;
      share = { group, wood, grain: pg };
    }
    draft.offer = { kind: 'mill', from, to, grain, days, rent, years, ...(until !== undefined && { until }), ...(share && { partner: share }) };
  }
  if (index >= 0) S.dayIntents[index] = draft;
  else (S.dayIntents ||= []).push(draft);
  return dayIntentView(S, id);
}

function queueDayIntent(S, command) { return stageDayIntent(S, command, false); }
function cancelDayIntent(S, command) { return stageDayIntent(S, command, true); }

function applyDayIntents(S) {
  const drafts = S.dayIntents.slice().sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  for (const { id, day, revision, status, offer } of drafts) {
    if (status !== 'draft' || day !== S.tick - 1 || savedIntent(S, id)) continue;
    const result = propose(S, offer);
    (S.intentResults ||= Object.create(null))[id] = {
      id, day, revision, status: result.ok ? 'submitted' : 'rejected', result
    };
  }
  delete S.dayIntents;
}

function advanceDay(S, plans) {
  step(S, plans);
  if (S.dayIntents) applyDayIntents(S);
}

function commitPreparedDay(S, end) {
  const prepared = preparedDayEnds.get(S);
  if (!prepared || prepared.end !== end || end.tick !== S.tick + 1 ||
      prepared.params !== JSON.stringify(S.params)) return null;
  preparedDayEnds.delete(S);
  // A draft may have arrived or changed since the copy was made in prepareDay.
  if (S.dayIntents) {
    end.dayIntents = S.dayIntents;
    applyDayIntents(end);
  } else if (end.dayIntents) delete end.dayIntents;
  return end;
}
/* ---------- lineages: a line from a founder, its head, and how lines take sides (П1, see docs/POLITICS.md) ---------- */
// a.lin: the lineage, the id of its founder (whoever landed or came from outside); children take the father's line,
// or the mother's when the father is unknown. S.lins[id] = { n: founder's name, t: tick }.
// The name follows old clan names: Ардар → Ардаричи (genitive Ардаричей). Sahlins 1963, Kirch 1984: rank and office
// run in lines; power held by one line for several leaders becomes hereditary.
function newLin(S, a) { a.lin = a.id; (S.lins || (S.lins = {}))[a.id] = { n: a.name, t: S.tick }; return a.lin; }
// a saved world from before lineages: whoever has none starts a line of their own (their children will follow it)
function linOf(S, a) { if (!a) return null; if (!a.lin) { const fa = a.father && S._a.get(a.father), mo = a.mother && S._a.get(a.mother); const p = (fa && fa.lin) || (mo && mo.lin); if (p) a.lin = p; else newLin(S, a); } return a.lin; }
function clanName(S, lin, gen) {
  const f = (S.lins && S.lins[lin] && S.lins[lin].n) || '?';
  const base = /[аяоеиыуюэ]$/.test(f) ? f.slice(0, -1) : f;
  return base + (gen ? 'ичей' : 'ичи');
}
// adults of a line in a village, its share of the village, and its head: the eldest man, else the eldest adult
function linMembers(S, g, lin) { const out = []; for (const id of g.members) { const m = S._a.get(id); if (m && m.age >= 15 && linOf(S, m) === lin) out.push(m); } return out; }
function linShare(S, g, lin) { let n = 0, k = 0; for (const id of g.members) { const m = S._a.get(id); if (!m || m.age < 15) continue; n++; if (linOf(S, m) === lin) k++; } return n ? k / n : 0; }
function linHead(S, g, lin) {
  const ms = linMembers(S, g, lin).filter(m => m.age >= 25); if (!ms.length) return null;
  const men = ms.filter(m => m.sex === 'm');
  return (men.length ? men : ms).sort((a, b) => b.age - a.age)[0];
}
// the sides people take, by line: [[lin, count], ...] largest first
function sidesOf(S, people) { const c = new Map(); for (const p of people) { const l = linOf(S, p); c.set(l, (c.get(l) || 0) + 1); } return [...c.entries()].sort((a, b) => b[1] - a[1]); }
// «Ардаричи (5) и Миличи (3)»: the lines with two or more on that side; the rest as a count
function sidesTxt(S, people, max = 2) {
  const s = sidesOf(S, people), big = s.filter(x => x[1] >= 2).slice(0, max);
  if (!big.length) return people.length <= 3 ? people.map(p => p.name).join(', ') : `${people.length} ${pl(people.length, 'человек', 'человека', 'человек')} из разных родов`;
  const rest = people.length - big.reduce((t, x) => t + x[1], 0);
  return big.map(([l, n]) => `${clanName(S, l)} (${n})`).join(' и ') + (rest > 0 ? `, ещё ${rest} из других родов` : '');
}
// how a voter leans to a candidate for being of the same line, or of the spouse's line
function linPull(S, m, c) {
  const l = linOf(S, c); if (linOf(S, m) === l) return 0.3;
  const sp = m.spouse && S._a.get(m.spouse); return sp && linOf(S, sp) === l ? 0.15 : 0;
}
// after a leader is chosen: count how long the office has stayed in one line; when it stays for a second leader running
// and the line is a real force in the village, the office becomes hereditary in that line (the big man's line turns chiefly)
function linSuccession(S, g, W, old, ev) {
  const same = old && linOf(S, old) === linOf(S, W), prev = old && g.linId === linOf(S, old) ? (g.linN || 1) : 1;
  g.linN = same ? prev + 1 : 1; g.linId = linOf(S, W);
  if (g.dynasty || g.gov === 'assembly' || g.linN < 2 || g.members.length < 6) return;
  const share = linShare(S, g, g.linId);
  const son = old && (W.father === old.id || W.mother === old.id);
  const mound = ancestorMound(S, g, g.linId) || mythAncestor(S, g, g.linId) || cultLine(S, g, g.linId);
  if (!(linStrong(S, g, g.linId) || son || mound) || rnd(S) > 0.5) return;
  g.dynasty = true; g.dynName = clanName(S, g.linId, true); g.dynLin = g.linId; g.dynGen = 1; if (g.gov !== 'assembly') g.gov = 'monarch';
  S.stats.linDynasty = (S.stats.linDynasty || 0) + 1;
  if (!g.home) return;
  const rivals = rivalHeads(S, g, g.dynLin);
  enact(S, g, { kind: 'hered', author: W, backers: linMembers(S, g, g.dynLin), against: rivals, cause: ev || null, propose: 'за наследование стоит', extra: { sides: 1 },
    text: `Власть в «${g.name}» закрепляется за родом ${g.dynName}: ${W.name} — ${g.linN}-й вождь из этого рода подряд`,
    authorLine: `Власть закрепляется за родом ${g.dynName}: после ${fem(W, 'него', 'неё')} она перейдёт по наследству`, lostLine: p => `Род ${clanName(S, linOf(S, p), true)} теряет надежду на власть в «${g.name}»: она закреплена за ${g.dynName}`, grudge: 'власть закреплена за чужим родом',
    why: [son ? `${W.name} — ${fem(W, 'сын', 'дочь')} ${nameCase(old, 'genitive')}, и деревня выбрала ${fem(W, 'его', 'её')} вслед за ${fem(old, 'отцом', 'матерью')}` : `${old.name} и ${W.name} — оба из рода ${g.dynName}`, g.linId === g.foundLin ? `это род первопоселенцев, основавших «${g.name}»: ${P0(share)} взрослых деревни` : `род — ${P0(share)} взрослых деревни, и за его главой идут`, 'теперь вождя не выбирают: после него власть перейдёт к его детям, а нет детей — к старшему в роду'] });
}
// a line can hold the office by right when it is a fifth of the village, or a tenth if it is the line of the first-comers
// who founded the village (precedence in Austronesian societies: Fox & Sather 1996, Vischer 2009)
function linStrong(S, g, lin) { const s = linShare(S, g, lin); return s >= 0.2 || (lin === g.foundLin && s >= 0.1); }
// the heir under hereditary rule: a grown child first, else the eldest grown member of the ruling line in the village
function linHeir(S, g, old) {
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean);
  const kids = mem.filter(m => (m.father === old.id || m.mother === old.id || m.parent === old.id) && m.age >= 15).sort((a, b) => b.age - a.age);
  if (kids.length) return { W: kids[0], how: 'child' };
  const lin = g.dynLin || linOf(S, old);
  const line = mem.filter(m => m !== old && m.age >= 18 && linOf(S, m) === lin).sort((a, b) => b.age - a.age);
  return line.length ? { W: line[0], how: 'line' } : null;
}
function step(S, plans) {
  S.tick++;
  S.minute = 0;
  advanceWeather(S);
  if (!S.wear) navInit(S);
  if (!S.springs) springsInit(S);
  const day = S.tick % 360, season = seasonOf(S.tick, S.climate);
  const frozen = S.climate === 'north' ? day >= 352 || day < 106 : day >= 12 && day < 78;
  const passage = riverPassage(S.tick, S.climate, frozen);
  if (S.riverPassage !== passage) { S.riverPassage = passage; S.navV++; }
  S.frozen = frozen;
  if (S.deals) dealsMorning(S); // КМ1.1: offers made yesterday are answered at the day boundary
  if (day === HARVEST_START || day === HARVEST_END)
    for (const g of S.groups) if (g.home && !g.dead && g.fields.length) jobs(S, g, false);
  const P = S.params;
  const reg = 0.38 * (1.25 - P.scarcity) * (S.tick < S.drought ? 0.3 : 1) * (season === 0 ? 0.45 : 1.15);
  const regF = 0.38 * (1.25 - P.scarcity) * 1.9;
  const regLand = reg * 1.25;
  for (const n of S.nodes) n.amt = Math.min(n.cap, n.amt + (n.kind === 'fish' ? regF : regLand));
  for (const g of S.groups) {
    if (g.home) { g.cx = g.home.x; g.cy = g.home.y; continue; }
    let sx = 0, sy = 0;
    for (const id of g.members) { const m = S._agentsById[id]; sx += m.x; sy += m.y; }
    g.cx = sx / g.members.length; g.cy = sy / g.members.length;
  }
  const light = daylightHours(S.tick);
  const traders = S._movingTraders || (S._movingTraders = []);
  traders.length = 0;
  const fishing = move(S, plans, light, season, traders);
  deliver(S);
  caravans(S, traders);
  wars(S);
  if (S.tick % 6 === 0) patrol(S);
  produce(S, fishing, light, season);
  lifecycle(S, season);
  births(S);
  if (S.tick % 30 === 0) { trailsMonth(S); monthly(S); }
  monthDays(S);
  campDay(S);
  pilgrimDay(S);
  if (day >= 200 && day < 260) pilgrimages(S);
  inflow(S);
  resolveBeerDeaths(S);
  if (S.deals) dealsEvening(S); // КМ1.1: a day of the mill's work, deadlines
  if (S.hero) heroDay(S); // КМ1.3: what the hero came to know today
}

function nodeOf(S, id) {
  if (!S._nodesById) S._nodesById = new Map(S.nodes.map(node => [node.id, node]));
  return S._nodesById.get(id) || null;
}

function moveDistance(dx, dy) {
  const x = Math.abs(dx), y = Math.abs(dy);
  if (!x && !y) return 0;
  // Use the same normalized two-term sum as hypot, without its generic argument loop.
  const max = x >= y ? x : y, ratio = (x >= y ? y : x) / max;
  return Math.sqrt(1 + ratio * ratio) * max;
}

function move(S, plans, light, season, traders) {
  const A = S.agents, tick = S.tick;
  const fordRisk = S.riverPassage === 'ice' ? 0.0004 : 0.00025;
  const guardPost = Math.floor(tick / 160), guardWall = Math.floor(tick / 120);
  const winter = season === 0;
  const costs = navigationCosts(S), homes = S._groupsById;
  const fishing = planRiverFishing(S, light), sea = planSeaFishing(S, light, plans);
  for (let i = 0; i < A.length; i++) {
    const a = A[i], car = a.car, voyage = sea?.byPerson.get(a.id);
    if (car) traders.push(a);
    if (voyage) {
      const { route } = voyage;
      a.x = voyage.voyage.launch.x; a.y = voyage.voyage.launch.y;
      a._travel = null; a._workBlocked = true;
      a.commute = Math.ceil(route.length / WALK_SPEED) + Math.ceil(route.length / LOAD_SPEED);
      if (route.length && (S.tick + a.id) % 3 === 0) leaveTracks(S, a, route, route.length, false, 3, 5, 2);
      continue;
    }
    let tx, ty, restAtHome = false, assignedHouse;
    const gH = a.group && homes[a.group];
    const wp = a.war ? warTarget(S, a) : null;
    const cp = !wp && car ? carTarget(S, a) : null;
    const escape = a.escape && nodeOf(S, gH?.target);
    const outing = fishing?.get(a.id);
    if (outing) { tx = outing.spot.x; ty = outing.spot.y; }
    else if (wp) { tx = wp.x + ((a.id * 7) % 15 - 7); ty = wp.y + ((a.id * 11) % 15 - 7); }
    else if (cp) { tx = cp.x + ((a.id * 7) % 9 - 4); ty = cp.y + ((a.id * 11) % 9 - 4); }
    else if (a.relocation && gH?.home) { tx = gH.home.x; ty = gH.home.y; }
    else if (escape) { tx = escape.x; ty = escape.y; }
    else if (a.pilgrim && gH?.home) { tx = a.pilgrim.back ? gH.home.x : a.pilgrim.x; ty = a.pilgrim.back ? gH.home.y : a.pilgrim.y; } // В2: the walk to a holy place and back
    else if (gH && gH.home) {
      const g = gH, j = ((a.id * 37) % 13) - 6, j2 = ((a.id * 53) % 11) - 5;
      let p = null;
      if (a.haul && a.load) p = storeOf(g, a.lk);
      else if (a.job === 'farm' && g.fields.length) {
        if (winter && a.role !== 'leader' && !(a.rite && tick < a.rite.until)) restAtHome = true;
        p = g.fields[(a.slot || 0) % g.fields.length];
      }
      else if (a.job === 'wood') {
        const cell = forestTarget(S, g, a.firewood);
        if (cell != null) p = cellCenter(cell);
      }
      else if (a.job === 'build' && g.site) {
        if (!buildAllowed(S, g, g.site, constructionSeason(S, g))) restAtHome = true;
        p = siteTarget(g, a);
      }
      else if (a.job === 'stone' && g.stoneCell !== null) p = { x: (g.stoneCell % 50) * 20 + 10, y: Math.floor(g.stoneCell / 50) * 20 + 10 };
      else if (a.job === 'craft') p = g.workshop || g.home;
      else if (a.job === 'pray' && g.shrine) p = g.shrine;
      else if (a.job === 'fish') { assignedHouse = houseOf(g, a.house); p = assignedHouse || g.home; }
      else if (a.job === 'herd') p = herdTarget(S, g, a);
      else if (a.job === 'hay') {
        p = hayTarget(S, g, a);
        if (!p) { a.job = 'gather'; p = nodeOf(S, g.target); }
      }
      else if (a.job === 'water' && g.wsrc) {
        const source = wellForCarrier(S, g, a), target = a.wc ? g.home : source;
        if (within(a.x - target.x, a.y - target.y, 14)) a.wc = !a.wc;
        p = a.wc ? g.home : source;
      }
      else if (a.job === 'guard') {
        const bc = g.bcells || [];
        if (bc.length && a.id % 3 !== 0) { const c = bc[(a.id * 7 + guardPost) % bc.length]; p = { x: (c % 50) * 20 + 10, y: Math.floor(c / 50) * 20 + 10 }; }
        else if (g.fortifications?.length) {
          const wall = g.fortifications[(a.id + guardWall) % g.fortifications.length];
          const { a: from, b: to } = wall.segments[a.id % wall.segments.length];
          const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
          // Ф7: a guard of the ring stands a few steps inside it, toward the middle of the village
          if (wall.ring) { const d = Math.hypot(g.home.x - mx, g.home.y - my) || 1; p = { x: mx + (g.home.x - mx) / d * 5, y: my + (g.home.y - my) / d * 5 }; }
          else p = { x: mx - (wall.facing?.x || 0) * 5, y: my - (wall.facing?.y || 0) * 5 };
        } else { const ang = a.id * 1.7 + tick / 140; p = { x: g.home.x + Math.cos(ang) * 34, y: g.home.y + Math.sin(ang) * 34 }; }
      }
      else if (a.job === 'gather') p = nodeOf(S, g.target);
      else if (a.job === 'home') p = assignedHouse = houseOf(g, a.house);
      else if (g.craftOrders?.[a.job]) p = craftTarget(S, g, a.job);
      if (!p || a.role === 'leader' || a.job === 'lead') { const ang = a.id * 2.39996, r = a.role === 'leader' ? 4 : 10 + (a.id % 4) * 6; p = { x: g.home.x + Math.cos(ang) * r, y: g.home.y + Math.sin(ang) * r }; }
      if (a.rite && tick < a.rite.until) { p = a.rite; restAtHome = false; }
      const spread = a.job === 'gather' ? 3 : a.job === 'build' ? 0.45 : 1.2;
      tx = p.x + j * spread; ty = p.y + j2 * spread;
      if (a.job === 'home' || !costs[cellAt(tx, ty)]) { tx = p.x; ty = p.y; }
    } else if (a.group && a.scout && homes[a.group].camp) {
      // С3: a scout walks to the place he is to look at, looks around, and walks back to the camp
      const C = homes[a.group].camp; tx = a.scout.back ? C.x : a.scout.x; ty = a.scout.back ? C.y : a.scout.y;
    } else if (a.group) {
      const g = homes[a.group];
      if (a.role === 'leader' && g.camp) { tx = g.camp.x + Math.sin(tick / 47 + a.id) * 8; ty = g.camp.y + Math.cos(tick / 53 + a.id) * 8; }
      else if (a.role === 'leader') {
        const n = nodeOf(S, g.target);
        const ga = g.id * 2.39996;
        tx = n ? n.x + Math.cos(ga) * 40 : g.cx; ty = n ? n.y + Math.sin(ga) * 40 : g.cy;
        tx += Math.sin(tick / 47 + a.id) * 12; ty += Math.cos(tick / 53 + a.id) * 12;
      } else {
        const b = S._agentsById[a.boss] || S._agentsById[g.leader];
        const ang = (a.id * 2.39996) % (Math.PI * 2) + Math.sin(tick / 90 + a.id) * 0.4;
        const r = 26 + (a.id % 3) * 9;
        tx = b.x + Math.cos(ang) * r; ty = b.y + Math.sin(ang) * r;
      }
    } else {
      let n = nodeOf(S, a.tnode);
      if (!n || n.amt < 4 || (tick + a.id) % 90 === 0) {
        let bv = -1;
        for (const q of S.nodes) { const v = (q.amt + 2) / (1 + Math.hypot(q.x - a.x, q.y - a.y) / 110) * (0.7 + rnd(S) * 0.6) * (S.own && S.own[cellAt(q.x, q.y)] ? 0.4 : 1); if (v > bv) { bv = v; n = q; } }
        a.tnode = n ? n.id : null;
      }
      tx = n ? n.x + Math.cos(a.id) * 22 : a.x; ty = n ? n.y + Math.sin(a.id) * 22 : a.y;
    }
    if (!costs[cellAt(a.x, a.y)]) toLand(S, a);
    tx = clamp(tx, 6, 994);
    ty = clamp(ty, 6, 994);
    if (!costs[cellAt(tx, ty)] && (wp || cp)) { tx = (wp || cp).x; ty = (wp || cp).y; }
    const trip = wp ? 'war' : cp ? 'caravan' : a.scout ? 'scout' : a.pilgrim && gH?.home ? 'pilgrim' : a.relocation && gH?.home ? 'relocation' : escape ? 'escape' : null;
    const home = !trip && gH?.home ? (a.job === 'herd' && shepherdCamp(S, gH)) || (assignedHouse === undefined ? houseOf(gH, a.house) : assignedHouse) : null;
    const shelter = !trip && gH?.home && roofOf(gH, a, home);
    // Seasonal pauses apply to travel as well as work at the destination.
    const resting = restAtHome && !!shelter;
    planMovement(S, a, resting ? shelter.x : tx, resting ? shelter.y : ty,
      trip, shelter, home, light, fordRisk, plans, outing, resting);
  }
  if (S._drown?.length) {
    for (const death of S._drown) drown(S, death);
    S._drown.length = 0;
  }
  settleSeaFishing(S, sea);
  meet(S, S.agents);
  return fishing;
}

function meet(S, agents) {
  const order = S._meetingOrder || (S._meetingOrder = []);
  if (S._meetingAgents !== agents || order.length !== agents.length) {
    S._meetingAgents = agents;
    order.length = agents.length;
    for (let i = 0; i < agents.length; i++) {
      const person = agents[i];
      order[i] = { person, id: person.id, x: person.x, y: person.y };
    }
  } else for (const record of order) {
    record.x = record.person.x;
    record.y = record.person.y;
  }
  order.sort((a, b) => a.x - b.x || a.id - b.id);

  let positions = S._meetingPositions;
  if (!positions || positions.x.length < order.length) {
    const capacity = Math.max(64, order.length * 2);
    positions = S._meetingPositions = { x: new Float64Array(capacity), y: new Float64Array(capacity) };
  }
  const { x, y } = positions, count = order.length;
  for (let i = 0; i < count; i++) {
    x[i] = order[i].x;
    y[i] = order[i].y;
  }
  // Keep the original x/id traversal and hand the random state back to
  // interact(), which can itself draw random numbers.
  let state = S.rng;
  for (let i = 0; i < count; i++) {
    const ax = x[i], ay = y[i];
    for (let j = i + 1; j < count; j++) {
      const dx = x[j] - ax;
      if (dx > 55) break;
      const dy = y[j] - ay;
      if (!(dx * dx + dy * dy < 3025)) continue;
      state = (state + RNG_STEP) | 0;
      if (randomAt(state) >= 0.02) continue;
      S.rng = state;
      interact(S, order[i].person, order[j].person);
      state = S.rng;
    }
  }
  S.rng = state;
}

function bump(a, b, d) { a.trust[b.id] = clamp((a.trust[b.id] || 0) + d, -1, 1); }
function allied(S, x, y) { return S.alliances.some(al => (al.a === x && al.b === y) || (al.a === y && al.b === x)); }

function interact(S, a, b) {
  if (!S._a.has(a.id) || !S._a.has(b.id)) return;
  const ga = a.group, gb = b.group;
  if (a.trust[b.id] === undefined) a.trust[b.id] = 0.25 * (b.rep || 0);
  if (b.trust[a.id] === undefined) b.trust[a.id] = 0.25 * (a.rep || 0);
  if (ga && ga === gb) { const Lid = S._groupsById[ga].leader; if (Lid !== a.id && Lid !== b.id) { const ta = a.trust[Lid] || 0, tb = b.trust[Lid] || 0, w = 0.05; if ((a.trust[b.id] || 0) > 0.1) a.trust[Lid] = ta + (tb - ta) * w; if ((b.trust[a.id] || 0) > 0.1) b.trust[Lid] = tb + (ta - tb) * w; } }
  if (ga && ga === gb) {
    const d = 0.025 * (a.coop + b.coop) / 2 - 0.012 * (a.res + b.res) / 2;
    bump(a, b, d); bump(b, a, d);
    const g = S._groupsById[ga];
    for (const [x, y] of [[a, b], [b, a]]) {
      if (x.id !== g.leader && y.id !== g.leader && x.ambition > 0.6 && y.res > 0.15) {
        y.trust[g.leader] = clamp((y.trust[g.leader] || 0) - 0.035 * x.ambition * (0.3 + y.res), -1, 1);
        x.intr = (x.intr || 0) + 1;
        bump(y, x, 0.03 * x.ambition);
      }
      if (y.id === g.leader && x.res < 0.2) bump(x, y, 0.01);
    }
  } else if (!ga && !gb) {
    const d = 0.08 * (a.coop + b.coop) / 2 - 0.012; bump(a, b, d); bump(b, a, d);
    if ((a.trust[b.id] || 0) > 0.22 && (b.trust[a.id] || 0) > 0.22 && rnd(S) < 0.05) {
      const sc = m => m.ambition * 0.7 + m.skill * 0.3 + m.status * 0.05;
      const L = sc(a) >= sc(b) ? a : b, o = L === a ? b : a;
      const g = createGroup(S, L, [o]);
      const fev = log(S, 'found', `${L.name} и ${o.name} основывают «${g.name}»`, L.x, L.y, g.hue, { why: `Доверие между ними выросло выше порога, а вместе они добывают больше, чем поодиночке. Вождём становится ${L.name}: ${fem(L, 'он', 'она')} больше рвётся к власти.`, who: [L.id, o.id], gs: [g.id] }); if (!g.powerEv) powerEvent(S, g, S.events[0].id);
      memFounding(S, g, L, fev);
    }
  } else if (!ga || !gb) {
    const s = ga ? b : a, m = ga ? a : b, g = S._groupsById[m.group], L = S._agentsById[g.leader];
    bump(s, m, 0.035 * s.coop + 0.008); bump(m, s, 0.02 * m.coop);
    const open = 0.18 + 0.5 * L.coop - 0.004 * g.members.length;
    if ((s.trust[m.id] || 0) > (s.wealth < 1 ? 0.12 : 0.22) && rnd(S) < open * (s.wealth < 1 ? 0.9 : 0.5)) { join(S, s, g, m.id); s.trust[g.leader] = Math.max(s.trust[g.leader] || 0, 0.1); }
  } else {
    const h = S.hostility[key(ga, gb)] || 0, al = allied(S, ga, gb);
    const d = al ? 0.02 : h > 0.4 ? -0.03 * h : 0.012 * (a.coop + b.coop) / 2 - 0.004;
    bump(a, b, d); bump(b, a, d);
    const gA = S._groupsById[ga], gB = S._groupsById[gb];
    for (const [x, y, gx, gy] of [[a, b, gA, gB], [b, a, gB, gA]]) {
      if (x.res > 0.45 && x.id !== gx.leader && (x.trust[y.id] || 0) > 0.25 && gy.pay > gx.pay * 1.2 && rnd(S) < 0.1) { join(S, x, gy, y.id); gy.poached = (gy.poached || 0) + 1; break; }
    }
  }
}

function produce(S, fishing, light, season) {
  const P = S.params, claims = new Map(), agentsById = S._agentsById;
  const cropDrought = S.tick < S.drought ? 0.4 : 1;
  const cropScarcity = 1.2 - 0.5 * P.scarcity;
  const add = (n, c) => { if (!claims.has(n.id)) claims.set(n.id, { n, list: [] }); claims.get(n.id).list.push(c); };
  let childrenByVillage;
  for (const g of S.groups) {
    const k = g.members.length, syn = (1 + P.synergy * 4 * (1 - Math.exp(-(k - 1) / 6))) / (1 + g.entropy);
    const n = nodeOf(S, g.target);
    const effortCost = 0.0012 * (1 + g.entropy * 0.7);
    if (!g.home) {
      const L = agentsById[g.leader];
      if (!n || !L || Math.hypot(L.x - n.x, L.y - n.y) > 90) continue;
      let E = 0;
      for (const id of g.members) { const m = agentsById[id], e = m.skill * m.energy; m.eff += e; E += e; m.energy -= effortCost; }
      add(n, { g, pot: 0.14 * E * syn });
      continue;
    }
    hearthDay(S, g, season);
    const buildingSeason = g.site ? constructionSeason(S, g, season) : null;
    const harvest = S.workAudit && g.fields.length && inHarvest(S.tick) ? S.workAudit.harvest : null;
    if (harvest) harvest.villagerDays += g.members.length;
    let gpot = 0, workers = 0;
    (g._gath ||= []).length = 0;
    const tm = 1 + 0.5 * Math.min(1, g.tools / Math.max(1, k * 0.6));
    const ironBonus = 1 + 0.32 * Math.min(1, ironToolsOf(g) / Math.max(1, k * 0.6));
    childrenByVillage ||= villageChildren(S);
    const homes = householdLoad(S, g, childrenByVillage.get(g.id));
    const members = g.members;
    for (let i = 0; i < members.length; i++) {
      const id = members[i], m = agentsById[id];
      if (m.haul || m._travel || m._workBlocked || (m.rite && S.tick < m.rite.until)) continue;
      const b = dayBudget(m, light, homes);
      const outing = fishing?.get(id);
      if (outing && outing.g === g) {
        if (b.work > 0) finishRiverFishing(S, m, outing, b);
        m.eff += Math.min(3, b.work) / WORK_REF;
        m.energy -= effortCost * Math.min(3, b.work) / WORK_REF;
        continue;
      }
      const job = m.job;
      const e = jobSkill(m, job) * m.energy * tm * b.f;
      let worked = false;
      if (job === 'gather') { if (n && within(m.x - n.x, m.y - n.y, 70)) { const pt = 0.12 * e * syn * HAUL; gpot += pt; g._gath.push([m, pt]); worked = true; } }
      else if (job === 'farm') {
        const f = g.fields[(m.slot || 0) % Math.max(1, g.fields.length)];
        if (f && season !== 0 && within(m.x - f.x, m.y - f.y, 30)) {
          // Б3б: a village that grinds at a water mill has the hours of the hand quern for the field
          const food = 0.34 * e * syn * f.fert * cropDrought * cropScarcity * HAUL * (g.milled ? 1.04 : 1) * hedgeShelter(S, f) * ironBonus; // Л4: a grown hedge shelters the crop
          const v = farmYield(S, f, season, food, e);
          if (season === 3) g.straw = Math.min(g.members.length * 2, (g.straw || 0) + v * 0.12);
          const ow = f.owner && agentsById[f.owner];
          // Л2: an assart is the clearer's even on common land
          if ((g.land === 'private' || f.assart) && ow && ow.group === g.id) { if (ow === m) { m.wealth += v * 0.5; m.grainW = (m.grainW || 0) + v * 0.5; load(m, 'food', v * 0.5); } else { ow.wealth += v * 0.35; ow.grainW = (ow.grainW || 0) + v * 0.35; m.wealth += v * 0.15; load(m, 'food', v * 0.5); m.hired = S.tick; } grainIn(g, v * 0.5); }
          else { load(m, 'food', v); grainIn(g, v); } // Б3а: what the fields give is grain
          worked = true;
        }
      } else if (job === 'wood') {
        const c = forestTarget(S, g, m.firewood), kind = m.firewood ? 'fuel' : 'wood';
        if (c != null && (!m.load || m.lk === kind)) {
          const point = cellCenter(c);
          if (within(m.x - point.x, m.y - point.y, 30)) {
            const v = cutWood(S, g, c, (m.firewood ? 0.29 : 0.1) * e * syn * HAUL * ironBonus, m.firewood);
            if (v > 0) {
              load(m, kind, v); worked = true;
              const harvest = S.stats.forestTrips ||= [0, 0];
              harvest[0]++; harvest[1] += dist(g.home, point);
              const stock = m.firewood ? 'fuelCut' : 'timberCut';
              S.stats[stock] = (S.stats[stock] || 0) + v;
            }
          }
        }
      } else if (job === 'build') {
        const site = g.site;
        const countBuild = harvest && site && site.kind !== 'field' && site.kind !== 'clear';
        const ordinary = countBuild && !urgentBuild(S, g, site);
        worked = !!site && workSite(S, g, m, e * syn, buildingSeason);
        if (worked && countBuild) {
          harvest.buildDays++;
          if (ordinary) harvest.ordinaryBuildDays++;
        }
      } else if (job === 'stone') {
        const c = g.stoneCell;
        if (c !== null && within(m.x - ((c % 50) * 20 + 10), m.y - (Math.floor(c / 50) * 20 + 10), 30)) { load(m, 'stone', 0.07 * e * syn * HAUL); worked = true; }
      } else if (job === 'hay') {
        worked = hayWork(S, g, m, e * syn);
      } else if (job === 'craft') {
        const w = g.workshop || g.home;
        if (w && within(m.x - w.x, m.y - w.y, 26)) {
          const n0 = g.members.length, wantsCloth = (g.cloth || 0) < n0 * 0.6;
          const canTool = g.workshop && g.wood >= 1 && g.stone >= 1;
          const want = canTool && g.tools < n0 * 0.6 ? 'tools' : wantsCloth && g.wool >= 1 ? 'wool'
            : wantsCloth && (g.goats || 0) >= 4 ? 'cloth' : canTool && g.tools < n0 * 1.2 ? 'tools' : null;
          if (want) {
            g.craftProg = (g.craftProg || 0) + e * syn; worked = true; m.craftKind = want;
            if (g.craftProg >= 25) {
              g.craftProg -= 25; m.made = (m.made || 0) + 2;
              if (want === 'tools') { g.wood -= 1; g.stone -= 1; g.tools += 2; }
              else {
                if (want === 'wool') g.wool -= 1;
                g.cloth = (g.cloth || 0) + 2;
              }
            }
          }
        }
      }
      else if (g.craftOrders?.[job]) worked = craftWork(S, g, m, e * syn);
      if (worked) {
        if (harvest && job === 'farm') harvest.farmDays++;
        m.eff += e; m.energy -= effortCost * b.f; workers++;
        const before = m.xp[m.job] || 0; m.xp[m.job] = before + 0.0009;
        if (before < 1 && m.xp[m.job] >= 1) { m.master = m.job; bio(S, m, 'master', `Становится мастером: ${TITLE[m.job]}${m.teacherName ? `, как ${m.sex === 'f' ? 'её' : 'его'} учитель ${m.teacherName}` : ''}`); if (!S.masters) S.masters = {}; if (!S.masters[m.job]) { S.masters[m.job] = 1; log(S, 'tech', `${m.name} становится первым в мире: ${TITLE[m.job]}`, m.x, m.y, g.hue, { why: `Три года одной и той же работы. Опыт поднимает выработку на 60%, поэтому вождь ставит мастера на его дело в первую очередь. Так рождается специализация.`, who: [m.id], gs: [g.id] }); } }
      }
    }
    if (g.tools > 0) {
      const wear = workers * 0.0014, iron = ironToolsOf(g), stone = g.tools - iron;
      g.ironTools = iron ? Math.max(0, iron - wear * (iron / g.tools) * 0.45) : 0;
      g.tools = Math.max(0, stone - wear * (stone / g.tools)) + g.ironTools;
    }
    if (gpot > 0 && n) add(n, { g, pot: gpot });
  }
  for (const a of S.agents) {
    if (a.group) continue;
    const n = nodeOf(S, a.tnode); if (!n || Math.hypot(a.x - n.x, a.y - n.y) > 75) continue;
    const e = a.skill * a.energy; a.eff += e; a.energy -= 0.0012;
    add(n, { a, pot: 0.13 * e });
  }
  for (const { n, list } of claims.values()) {
    const tot = list.reduce((s, c) => s + c.pot, 0), f = tot > n.amt ? n.amt / tot : 1;
    n.amt -= tot * f;
    const gs = list.filter(c => c.g);
    for (const c of list) {
      const v = c.pot * f;
      if (c.g) {
        if (c.g.home && c.g._gath && c.g._gath.length) { const tot2 = c.g._gath.reduce((s2, x) => s2 + x[1], 0) || 1; for (const [m, pt] of c.g._gath) load(m, 'food', v * pt / tot2); }
        else c.g.treasury += v;
        if (gs.length > 1) { c.g.rivals = c.g.rivals || {}; for (const o of gs) if (o !== c) c.g.rivals[o.g.id] = (c.g.rivals[o.g.id] || 0) + (1.2 - f); }
      }
      else c.a.wealth += v;
    }
  }
}

function lifecycle(S, season) {
  const dead = [], winter = season === 0, agents = S.agents, groupsById = S._groupsById;
  let state = S.rng;
  for (let i = 0; i < agents.length; i++) {
    const a = agents[i];
    a.age += 1 / 360;
    a.wealth -= a.age < 18 ? 0.025 : 0.033;
    // light hunger wears one down slowly, deep hunger fast; the deficit is not a debt that grows without end
    if (a.wealth < -1.5) a.wealth = -1.5;
    if (a.wealth < 0) a.energy -= 0.0004 + 0.0004 * Math.min(1, -a.wealth / 1.5); else a.energy += 0.003 * (1.05 - a.energy);
    const group = a.group, gq = group && groupsById[group]; if (gq && gq.home) { if (gq.thirst) a.energy -= 0.0016; else if (gq.wShort > 1) a.energy -= 0.0012; }
    const heat = a.shel && gq ? gq.heat || 0 : 0;
    if (winter) a.energy += a.shel ? -0.0004 + heat * (a.hut ? 0.0006 : 0.0008) : -0.0008;
    a.energy = clamp(a.energy, 0, 1);
    if (a.age > a.life) dead.push([a, 'death']);
    else if (a.energy < 0.03) dead.push([a, 'burnout']);
    else {
      state = (state + RNG_STEP) | 0;
      const roll = randomAt(state), dirty = gq?.dirty || 0;
      // At age 80 or less and dirt at most 1.5, the maximum daily risk is below 0.004.
      if ((roll < 0.004 || a.age > 80 || dirty > 1.5) &&
          roll < (0.004 + 0.0013 * Math.exp((a.age - 25) / 11)) / 360 *
            (a.energy < 0.3 ? 1.5 : 1) *
            (winter ? (a.group && (gq?.cloth || 0) >= (gq?.members.length || 0) * 0.5 ? 1.05 : 1.25) : 0.9) *
            (1 + 1.6 * dirty) * (1 + (a.shel ? 0.6 * (gq?.hearthSmoke || 0) : 0) + (winter ? 0.38 * (1 - heat) : 0)) *
            (gq?.bath ? 0.92 : 1)) dead.push([a, 'sick']); // Б5: the bathhouse
    }
  }
  S.rng = state;
  for (const [a, why] of dead) removeAgent(S, a, why);
}

function removeAgent(S, a, why, departure) {
  if (!S._a.has(a.id)) return;
  if (S._beerDeaths?.has(a)) why = 'killed';
  if (why !== 'move' && why !== 'emigr') houseOwnerDies(S, a);
  if (S.ageAudit) noteAgeExit(S, a, why);
  S.stats[why] = (S.stats[why] || 0) + 1;
  if (why === 'emigr' || why === 'move') goalsOnDeath(S, a, why, departure);
  if (why === 'emigr') { legend(S, a, 'emigr'); shade(S, a, 'emigr'); }
  if (why !== 'move' && why !== 'emigr') {
    const DW = { sick: 'Умирает от болезни', death: 'Умирает от старости', burnout: 'Умирает от истощения и голода', war: 'Гибнет в бою', plague: 'Умирает от мора', drown: 'Тонет при переправе', lostAtSea: 'Уходит в море на лодке и не возвращается', killed: a.sex === 'f' ? 'Убита' : 'Убит' };
    if (why !== 'killed') bio(S, a, why === 'drown' || why === 'lostAtSea' ? 'drowned' : 'death', `${DW[why] || 'Умирает'}${a.age ? `, ${Math.floor(a.age)} ${pl(Math.floor(a.age), 'год', 'года', 'лет')}` : ''}`);
    const sp0 = a.spouse && S._a.get(a.spouse); if (sp0) bio(S, sp0, 'spouseDied', `${a.sex === 'f' ? 'Умирает жена' : 'Умирает муж'} ${a.name}${why === 'war' ? ', в бою' : why === 'lostAtSea' ? ', в море' : why === 'plague' ? ', от мора' : why === 'killed' ? ', убит' : ''}`);
    if (sp0) sp0.widowT = S.tick;
    { const fev = funeral(S, a, why); if (fev && sp0) refLast(S, sp0, 'spouseDied', fev); goalsOnDeath(S, a, why, fev); }
    legend(S, a, why); shade(S, a, why);
    const kids = S.agents.filter(o => o !== a && (o.mother === a.id || o.father === a.id)), sp = a.spouse && S._a.get(a.spouse);
    const w = Math.max(0, a.wealth), g = S._g.get(a.group);
    if (kids.length) { for (const k of kids) { k.wealth += w * (sp ? 0.7 : 1) / kids.length; if (w / kids.length > 12) bio(S, k, 'inherit', `Наследует от ${a.sex === 'f' ? 'матери' : 'отца'} ${nameCase(a, 'genitive')} запас ${Math.round(w * (sp ? 0.7 : 1) / kids.length)}`); } if (sp) sp.wealth += w * 0.3; }
    else if (sp) sp.wealth += w; else if (g) g.treasury += w * 0.5;
    herdInherit(S, a, kids, sp); // Б2: the cattle stays with the heirs
    if (sp) sp.spouse = null;
    const heir = kids.filter(k => k.group === a.group).sort((x, y) => y.age - x.age)[0];
    for (const o of S.agents) if (o.patron === a.id) o.patron = heir && rnd(S) < 0.6 ? heir.id : null;
  }
  if (a.group) leave(S, a, why);
  S.agents = S.agents.filter(x => x !== a); S._a.delete(a.id); S._agentsById[a.id] = undefined;
}

function inflow(S) {
  if (S.isle) return; // on the island newcomers arrive only by boat
  const P = S.params, pop = S.agents.length;
  const p = P.inflow * 2.5 / 360 * (popOf(S) > 450 ? 0.2 : 1);
  if (rnd(S) >= p) return;
  if (false) {
    let tot = 0; const w = S.groups.map(g => { const v = Math.max(0.1, g.pay) * g.members.length * (1 + Math.min(2, g.treasury / (g.members.length * 12 + 1))) * (g.home ? 1.3 : 1); tot += v; return v; });
    let r = rnd(S) * tot, g = S.groups[0];
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) { g = S.groups[i]; break; } }
    const parent = S._a.get(g.members[Math.floor(rnd(S) * g.members.length)]);
    if (parent) spawn(S, 'child', { parent });
  } else spawn(S, 'out');
}

function monthly(S) {
  const P = S.params, decay = 0.01 + 0.07 * (1 - P.memory);
  for (const a of S.agents) {
    for (const k in a.trust) { const v = a.trust[k] * (1 - decay); if ((v < 0.02 && v > -0.02) || !S._a.has(+k)) delete a.trust[k]; else a.trust[k] = v; }
    a.status *= 0.97; a.intr = (a.intr || 0) * 0.85;
    if (a.wealth > 10) { const gg = a.group && S._g.get(a.group); if (!gg || !gg.coin) a.wealth -= (a.wealth - 10) * 0.02; }
    if (a.wealth > 30) { const sp = (a.wealth - 30) * 0.03, gg = a.group && S._g.get(a.group); a.wealth -= sp; if (gg) gg.treasury += sp * 0.5; }
    if (!a.group) { a.status += a.eff * 0.03; a.eff = 0; }
  }
  // the hungry scrape by: roots, shellfish, birds; and food flows from the rich
  const seas = seasonOf(S.tick, S.climate), dry = S.tick < (S.drought || 0), hungryAll = S.agents.filter(a => a.wealth < 1);
  const crowdAt = {}; for (const a of hungryAll) { const k = (Math.floor(a.x / 100)) + ':' + Math.floor(a.y / 100); crowdAt[k] = (crowdAt[k] || 0) + 1; }
  for (const a of hungryAll) {
    const c = cellAt(a.x, a.y), t = S.ter[c], ci = c % N, cj = (c / N) | 0; let shore = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const x = ci + dx, y = cj + dy; if (x >= 0 && y >= 0 && x < N && y < N) { const q = S.ter[y * N + x]; if (q === 's' || q === 'b') shore = true; } }
    let f = shore ? 1.2 : t === 'f' ? 0.95 : t === 'r' || t === 'w' ? 0.85 : t === 'h' ? 0.5 : 0.75;
    f *= (seas === 0 ? (shore ? 0.8 : 0.45) : 1) * (dry ? 0.5 : 1) * 1.25 / (1 + (crowdAt[(Math.floor(a.x / 100)) + ':' + Math.floor(a.y / 100)] || 1) / 20);
    a.wealth += f; S.stats.foraged = (S.stats.foraged || 0) + f;
    if (a.wealth > 0.5) continue;
    // alms or theft at a rich village nearby
    let rich = null, rd = 170;
    for (const g of S.groups) { if (!g.home || g.id === a.group || g.treasury < g.members.length * 6) continue; const d = Math.hypot(g.home.x - a.x, g.home.y - a.y); if (d < rd) { rd = d; rich = g; } }
    if (!rich) continue;
    const L = S._a.get(rich.leader);
    if (L && rnd(S) < 0.25 + 0.6 * L.coop + 0.3 * ((a.rep || 0))) {
      if (a.wealth < 0) rememberGrain(S, a, L, note(S, 'aid', `${L.name} из «${rich.name}» даёт зерно ${fem(a, 'голодному', 'голодной')} ${nameCase(a, 'dative')}`, a.x, a.y, rich.hue, { who: [L.id, a.id], gs: [rich.id] }).id);
      rich.treasury -= 1.5; a.wealth += 1.5; bump(a, L, 0.08); L.rep = clamp((L.rep || 0) + 0.01, -1, 1); S.stats.alms = (S.stats.alms || 0) + 1;
    }
    else if (a.coop < 0.45 && rnd(S) < 0.35) {
      rich.treasury -= 2; a.wealth += 2; S.stats.theft = (S.stats.theft || 0) + 1;
      // a theft is a secret: somebody from the robbed village may have seen it; the word travels, and the leader acts when it reaches him
      if (rnd(S) < 0.3) { const ws = rich.members.map(id => S._a.get(id)).filter(Boolean), w = ws[Math.floor(rnd(S) * ws.length)]; if (w) { const tev = openSecret(S, 'theft', `${a.name} крадёт зерно из амбара «${rich.name}»`, a.x, a.y, rich.hue, [a], [a, w], { victimG: rich.id, amount: 2 }); if (concerns(S, tev, w)) react(S, tev, w, w); if (!a.bioTheft || S.tick - a.bioTheft > 3600) { a.bioTheft = S.tick; bio(S, a, 'theft', `Голодая, крадёт зерно из амбара «${rich.name}»; ${w.name} это ${fem(w, 'видел', 'видела')}`, tev.id); } } } else S.stats.theftUnseen = (S.stats.theftUnseen || 0) + 1;
    }
  }
  for (const a of S.agents) {
    if (a.wealth < 0.5) {
      const sp = a.spouse && S._a.get(a.spouse); if (sp && sp.wealth > 2) { const d = Math.min(sp.wealth - 1, 2 - a.wealth); sp.wealth -= d; a.wealth += d; }
      else for (const o of [S._a.get(a.mother), S._a.get(a.father)]) if (o && o.group === a.group && o.wealth > 4) { const d = Math.min(o.wealth - 2, 2); o.wealth -= d; a.wealth += d; break; }
      const g = a.group && S._g.get(a.group); if (a.wealth < 0 && g && g.treasury > 1) { const d = Math.min(g.treasury * 0.5, 1.5 - a.wealth); g.treasury -= d; a.wealth += d; }
    }
  }
  for (const a of S.agents) {
    if (a.wealth > 1 || a.age < 15 || a.war) continue;
    const g0 = a.group && S._g.get(a.group);
    if (g0 && (a.role === 'leader' || g0.treasury > g0.members.length * (g0.members.length > 4 ? 1.2 : 2) || (g0.members.length > 4 && a.wealth > -0.4))) continue;
    let best = null, bv = -1e9, usual = null, usualScore = -1e9, memory = null;
    for (const g of S.groups) {
      if (!g.home || g.dead || g === g0 || g.members.length < (g0 ? 5 : 3)) continue;
      const d = Math.hypot(g.home.x - a.x, g.home.y - a.y);
      if (d > (g0 ? 380 : 600)) continue;
      const fh = g.treasury / Math.max(1, g.members.length);
      if (g0 && fh < 2) continue;
      if (exiledBy(S, a, g.id)) continue; // a village that cast you out does not hire you back
      const base = fh - d / 60;
      if (base > usualScore) { usualScore = base; usual = g; }
      const canFeedNewcomer = g.treasury >= (g.members.length + 1) * 3;
      const remembered = canFeedNewcomer ? rememberedGrain(S, a, g.id, 180) : null;
      const score = base + (remembered ? 3 : 0);
      if (score > bv) { bv = score; best = g; memory = remembered; }
    }
    if (!best || !reach(S, a.x, a.y, best.home.x, best.home.y)) continue;
    const L = S._a.get(best.leader); if (!L) continue;
    const chance = (0.35 * (0.5 + L.coop) + Math.min(0.4, best.treasury / Math.max(1, best.members.length) / 25)) * ((a.rep || 0) > -0.3 ? 1 : g0 ? 0.2 : 0.45) + (g0 ? 0 : 0.15);
    const helper = memory?.helper;
    const welcome = helper === L && !exiledBy(S, a, best.id) ? 0.15 : 0;
    const sponsor = helper && helper !== L && !exiledBy(S, a, best.id) && helper.coop >= 0.35 && (L.trust[helper.id] || 0) >= 0.1;
    const roll = rnd(S);
    if (roll >= chance + welcome + (sponsor ? 0.18 : 0)) continue;
    const sp = a.spouse && S._a.get(a.spouse);
    join(S, a, best, best.leader);
    if (memory && (best !== usual || roll >= chance)) {
      const first = !S.stats.aidMemoryMoves;
      S.stats.aidMemoryMoves = (S.stats.aidMemoryMoves || 0) + 1;
      const sponsorDecided = sponsor && roll >= chance;
      if (sponsorDecided) {
        S.stats.aidSponsoredMoves = (S.stats.aidSponsoredMoves || 0) + 1;
        bio(S, helper, 'sponsor', `Ручается перед вождём ${nameCase(L, 'instrumental')} за ${fem(a, 'переселенца', 'переселенку')} ${nameCase(a, 'accusative')}`);
      }
      const why = `${a.name} помнит, как ${helper.name} ${helper.sex === 'f' ? 'помогла' : 'помог'} с зерном. ${sponsorDecided ? `${helper.name} ${helper.sex === 'f' ? 'поручилась' : 'поручился'} перед вождём ${nameCase(L, 'instrumental')}, и в деревне дали работу за еду.` : 'Теперь в деревне предлагают работу за еду.'}`;
      const src = memory.memory && memory.memory.ev;
      bio(S, a, 'move', `Уходит в «${best.name}», к тем, кто однажды помог зерном`, src);
      log(S, 'aid', `${a.name} находит приют в «${best.name}»`, best.home.x, best.home.y, best.hue, {
        first, why, who: sponsorDecided ? [a.id, helper.id, L.id] : [a.id, helper.id], gs: [best.id], causes: src ? [src] : undefined,
      });
    } else {
      bio(S, a, 'move', `Голодая, нанимается работать за еду в «${best.name}»`);
    }
    if (sp && g0 && sp.group === g0.id && sp.role !== 'leader' && !sp.war && !g0.dead) {
      join(S, sp, best, best.leader);
      bio(S, sp, 'move', `Уходит с ${sp.sex === 'f' ? 'мужем' : 'женой'} в «${best.name}» за куском хлеба`);
    }
  }
  for (const a of S.agents) { a.rep = (a.rep || 0) * 0.98; a.ref = Math.max((a.ref || 3) * 0.985, a.wealth); if (a.age > 55 && a.group) a.status += 0.05; }
  seaMonth(S);
  ageBuildings(S);
  waterMonth(S);
  fatesMonth(S);
  forestMonth(S);
  hearthMonth(S);
  if (S.ruins) S.ruins = S.ruins.filter(r => S.tick - r.t < 360 * 25);
  // each village's own reckoning, marriages, talk and relations go on their own days: monthDays() in 56-event-time.js
  aidMonth(S);
  hamletsMonth(S);
  bondsMonth(S);
  householdsMonth(S);
  sample(S);
  if (S.tick % 360 === 0) yearly(S);
}

// a hungry village asks its neighbours for grain; kin ties (parents and children living there) and friendly leaders make help likely
function aidMonth(S) {
  const needy = S.groups.filter(g => g.home && !g.dead && g.treasury < g.members.length * 1.2 && g.members.filter(id => { const m = S._a.get(id); return m && m.wealth < 0.3; }).length >= Math.max(2, g.members.length * 0.25));
  if (!needy.length) return;
  const tie = {};
  for (const a of S.agents) { if (!a.group) continue; for (const pid of [a.mother, a.father]) { const p = pid && S._a.get(pid); if (p && p.group && p.group !== a.group) { const k = key(a.group, p.group); tie[k] = (tie[k] || 0) + 1; } } }
  for (const g of needy) {
    const LG = S._a.get(g.leader), n = g.members.length; if (!LG) continue;
    let best = null, bv = 0, usualDonor = null, usualScore = 0;
    for (const o of S.groups) {
      if (o === g || !o.home || o.dead || o.treasury < o.members.length * 4) continue;
      const k = key(g.id, o.id), h = S.hostility[k] || 0, d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y);
      if (h > 0.6 || d > 420 || S.wars.some(w => (w.att === o.id && w.def === g.id) || (w.att === g.id && w.def === o.id))) continue;
      const LO = S._a.get(o.leader); if (!LO) continue;
      const t = tie[k] || 0, friend = allied(S, g.id, o.id) || (g.state && g.state === o.state) || g.lord === o.id || o.lord === g.id;
      const willingness = 0.25 + 0.35 * LO.coop + 0.12 * Math.min(4, t) + (friend ? 0.25 : 0) + 0.3 * (LO.trust[LG.id] || 0) - 0.4 * h;
      const baseP = clamp(willingness, 0, 0.9);
      const weight = (o.treasury / o.members.length) / (1 + d / 250);
      const baseScore = baseP * weight;
      if (baseScore > usualScore) { usualScore = baseScore; usualDonor = o; }
      const obligation = grainObligation(S, o, LO, g);
      const bonus = obligation ? (obligation.witness === LO ? 0.22 : 0.10) : 0;
      const p = clamp(willingness + bonus, 0, 0.9);
      const v = p * weight;
      if (v > bv) { bv = v; best = { o, p, baseP, t, friend, LO, obligation }; }
    }
    if (!best) continue;
    const roll = rnd(S);
    if (roll > best.p || !reach(S, best.o.home.x, best.o.home.y, g.home.x, g.home.y)) continue;
    const { o, t, friend, LO, obligation } = best, amt = Math.min((o.treasury - o.members.length * 3) * 0.4, n * 2);
    if (amt < 1) continue;
    o.treasury -= amt; g.treasury += amt; S.stats.aid = (S.stats.aid || 0) + 1; S.stats.aidFood = (S.stats.aidFood || 0) + amt;
    const k = key(g.id, o.id); S.hostility[k] = Math.max(0, (S.hostility[k] || 0) - 0.15);
    bump(LG, LO, 0.15); bond(S, LG, LO, 'debt', `${fem(LO, 'прислал', 'прислала')} зерно голодной «${g.name}»`, 0.6); LO.rep = clamp((LO.rep || 0) + 0.03, -1, 1); LO.status += 0.3;
    g.aidFrom = g.aidFrom || {};
    if (obligation) {
      repayGrain(S, o, obligation);
      const first = !S.stats.aidReturned;
      S.stats.aidReturned = (S.stats.aidReturned || 0) + 1;
      if (o !== usualDonor || roll > best.baseP) S.stats.aidMemoryChanged = (S.stats.aidMemoryChanged || 0) + 1;
      const { witness, helper, memory } = obligation;
      const ago = yrs(Math.floor((S.tick - memory.tick) / 360));
      log(S, 'aid', `«${o.name}» возвращает помощь «${g.name}»: ${qty(amt, 'food')}`, g.home.x, g.home.y, o.hue, {
        first,
        why: `${witness.name} помнит, как ${ago} назад ${helper.name} ${helper.sex === 'f' ? 'прислала' : 'прислал'} зерно в разгар голода. Теперь деревня делится в ответ.`,
        who: [...new Set([witness.id, helper.id, LO.id, LG.id])], gs: [o.id, g.id], causes: memory.ev ? [memory.ev] : undefined,
      });
    } else {
      const shown = !g.aidFrom[o.id] || S.tick - g.aidFrom[o.id] > 360 * 5;
      const aidEv = (shown ? log : note)(S, 'aid', `«${o.name}» посылает зерно голодающей «${g.name}»: ${qty(amt, 'food')}`, g.home.x, g.home.y, o.hue, { why: sent([t ? `у ${t} ${pl(t, 'жителя', 'жителей', 'жителей')} «${g.name}» родители или дети живут в «${o.name}»` : '', friend ? 'деревни в союзе' : '', LO.coop > 0.6 ? `${LO.name} щедр${LO.sex === 'f' ? 'а' : ''} и не бросает соседей` : '', `в «${o.name}» запасено ${Math.round(o.treasury + amt)} еды на ${o.members.length} ${pl(o.members.length, 'едока', 'едоков', 'едоков')}`, 'такую помощь помнят долго']), who: [LO.id, LG.id], gs: [o.id, g.id] });
      if (shown) memAid(S, o, g, aidEv);
      for (const id of g.members) {
        const a = S._a.get(id);
        if (id === g.leader || a.wealth < 0.3) rememberGrain(S, a, LO, aidEv.id);
      }
    }
    g.aidFrom[o.id] = S.tick;
  }
}
function groupMonth(S, g) {
  const P = S.params, L = S._a.get(g.leader);
  if (!L) return;
  const mem = g.members.map(id => S._a.get(id)).filter(m => m !== L);
  const n = mem.length + 1;
  // distribution
  if (g.lord) tribute(S, g);
  if (g.dead) return;
  foodSpoilage(S, g, n);
  const T0 = g.treasury; // Б3а: keep the composition of the food stock through distribution
  const fcap = n * (g.granary ? 22 : 10) * ((g.pots || 0) >= n * 0.5 ? 1.3 : 1); if (g.treasury > fcap) g.treasury -= (g.treasury - fcap) * 0.25;
  if (g.pots) g.pots *= 0.985; if (g.cloth) g.cloth *= 0.97; if (g.tools > n * 2) { g.tools *= 0.97; g.ironTools *= 0.97; }
  const wcap = 20 + n * 4; if (g.wood > wcap) g.wood -= (g.wood - wcap) * 0.1;
  const scap = 12 + n * 2; if (g.stone > scap) g.stone -= (g.stone - scap) * 0.1;
  const pool = Math.min(g.treasury * 0.85, n * 1.6); g.treasury -= pool; grainKeep(g, T0); animalFoodKeep(g, T0);
  const lt = pool * g.take; L.wealth += lt; L.status += 0.5 + lt * 0.05;
  const R = pool - lt;
  let sE = 0, sS = 0; for (const m of mem) { sE += m.eff; sS += m.status; }
  sE = sE || 1; sS = sS || 1;
  const jobE = new Map(); for (const m of mem) { const x = jobE.get(m.job) || [0, 0]; x[0] += m.eff; x[1]++; jobE.set(m.job, x); }
  const egal = R / Math.max(1, mem.length), nepo = mem.filter(m => kin(m, L)).length >= 2;
  if (g.take > 0.22) L.rep = clamp((L.rep || 0) - 0.012 * (g.take - 0.2) * 10, -1, 1);
  const floor = Math.min(egal, 1.15), R2 = R - floor * mem.length;
  g.pay = egal;
  for (const m of mem) {
    const got = floor + g.norm * R2 / Math.max(1, mem.length) + (1 - g.norm) * R2 * m.status / sS;
    const exp = m.norm * egal + (1 - m.norm) * R * m.eff / sE;
    m.wealth += got;
    let unfair = clamp((exp - got) / (exp + 0.4), 0, 1) + Math.max(0, g.take - 0.14) * (0.5 + m.norm);
    if (nepo && !kin(m, L) && g.norm < 0.55) unfair += 0.06;
    if (m.wealth < (m.ref || 3) - 6) unfair += 0.12;
    if (g.nbPay && g.nbPay > g.pay * 1.4) unfair += 0.08 * (0.5 + m.norm);
    if (g.scarce > S.tick) unfair += 0.08;
    if (kin(m, L) && g.norm < 0.55) { m.wealth += 0.25 * (1 - g.norm); g.treasury -= 0.25 * (1 - g.norm); }
    if (m.wealth < 0) unfair += 0.25;
    if (g.faith && g.shrine) unfair *= 0.7;
    unfair *= faithBind(S, m, g); // В1: a strict faith binds its believers (Sosis 2000)
    if (g.gov === 'assembly') unfair *= 0.85;
    if (g.land === 'private' && m.hired && S.tick - m.hired < 60 && !g.fields.some(f => f.owner === m.id)) unfair += 0.06;
    if (g.code) unfair *= (g.code === 'egal') === (m.norm > 0.5) ? 0.75 : 1.15;
    m.res = clamp(m.res * 0.8 + unfair * 0.5, 0, 1);
    m.trust[L.id] = clamp((m.trust[L.id] || 0) + 0.06 * (0.22 - unfair) * (0.5 + g.legit), -1, 1);
    // a shirker is judged against those doing the same work: a herder or a water carrier is not idle for doing no ploughing
    const peer = jobE.get(m.job);
    if (peer && peer[1] >= 2 && peer[0] > 0) {
      const avg = peer[0] / peer[1];
      if (mem.length >= 4 && m.eff < 0.3 * avg && m.age < 55) m.rep = clamp((m.rep || 0) - 0.02, -1, 1);
      else if (m.eff > 1.6 * avg) m.rep = clamp((m.rep || 0) + 0.01, -1, 1);
    }
    m.status += m.eff * 0.03; m.eff = 0;
    if (m.role === 'lt') m.status += 0.15;
    if (m.job === 'pray') m.status += 0.25;
    if (m.master) m.status += m.master === 'craft' ? 0.3 : 0.12;
  }
  L.eff = 0;
  const hungry = mem.filter(m => m.wealth < 0).length, season = seasonOf(S.tick, S.climate), yr = Math.floor(S.tick / 360);
  if (g.home && season === 0 && hungry >= 2 && g.famY !== yr) {
    g.famY = yr; g.trauma++; S.stats.famines = (S.stats.famines || 0) + 1;
    const cold = Math.max(0, n - g.houses.length * 4);
    const famEv = log(S, 'famine', `Голодная зима в «${g.name}»: ${hungry} из ${n} голодают`, g.home.x, g.home.y, g.hue, { why: sent([`полей ${g.fields.length} на ${n} едоков`, `зимой поля не родят, а запас к зиме — ${Math.max(0, g.treasury + pool).toFixed(0)} при нужде около ${n * 3}`, cold ? `${cold} ${one(cold) ? 'зимует' : 'зимуют'} без крыши и теряют силы` : '', g.take > 0.18 ? `вождь забирает себе ${P0(g.take)} общего урожая` : '', S.tick < S.drought ? 'идёт засуха' : '']), who: mem.filter(m => m.wealth < 0).map(m => m.id), gs: [g.id] });
    breadTest(S, g, L, mem, famEv.id);
    memFamine(S, g, hungry, n, famEv);
  }
  if (L.wealth > 20) {
    const top = mem.filter(m => m.boss === L.id), gift = (L.wealth - 20) * 0.1;
    if (top.length) { L.wealth -= gift; for (const m of top) { m.wealth += gift / top.length; bump(m, L, 0.03); } }
  }
  // retainers: a rich leader keeps armed clients
  if (L.wealth > 18 && n >= 6) {
    const want = Math.min(Math.ceil(n * (0.12 + 0.2 * (1 - (g.room === undefined ? 1 : g.room)))), Math.floor((L.wealth - 12) / 5)), cur = mem.filter(m => m.patron === L.id);
    if (cur.length < want) { const c = mem.filter(m => m.patron !== L.id && !kin(m, L) && m.res < 0.5).sort((a, b) => b.skill - a.skill)[0]; if (c) { c.patron = L.id; bump(c, L, 0.2); if (c.lastPatron !== L.id && c.retG !== g.id && ((c.kc && c.kc.retainer) || 0) < 2) bio(S, c, 'retainer', `Поступает в дружину вождя ${nameCase(L, 'genitive')} в «${g.name}»`); c.lastPatron = L.id; c.retG = g.id; } }
    for (const m of cur) { const pay = 0.6; if (L.wealth > pay + 8) { L.wealth -= pay; m.wealth += pay; bump(m, L, 0.02); } else if (rnd(S) < 0.2) m.patron = null; }
  }
  // patrons and clients: the rich feed the hungry and collect obligation
  if (seasonOf(S.tick, S.climate) === 0 || g.treasury < n * 2) {
    const rich = mem.filter(m => m.wealth > 20 && m.coop > 0.25).sort((a, b) => b.wealth - a.wealth);
    if (rich.length) for (const m of mem) {
      if (m.wealth > 0.5 || m.patron) continue;
      const pt = rich.find(r => r !== m && r.wealth > 14); if (!pt) break;
      pt.wealth -= 3; m.wealth += 3; m.patron = pt.id; bump(m, pt, 0.25); const pev = note(S, 'aid', `${pt.name} кормит семью ${nameCase(m, 'genitive')} в голод`, m.x, m.y, g.hue, { who: [pt.id, m.id], gs: [g.id] }).id; bond(S, m, pt, 'debt', `${fem(pt, 'кормил', 'кормила')} семью в голод`, 0.5, false, pev); bio(S, m, 'client', `В голод ${pt.name} кормит ${m.sex === 'f' ? 'её' : 'его'} семью: теперь ${m.sex === 'f' ? 'она' : 'он'} клиент ${nameCase(pt, 'genitive')}`, pev); pt.status += 0.15; pt.rep = clamp((pt.rep || 0) + 0.04, -1, 1);
      S.stats.clients = (S.stats.clients || 0) + 1;
    }
  }
  for (const m of mem) if (m.patron && m.patron !== L.id) { const pt = S._a.get(m.patron); if (!pt || pt.group !== g.id) { m.patron = null; continue; } if (m.wealth > 3) { const d = m.wealth * 0.05; m.wealth -= d; pt.wealth += d; } }
  if (g.home) homeEconomy(S, g, mem);
  herdsMonth(S, g); // Б2: whose the herd is
  woodlandMonth(S, g); // Л3: bans, poaching, cutting across the border, leaving for the forest
  millMonth(S, g); // Б3б: the mill's toll, the tavern, honey
  fortMonth(S, g); // Б6: tributaries build the lord's castle, the lord's gifts
  captivesMonth(S, g); // Б6: captives ransomed or made thralls
  meetMonth(S, g); // Б5: the bath, the assembly ground
  if (S.tick % 360 < 30) { fieldsYear(S, g); plantingsYear(S, g); hedgesYear(S, g); } // Л2: ash runs out, stumps rot; Л4: what the village plants
  plantingsMonth(S, g); // Л4: coppice grows and is cut in turn
  if (g.home && n <= 5 && g.treasury < n * 1.5 && mem.filter(m => m.wealth < 0).length >= Math.min(2, n - 1)) g.hungryM = (g.hungryM || 0) + 1; else if (g.hungryM) g.hungryM = Math.max(0, g.hungryM - 1);
  const dry0 = g.home && n <= 8 && (g.thirst || 0) >= 4;
  if (g.home && (dry0 || (n <= 5 && (g.hungryM || 0) >= 5 && S.tick - g.founded > 720))) {
    let best = null, bv = -1e9;
    for (const o of S.groups) { if (o === g || !o.home || o.dead) continue; const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y), h = S.hostility[key(o.id, g.id)] || 0; if (d > 450 || h > 0.6 || (dry0 && o.thirst) || !reach(S, g.home.x, g.home.y, o.home.x, o.home.y)) continue; const v = o.members.length * 0.3 + o.treasury / Math.max(1, o.members.length) - d / 40 - h * 10 + ((S.kinTies || {})[key(o.id, g.id)] ? 4 : 0); if (v > bv) { bv = v; best = o; } }
    if (best) {
      const all = g.members.map(id => S._a.get(id)).filter(Boolean), nm = g.name;
      if (g.scoutErr > 8) S.stats.scoutAbandon = (S.stats.scoutAbandon || 0) + 1;
      log(S, 'abandon', `Жители «${nm}» бросают ${dry0 ? 'деревню без воды' : 'голодную деревню'} и уходят в «${best.name}»`, g.home.x, g.home.y, g.hue, { why: (g.scoutErr > 8 && g.scoutBy ? `Когда-то разведчик ${g.scoutBy} хвалил это место больше, чем оно того стоило. ` : '') + sent(dry0 ? [`в «${nm}» ${g.thirst} ${pl(g.thirst, 'месяц', 'месяца', 'месяцев')} нет воды поблизости`, 'носить воду издалека больше нет сил', `у «${best.name}» вода есть, туда и уходят`] : [`в «${nm}» осталось ${all.length} ${pl(all.length, 'человек', 'человека', 'человек')}, запасов нет`, 'маленькой деревне не прокормиться: некому одновременно пахать, строить и рубить лес', `«${best.name}» рядом, ${best.members.length} ${pl(best.members.length, 'человек', 'человека', 'человек')} и есть еда`]), gs: [g.id, best.id] });
      for (const m of all) join(S, m, best, best.leader);
      if (!g.dead) dissolve(S, g, true);
      return;
    }
  }
  restructure(S, g);
  // a later boat first asks to stay in a village; a band of loners raises its own village only from eight people (six after
  // two years): a smaller one goes to a village instead (46-hamlets)
  if (!g.home && boatJoin(S, g)) return;
  // Б7: a skete settles with the few who came
  const loners = !g.origin, need = g.monastery ? 3 : loners ? (S.tick - g.founded > 720 ? 6 : 8) : (S.tick - g.founded > 720 ? 5 : 6);
  if (!g.home && n >= need && (!g.camp || g.chosen || S.tick - g.camp.t > 60)) settle(S, g);
  jobs(S, g);
  beerMonth(S, g, mem); // Б3а: brewers sell beer
  // entropy
  let res = 0, fact = 0; for (const m of mem) { res += m.res; if ((m.trust[L.id] || 0) < 0) fact++; }
  const avgRes = mem.length ? res / mem.length : 0, factF = mem.length ? fact / mem.length : 0;
  g.bureau += 0.0025 * n * (g.depth - 1) * (g.code ? 0.6 : 1);
  g.entropy = clamp(0.22 * (g.depth - 1) + 0.01 * n + 0.7 * avgRes + 0.5 * factF + 0.03 * g.bureau + (g.gov === 'assembly' ? 0.08 : 0), 0, 4);
  g.res = avgRes; g.fact = factF;
  // norms drift, leader appetite
  g.norm += (L.norm - g.norm) * 0.05;
  let want = 0.06 + 0.32 * L.ambition * (1 - 0.6 * L.norm) + (g.legit < 0.4 ? 0.05 : 0);
  const retShare = mem.filter(m => m.patron === L.id).length / Math.max(1, mem.length), room = g.room === undefined ? 1 : g.room;
  want += 0.3 * (1 - room) * L.ambition + 0.45 * retShare * L.ambition + (g.dynasty ? 0.04 : 0);
  if (g.scarce > S.tick) want -= 0.08;
  if (g.gov === 'assembly') want = Math.min(want, 0.1);
  g.take = clamp(g.take + (want - g.take) * 0.1, 0.03, 0.6);
  shareFelt(S, g, L);
  // reform
  if (g.entropy > 0.9 && g.cool <= S.tick && L.energy > 0.4 && n >= 6 && rnd(S) < 0.08 + 0.25 * L.ambition * L.skill) {
    const why = sent([`в деревне ${word('entropy', Math.min(1, g.entropy / 1.6), null, true)}`, stepsWord(g.depth), `путаница в делах копилась ${yrs(Math.max(1, Math.round((S.tick - g.founded) / 360)))}`, 'вождь убирает лишних старших и сам берётся за дела, но те, кто ему не доверяет, уходят']);
    g.bureau *= 0.3; g.cool = S.tick + 720; L.energy -= 0.25; S.stats.reforms++; g.reforms++;
    let gone = 0;
    for (const m of mem) if ((m.trust[L.id] || 0) < 0 && rnd(S) < 0.4) { leave(S, m, 'move'); gone++; }
    (gone >= Math.max(5, 0.2 * n) ? log : note)(S, 'reform', `${L.name} наводит порядок в «${g.name}»: лишние старшие сняты${gone ? (one(gone) ? `, ${gone} несогласный уходит` : `, ${gone} несогласных уходят`) : ''}`, L.x, L.y, g.hue, { why, who: [L.id], gs: [g.id] });
    if (g.dead) return;
  }
  // coups and schisms
  if (n >= 4) {
    const cur = g.members.map(id => S._a.get(id)).filter(m => m !== L);
    let ch = null, cv = -1;
    for (const m of cur) { if (unfree(m)) continue; const v = m.status * (0.3 + m.ambition + (goalOf(m, 'power') ? 0.25 : 0)) * (0.5 + m.energy); if (v > cv) { cv = v; ch = m; } }
    if (ch && ch.ambition > 0.4) {
      if (ch.ambition > 0.6 && !bondOf(L, ch) && rnd(S) < 0.08) { const why = `${fem(ch, 'метит', 'метит')} на место вождя «${g.name}»`; bond(S, L, ch, 'rival', why, 0.5); bond(S, ch, L, 'rival', `${fem(L, 'держится', 'держится')} за власть в «${g.name}»`, 0.5); powerAim(S, ch, L, g); }
      const sup = cur.filter(m => m !== ch && m.patron !== L.id && ((m.trust[ch.id] || 0) - (m.trust[L.id] || 0) + 0.6 * m.res - 0.3 + (kin(m, ch) || m.patron === ch.id ? 0.5 : 0) - (kin(m, L) ? 0.5 : 0) + linPull(S, m, ch) - linPull(S, m, L) + bondW(m, ch) - bondW(m, L)) > 0);
      const frac = sup.length / Math.max(1, cur.length - 1), rets = cur.filter(m => m.patron === L.id).length / Math.max(1, cur.length);
      // an accepted rule of succession takes the heat out of open contests (Goody 1966; Gavrilets et al. 2010): under
      // hereditary rule a coup needs more backing and comes half as often, unless the challenger is of the ruling line
      // the guard a custom gives wears off with the generations (asabiya, Ibn Khaldun; Turchin & Nefedov 2009)
      const custom = g.dynasty && linOf(S, ch) !== g.dynLin, guard = custom ? clamp(1 - 0.25 * ((g.dynGen || 1) - 1), 0, 1) : 0, bread = g.tyr && g.tyr.L === L.id && S.tick - g.tyr.t < 360 * 5;
      if (frac > (g.gov === 'assembly' ? 0.6 : 0.5) + 0.45 * rets + 0.15 * guard - (bread ? 0.1 : 0) && n >= 4 && S.tick > (g.coupCool || 0) && rnd(S) < (0.14 * ch.ambition + 0.03) * (g.gov === 'assembly' ? 0.5 : 1) * (g.thingAlive ? 0.8 : 1) * (1 - 0.5 * guard) * (bread ? 2 : 1) / (1 + Math.min(2, (S.tick - (g.since || 0)) / 3600))) { coup(S, g, L, ch, sup, cur, grievances(S, g, L, ch, sup, n) + ` За ${fem(ch, 'него', 'неё')} ${P0(frac)} деревни.`); return; }
      if (frac > 0.2 && sup.length >= 3 && sup.reduce((s, m) => s + m.res, 0) / sup.length > 0.32 && n >= 8 && rnd(S) < (0.1 * ch.ambition + 0.02) * (0.3 + 0.7 * room) * fissionP(S, g)) {
        const why = grievances(S, g, L, ch, sup, n) + ` Для переворота поддержки мало (${P0(frac)}), поэтому недовольные уходят сами.`;
        if (sup.length < 5 && g.home) {
          let dest = null, dv = -1e9;
          for (const o of S.groups) { if (o === g || !o.home || o.dead) continue; const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y), h0 = S.hostility[key(o.id, g.id)] || 0; if (d > 420) continue; const v = o.pay * 3 + o.treasury / Math.max(1, o.members.length) - d / 50 + h0 * 4; if (v > dv) { dv = v; dest = o; } }
          if (dest && g.home && reach(S, g.home.x, g.home.y, dest.home.x, dest.home.y)) {
            const who = [ch, ...sup];
            for (const m of who) join(S, m, dest, dest.leader);
            bump(ch, L, -0.4); S.stats.emigr = (S.stats.emigr || 0) + 1;
            log(S, 'exodus', `${ch.name} и ${sup.length} ${pl(sup.length, 'недовольный', 'недовольных', 'недовольных')} уходят из «${g.name}» в «${dest.name}»`, g.home.x, g.home.y, g.hue, { why: why + ` Своей деревни им не поднять: их слишком мало, поэтому они просятся к соседям.`, who: who.map(m => m.id), gs: [g.id, dest.id] });
            return;
          }
        }
        const why2 = why + ` С ${nameCase(ch, 'instrumental')} уходят ${sidesTxt(S, sup)}.`;
        const ng = createGroup(S, ch, sup, g.id);
        S.hostility[key(g.id, ng.id)] = 0.6; bump(ch, L, -0.5); bump(L, ch, -0.5); bond(S, L, ch, 'enemy', `${fem(ch, 'расколол', 'расколола')} «${g.name}» и ${fem(ch, 'увёл', 'увела')} людей`, 0.6); S.stats.schisms++;
        const sev = log(S, 'schism', `Раскол в «${g.name}»: ${ch.name} уводит ${sup.length} ${one(sup.length) ? 'человека' : 'человек'} и основывает «${ng.name}»`, ch.x, ch.y, ng.hue, { why: why2, sides: 1, who: [ch.id, L.id, ...sup.map(m => m.id)], gs: [g.id, ng.id] }); if (!ng.powerEv) powerEvent(S, ng, S.events[0].id);
        memFounding(S, ng, ch, sev, 'schism');
        refBond(S, L, ch, sev.id); refLast(S, ch, 'schism', sev.id);
        return;
      }
    }
  }
  // individual exits
  let exits = 0; const gone = [];
  for (const m of g.members.map(id => S._a.get(id))) {
    if (m.id === g.leader) continue;
    if (m.res > 0.7 && (m.trust[g.leader] || 0) < -0.15 && rnd(S) < 0.25 * (0.25 + 0.75 * room) * exitCost(S, m, g) * faithExit(S, m, g)) {
      if (!g.faith || m.faith === g.faith) { const fz = faithOf(S, g.faith); const k = 'quitZ_' + ((fz && fz.zeal) || 'none'); S.stats[k] = (S.stats[k] || 0) + 1; } // В1: exits of believers by the zeal of their faith
      const qev = note(S, 'quit', `${m.name} уходит из «${g.name}»: не ладит с вождём ${nameCase(L, 'instrumental')}`, m.x, m.y, g.hue, { who: [m.id, L.id], gs: [g.id] }).id;
      bio(S, m, 'quit', `Уходит из «${g.name}»: не ладит с вождём ${nameCase(L, 'instrumental')}`, qev); bond(S, m, L, 'rival', `не поладили в «${g.name}»`, 0.4, false, qev); (m.quit = m.quit || {})[g.id] = S.tick;
      if (kinLeftIn(S, m, g)) returnGoal(S, m, g, L, qev, 'quit');
      gone.push(m.id); leave(S, m, 'move'); exits++; if (g.dead) return;
      const sp = m.spouse && S._a.get(m.spouse); if (sp && sp.group === g.id && sp.id !== g.leader && rnd(S) < 0.75) { bio(S, sp, 'quit', `Уходит из «${g.name}» вслед за ${fem(m, 'мужем', 'женой')} ${nameCase(m, 'instrumental')}`, qev); (sp.quit = sp.quit || {})[g.id] = S.tick; leave(S, sp, 'move'); exits++; if (g.dead) return; }
    } else if ((m.rep || 0) < -0.45 && L.coop > 0.35 && S.tick - (m.joined || 0) > 360 && bondW(L, m) < 0.2 && rnd(S) < 0.15) { const xev = note(S, 'exile', `${L.name} изгоняет ${nameCase(m, 'accusative')} из «${g.name}»: дурная слава`, m.x, m.y, g.hue, { who: [L.id, m.id], gs: [g.id] }).id; bond(S, m, L, 'enemy', `${fem(L, 'изгнал', 'изгнала')} меня из «${g.name}»`, 0.5, false, xev); bio(S, m, 'exiled', `${m.sex === 'f' ? 'Изгнана' : 'Изгнан'} из «${g.name}»: дурная слава`, xev); m.exiledFrom = g.id; (m.exiled = m.exiled || {})[g.id] = S.tick; returnGoal(S, m, g, L, xev, 'exile'); leave(S, m, 'move'); m.x += 40; S.stats.exiles = (S.stats.exiles || 0) + 1; if (g.dead) return; }
  }
  if (exits >= 3) log(S, 'exodus', `Из «${g.name}» разом уходят ${exits} недовольных`, g.cx, g.cy, g.hue, { why: `Все они кипят от обиды и не верят вождю ${nameCase(L, 'dative')}, но вожака среди них нет, поэтому они расходятся поодиночке. ${L.name} забирает себе ${P0(g.take)} общего урожая.`, who: gone, gs: [g.id] });
  if (g.shrine) g.treasury *= 0.99;
  if (g.faith && g.shrine && g.legit < 0.9) g.legit += 0.01;
  if (g.shrine && g.shrine.form === 'temple' && g.legit < 0.95) g.legit += 0.003; // Б7
  const L2 = S._a.get(g.leader);
  institutions(S, g, L2);
  priestMonth(S, g, L2);
  money(S, g, L2);
  // a long, trusted rule turns hereditary only when the ruler's line is a real force in the village
  if (L2 && !g.dynasty && g.gov !== 'assembly' && g.home && S.tick - (g.since || 0) > 360 * 8 && g.legit > 0.55 && g.members.length >= 8 && (linStrong(S, g, linOf(S, L2)) || g.members.some(id => { const k = S._a.get(id); return k && (k.father === L2.id || k.mother === L2.id) && k.age >= 15; })) && rnd(S) < 0.05) {
    g.dynasty = true; g.dynLin = linOf(S, L2); g.dynName = clanName(S, g.dynLin, true); g.dynGen = 1; g.gov = 'monarch'; g.linId = g.dynLin;
    const rivals = rivalHeads(S, g, g.dynLin);
    enact(S, g, { kind: 'hered', author: L2, backers: linMembers(S, g, g.dynLin), against: rivals, propose: 'объявляет', text: `«${g.name}» вводит наследование: после ${nameCase(L2, 'genitive')} власть будет передаваться в роду ${g.dynName}`, why: [`${L2.name} правит ${yrs(Math.round((S.tick - g.since) / 360))}, и деревня привыкла к ${fem(L2, 'нему', 'ней')}`, word('legit', g.legit, null, true), 'закон избавляет от кризисов преемственности, но наследник может оказаться слабым'],
      authorLine: `Закрепляет власть в «${g.name}» за своим родом`, lostLine: p => `Род ${clanName(S, linOf(S, p), true)} теряет надежду на власть в «${g.name}»: она закреплена за ${g.dynName}`, grudge: `${fem(L2, 'закрепил', 'закрепила')} власть за своим родом` });
  }
  let imK;
  if (L2 && !g.code && g.home && g.members.length >= 12 && g.entropy > 0.75 && (g.reforms >= 1 || S.tick - g.founded > 360 * 15) && (imK = imitP(S, g, o => !!o.code), rnd(S) < 0.015 + imK.p)) {
    g.code = g.norm > 0.5 ? 'egal' : 'rank';
    const adults = adultsOf(S, g), egal = g.code === 'egal';
    const A = egal ? (L2.norm > 0.5 ? L2 : topBy(lineHeads(S, g).filter(h => h.norm > 0.5), h => h.status, 1)[0] || L2) : L2;
    enact(S, g, { kind: 'code', author: A, backers: topBy(adults.filter(m => egal ? m.norm > 0.55 : m.norm < 0.45), m => m.status, 10), against: egal ? topBy(adults, m => m.wealth, 2) : topBy(adults.filter(m => m.norm > 0.6), m => m.status, 2),
      text: `«${g.name}» записывает свод правил: ${egal ? 'всем равные доли' : 'доли по статусу'}`, why: [`в деревне ${g.members.length} человек, ${stepsWord(g.depth)}`, 'спорить о каждом дележе стало слишком тяжело', 'записанное правило избавляет от бесконечных споров', g.code === 'egal' ? 'кто хочет делить по заслугам, будет недоволен' : 'кто ждёт равенства, будет недоволен'],
      authorLine: `Записывает свод правил «${g.name}»: ${egal ? 'всем равные доли' : 'доли по статусу'}`, lostLine: p => egal ? `Свод правил «${g.name}» уравнивает доли: богатым это не по душе` : `Свод правил «${g.name}» делит по статусу: ${fem(p, 'ему', 'ей')} это несправедливо`, grudge: egal ? 'уравнял доли за мой счёт' : 'записал доли по статусу' });
  }
  if ((S.tick - monthDay(g)) % 90 === 0 || !g.target) pickTarget(S, g);
}

function coup(S, g, L, ch, sup, cur, why) {
  // the sides: whose lines stood behind the challenger, and the line that held the office
  why += linOf(S, ch) === linOf(S, L) ? ` ${ch.name} и ${L.name} — из одного рода, ${clanName(S, linOf(S, L))}; за ${nameCase(ch, 'accusative')} — ${sidesTxt(S, sup)}.` : ` За ${nameCase(ch, 'accusative')} — ${sidesTxt(S, sup)}; ${L.name} из рода ${clanName(S, linOf(S, L), true)}.`;
  g.linN = linOf(S, ch) === g.linId ? (g.linN || 1) + 1 : 1; g.linId = linOf(S, ch);
  // a usurper from the ruling line keeps the office in the line; anyone else ends the dynasty
  if (g.dynasty && g.dynLin && linOf(S, ch) === g.dynLin) why += ` Власть остаётся в роду ${g.dynName}: ${ch.name} — ${fem(ch, 'родич', 'родственница')} ${nameCase(L, 'genitive')}.`;
  // the rule outlives the dynasty (Goody 1966): the older the custom, the likelier the usurper's line simply takes it over
  else if (g.dynasty && rnd(S) < ((g.dynGen || 1) >= 2 ? 0.7 : 0.5)) { const old = g.dynName; g.dynLin = linOf(S, ch); g.dynName = clanName(S, g.dynLin, true); g.dynGen = 1; why += ` Династия ${old} свергнута, но обычай наследования остаётся: теперь власть будет переходить в роду ${g.dynName}.`; }
  else if (g.dynasty) { why += ` Вместе с ${nameCase(L, 'instrumental')} свергнута династия ${g.dynName}${(g.dynGen || 1) > 1 ? `, правившая ${g.dynGen} ${pl(g.dynGen, 'поколение', 'поколения', 'поколений')}` : ''}.`; g.dynasty = false; g.dynName = null; g.dynLin = null; g.gov = 'chief'; }
  if (g.gov === 'assembly') { why += ' Вече разогнано: теперь решает один человек.'; g.gov = 'chief'; }
  g.coupCount = (g.coupCount || 0) + 1;
  g.priestRule = false;
  const causes0 = recentCauses(S, g); let cev;
  if (g.tyr && g.tyr.L === L.id && S.tick - g.tyr.t < 360 * 5 && eventById(S, g.tyr.ev)) { causes0.unshift(g.tyr.ev); why += ` В голод ${L.name} не уменьшил${fem(L, '', 'а')} своей доли, и люди этого не простили.`; }
  for (const o of S.agents) if ((o.mother === L.id || o.father === L.id) && o.group === g.id && o.age >= 15 && (!o.feud || o.feud.done)) { o.feud = { g: g.id, gname: g.name, L: ch.id, Lname: ch.name, t: S.tick, v: L.name, rel: L.sex === 'f' ? 'мать' : 'отца', personal: true }; bio(S, o, 'feud', `${ch.name} свергает ${L.sex === 'f' ? 'мать' : 'отца'} ${nameCase(L, 'accusative')}. ${o.name} затаивает обиду`); }
  bond(S, L, ch, 'enemy', `${fem(ch, 'сверг', 'свергла')} меня с места вождя «${g.name}»`, 0.9);
  for (const o of S.agents) if ((o.mother === L.id || o.father === L.id) && o.group === g.id && o.age >= 15) bond(S, o, ch, 'enemy', `${fem(ch, 'сверг', 'свергла')} ${fem(L, 'отца', 'мать')}`, 0.6);
  for (const m of sup) if (bondW(m, L) > 0.15 || bondW(L, m) > 0.15) bond(S, L, m, 'enemy', `${fem(m, 'поддержал', 'поддержала')} переворот против меня`, 0.6);
  bio(S, ch, 'coup', `Поднимает переворот и свергает ${nameCase(L, 'accusative')}`); bio(S, L, 'deposed', `${L.sex === 'f' ? 'Свергнута' : 'Свергнут'}: власть в «${g.name}» берёт ${ch.name}`); ch.bioL = g.id; bio(S, ch, 'leader', `Становится вождём «${g.name}»`);
  setLeader(S, g, ch); g.gen++; g.coupCool = S.tick + 1800; g.legit = clamp(sup.length / Math.max(1, cur.length), 0.2, 1); S.stats.coups++;
  bump(L, ch, -0.7); bump(ch, L, -0.3);
  ch.rep = clamp((ch.rep || 0) + ((L.rep || 0) < -0.25 ? 0.15 : -0.12), -1, 1);
  for (const m of sup) { m.res *= 0.4; bump(m, ch, 0.2); }
  const loyal = cur.filter(m => m !== ch && (m.trust[L.id] || 0) > (m.trust[ch.id] || 0));
  for (const m of loyal) bump(m, ch, -0.2);
  if (L.ambition > 0.55 && loyal.length >= 4 && rnd(S) < 0.6 * Math.min(1, 0.3 + fissionP(S, g))) {
    const ng = createGroup(S, L, loyal, g.id);
    S.hostility[key(g.id, ng.id)] = 0.9;
    cev = log(S, 'coup', `Переворот в «${g.name}»: ${ch.name} свергает ${nameCase(L, 'accusative')}. Свергнутый уводит ${loyal.length} ${one(loyal.length) ? 'верного' : 'верных'} и основывает «${ng.name}»`, ch.x, ch.y, g.hue, { why, sides: 1, who: [ch.id, L.id, ...sup.map(m => m.id)], gs: [g.id, ng.id], causes: causes0.length ? causes0 : undefined });
  } else cev = log(S, 'coup', `Переворот в «${g.name}»: ${ch.name} свергает ${nameCase(L, 'accusative')}`, ch.x, ch.y, g.hue, { why, sides: 1, who: [ch.id, L.id, ...sup.map(m => m.id)], gs: [g.id], causes: causes0.length ? causes0 : undefined });
  // the deposed, his grown children and the usurper's chronicle and ties point to the coup
  const id = cev.id; powerEvent(S, g, id); fortCoup(S, g, id); // Б6
  memPower(S, g, { ev: id, tone: 'grief', w: 0.7, what: `переворот, когда ${ch.name} ${fem(ch, 'сверг', 'свергла')} ${nameCase(L, 'accusative')}`, hero: L.id, lin: L.lin });
  mythRewrite(S, g, L, ch, id);
  refBond(S, L, ch, id); refLast(S, ch, 'coup', id); refLast(S, L, 'deposed', id); refLast(S, ch, 'leader', id);
  if (L.group === g.id) powerDeposed(S, L, g, id);
  for (const o of S.agents) if ((o.mother === L.id || o.father === L.id) && o.age >= 15) { refBond(S, o, ch, id); refLast(S, o, 'feud', id); if (o.feud && o.feud.L === ch.id && !o.feud.ev) o.feud.ev = cite(S, id); }
  for (const m of sup) refBond(S, L, m, id);
}

function grievances(S, g, L, ch, sup, n) {
  const r = [];
  if (g.take > 0.18) r.push(`${L.name} забирает себе ${P0(g.take)} общего урожая — доля ${word('take', g.take, null, true)}`);
  const an = avg(sup, m => m.norm);
  if (g.norm < 0.45 && an > 0.55) r.push('урожай делят по положению, а недовольные считают, что делить надо поровну');
  else if (g.norm > 0.6 && an < 0.4) r.push('урожай делят поровну, а самые работящие считают это несправедливым');
  const hungry = sup.filter(m => m.wealth < 0).length;
  if (hungry) r.push(`${hungry} из недовольных ${one(hungry) ? 'голодает' : 'голодают'}`);
  const cold = sup.filter(m => !m.shel).length;
  if (g.home && cold) r.push(`${cold} из них живут без крыши, а дома достались влиятельным`);
  if (g.entropy > 0.9) r.push(`деревня разрослась до ${n} человек, ${stepsWord(g.depth)}, и договориться всё труднее`);
  if (g.legit < 0.45) r.push(`власть ${nameCase(L, 'genitive')} ${g.legit < 0.25 ? 'шаткая' : 'едва терпят'}`);
  { const rs = avg(sup, m => m.res); r.push(`недовольные ${rs > 0.75 ? 'кипят от обиды' : rs > 0.5 ? 'сильно недовольны' : 'ворчат'}`); }
  if ((ch.intr || 0) > 2) r.push(`${ch.name} давно нашёптывает недовольным`);
  if (g.land === 'private') { const landless = sup.filter(m => !g.fields.some(f => f.owner === m.id)).length; if (landless) r.push(`${landless} из недовольных — батраки на чужих полях`); }
  if ((ch.trades || 0) >= 2) r.push(`${ch.name} разбогател на торговле (${ch.trades} ${pl(ch.trades, 'караван', 'каравана', 'караванов')})${ch.wealth > L.wealth ? ' и богаче самого вождя' : ''}`);
  r.push(`${ch.name} ${word('ambition', ch.ambition, ch)}`);
  return sent(r);
}

function power(S, g) {
  let p = 0; for (const id of g.members) { const m = S._a.get(id); p += m.skill * (0.3 + m.energy); }
  return p / (1 + g.entropy * 0.5);
}

function relations(S) {
  const P = S.params, G = S.groups, decay = (0.03 + 0.1 * (1 - P.memory)) * 0.7 /* balance 2026-12-03: enmity cools slower */, MT = memoryTies(S);
  for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
    const A = G[i], B = G[j];
    if (A.dead || B.dead) continue;
    const LA = S._a.get(A.leader), LB = S._a.get(B.leader); if (!LA || !LB) continue;
    const k = key(A.id, B.id), d = Math.hypot(A.cx - B.cx, A.cy - B.cy);
    let h = S.hostility[k] || 0;
    const al = S.alliances.find(x => (x.a === A.id && x.b === B.id) || (x.a === B.id && x.b === A.id));
    if (d < 380) { const dt = 0.07 * ((LA.coop + LB.coop) / 2 - 0.3) - 0.05 * h + (al ? 0.02 : 0); bump(LA, LB, dt); bump(LB, LA, dt); }
    const mutual = ((LA.trust[LB.id] || 0) + (LB.trust[LA.id] || 0)) / 2;
    const rv = ((A.rivals || {})[B.id] || 0) + ((B.rivals || {})[A.id] || 0);
    const contest = Math.min(1.5, rv / 30) + (A.target === B.target ? 0.3 : 0) + (d < 160 ? 0.15 : 0);
    if (A.state && A.state === B.state) h *= 0.5;
    // a personal feud between the two leaders drags their villages into it
    const lf = Math.min(0, bondW(LA, LB)) + Math.min(0, bondW(LB, LA)); if (lf < 0 && d < 450) h += -lf * 0.006;
    if (!al) h += contest * (0.03 + 0.12 * P.scarcity) * (0.5 + (LA.ambition + LB.ambition) / 2) * (0.7 + cdist(A, B)) - 0.08 * Math.max(0, mutual) - 0.02 * Math.min(3, (S.kinTies || {})[k] || 0);
    h -= h * decay; if (al) h *= 0.6;
    // К1: remembered blood keeps the enmity from cooling to nothing; remembered help cools it faster
    const gm = MT.grudge[k]; if (gm && h < GRUDGE_FLOOR * gm.w) { h = GRUDGE_FLOOR * gm.w; S.stats.grudgeHeld = (S.stats.grudgeHeld || 0) + 1; }
    if (MT.thanks[k]) h *= 1 - 0.05 * MT.thanks[k];
    // К3: own people quarrel less, strangers drift apart (moderately)
    if (A.people && B.people) { if (A.people === B.people) h *= 0.98; else if (d < 450) h += 0.008; }
    h = clamp(h, 0, 2);
    if (A.home && B.home) {
      const pa = A.treasury / Math.max(1, A.members.length), pb = B.treasury / Math.max(1, B.members.length);
      if (!al && d < 450) {
        const [poor, rich, Lp] = pa < pb ? [A, B, LA] : [B, A, LB], pp = Math.min(pa, pb), pr = Math.max(pa, pb);
        if (pp < 3 && pr > 10) h += 0.05 * Lp.ambition * (1 + P.scarcity);
        if (poor.famY === Math.floor(S.tick / 360)) h += 0.05;
        if (A.lord === B.id || B.lord === A.id) h += 0.03;
        const bl = (S.borders || {})[k] || 0;
        if (bl) h += Math.min(1, bl / 15) * (0.015 + 0.05 * P.scarcity) * (A.faith && A.faith === B.faith ? 0.5 : 1);
        if (A.faith && B.faith) { if (A.faith === B.faith) { h *= 0.96; bump(LA, LB, 0.01); bump(LB, LA, 0.01); } else h += faithFriction(S, A, B); } // В1: by the stance of the faiths
      }
    } else if (h > 1 && rnd(S) < 0.12) { conflict(S, A, B); h = 0.3; }
    if (A.dead || B.dead) continue;
    if (h < 0.01) delete S.hostility[k]; else S.hostility[k] = h;
    if (!al && mutual + 0.3 * (MT.thanks[k] || 0) + (A.people && A.people === B.people ? 0.1 : 0) > 0.2 && h < 0.3 && d < 450 && rnd(S) < 0.12) {
      S.alliances.push({ a: A.id, b: B.id, since: S.tick });
      const alev = log(S, 'alliance', `«${A.name}» и «${B.name}» заключают союз`, (A.cx + B.cx) / 2, (A.cy + B.cy) / 2, A.hue, { why: `Вожди ${LA.name} и ${LB.name} ${trustWord(mutual)}, а вражды между деревнями почти нет. Союзники не воюют и помогают друг другу в стычках.`, who: [LA.id, LB.id], gs: [A.id, B.id] });
      { const [weak, strong] = A.members.length < B.members.length ? [A, B] : [B, A]; convertForAlliance(S, weak, strong, alev.id); } // В3
    } else if (al && (mutual < -0.05 || h > 0.7)) {
      S.alliances = S.alliances.filter(x => x !== al);
      log(S, 'break', `Союз «${A.name}» и «${B.name}» распадается`, (A.cx + B.cx) / 2, (A.cy + B.cy) / 2, A.hue, { why: mutual < -0.05 ? `Вожди ${LA.name} и ${LB.name} больше не доверяют друг другу.` : 'Деревни снова делят один источник, и вражда пересилила дружбу.', who: [LA.id, LB.id], gs: [A.id, B.id] });
    } else if (al && S.tick - al.since > 720) {
      const [big, sm] = A.members.length >= B.members.length ? [A, B] : [B, A];
      const sL = S._a.get(sm.leader), bL = S._a.get(big.leader);
      // villages give up their own name only for a reason: too small to hold out, a threat, hunger, or kin on the other side;
      // a village that split off does not go back within ten years
      const nS = sm.members.length, reason = nS < 12 || (sm.threat || 0) > 0.5 || sm.treasury < nS * 1.5 || ((S.kinTies || {})[key(big.id, sm.id)] || 0) >= 3;
      const fresh = sm.motherG === big.id && S.tick - sm.founded < 360 * 10;
      if (reason && !fresh && !sm.monastery && !big.monastery && big.members.length >= nS * 2 && (sL.trust[bL.id] || 0) > 0.3 && rnd(S) < 0.004) merge(S, big, sm);
    }
  }
  for (const g of G) { g.rivals = {}; g.press = 0; }
}

function conflict(S, A, B) {
  const ally = g => S.alliances.filter(x => x.a === g.id || x.b === g.id).map(x => S._g.get(x.a === g.id ? x.b : x.a)).filter(Boolean);
  const aA = ally(A), aB = ally(B);
  const pA = power(S, A) + aA.reduce((s, g) => s + power(S, g) * 0.3, 0);
  const pB = power(S, B) + aB.reduce((s, g) => s + power(S, g) * 0.3, 0);
  const winA = rnd(S) < pA * pA / (pA * pA + pB * pB);
  const node0 = nodeOf(S, A.target === B.target ? A.target : null);
  const LA0 = S._a.get(A.leader), LB0 = S._a.get(B.leader), mut0 = ((LA0.trust[LB0.id] || 0) + (LB0.trust[LA0.id] || 0)) / 2;
  const W = winA ? A : B, Lg = winA ? B : A, wAl = winA ? aA : aB;
  const loot = Lg.treasury * 0.5; W.treasury += loot; Lg.treasury -= loot;
  transferTools(Lg, W, (Lg.tools || 0) * 0.3);
  Lg.avoid[Lg.target] = S.tick + 360;
  const WL = S._a.get(W.leader), LL = S._a.get(Lg.leader);
  bump(WL, LL, -0.3); bump(LL, WL, -0.35); bond(S, LL, WL, 'rival', 'отбил наш промысел', 0.4);
  for (const g of wAl) { const al = S._a.get(g.leader); if (al) bump(al, LL, -0.15); }
  let def = 0;
  for (const m of Lg.members.map(id => S._a.get(id))) {
    if (!m) continue;
    m.energy = Math.max(0.05, m.energy - 0.12);
    if (m.id !== Lg.leader) { bump(m, LL, -0.08); if ((m.trust[LL.id] || 0) < 0.05 && rnd(S) < 0.25) { join(S, m, W, W.leader); def++; } }
  }
  S.stats.conflicts++;
  pickTarget(S, Lg.dead ? W : Lg);
  const n = nodeOf(S, W.target) || { x: (A.cx + B.cx) / 2, y: (A.cy + B.cy) / 2 };
  const pw = winA ? pA : pB, pl = winA ? pB : pA;
  const why = sent([node0 ? 'обе деревни кормятся у одного угодья' : 'деревни соседствуют и перехватывают друг у друга добычу на промысле', node0 && node0.amt / node0.cap < 0.35 ? 'источник почти исчерпан' : '', S.params.scarcity > 0.6 ? 'ресурсов в мире мало' : '', mut0 < -0.2 ? 'вожди давно не доверяют друг другу' : '', pw >= pl ? `победитель сильнее в ${(pw / Math.max(0.1, pl)).toFixed(1)} раза` : 'победил более слабый: в стычке решает и случай', wAl.length ? 'победителям помогли союзники' : '']);
  log(S, 'conflict', `Стычка за источник: «${W.name}» берёт верх над «${Lg.name}»${def ? (one(def) ? `, ${def} проигравший переходит к победителям` : `, ${def} проигравших переходят к победителям`) : ''}${wAl.length ? ' при поддержке союзников' : ''}`, n.x, n.y, W.hue, { why, who: [WL.id, LL.id], gs: [W.id, Lg.id], big: W.members.length + Lg.members.length >= 8 });
}

function merge(S, big, sm) {
  const sL = S._a.get(sm.leader), bL0 = S._a.get(big.leader);
  const al0 = S.alliances.find(x => (x.a === big.id && x.b === sm.id) || (x.a === sm.id && x.b === big.id));
  const why = `Союз длился ${yrs(Math.round((S.tick - (al0 ? al0.since : S.tick)) / 360))}. «${big.name}» как минимум вдвое больше, а ${sL.name} ${(sL.trust[bL0.id] || 0) > 0.6 ? 'верит как себе' : 'доверяет'} ${nameCase(bL0, 'dative')}. Малой деревне выгоднее влиться, чем стоять отдельно.`;
  if (S.arch && S.arch[sm.id]) S.arch[sm.id].into = big.id;
  if (S.own) for (let c = 0; c < S.own.length; c++) if (S.own[c] === sm.id) S.own[c] = big.home ? big.id : 0; // a band without a village cannot hold land
  for (const id of sm.members) {
    const m = S._a.get(id); m.group = big.id; m.role = 'member';
    if (m.id === sL.id) m.boss = big.leader;
    big.members.push(id);
  }
  big.treasury += sm.treasury; sm.treasury = 0; sm.members = [];
  big.wood += sm.wood || 0; big.stone += sm.stone || 0; sm.wood = sm.stone = 0;
  transferTools(sm, big, sm.tools); transferCraftStocks(sm, big, 1);
  big.goats = (big.goats || 0) + (sm.goats || 0); sm.goats = 0; // Б2: the herd comes with its owners
  combineAnimalStores(big, sm);
  dissolve(S, sm, true); restructure(S, big); S.stats.merges++;
  log(S, 'merge', `«${sm.name}» входит в состав «${big.name}». Теперь там ${big.members.length} человек`, big.cx, big.cy, big.hue, { why, who: [bL0.id, sL.id], gs: [big.id, sm.id] });
}

const shortName = g => g.name.split(' ').slice(1).join(' ') || g.name;
function rootOf(S, g) { let r = g, k = 0; while (r.lord && k++ < 8) { const l = S._g.get(r.lord); if (!l || !l.home) break; r = l; } return r; }
function protection(S) {
  for (const g of S.groups) {
    // a small village that was raided or went hungry seeks a strong neighbour's hand
    const pressed = (g.threat || 0) >= 0.2 || S.tick - (g.raided || -1e9) < 360 * 3 || g.famY >= Math.floor(S.tick / 360) - 2;
    if (!g.home || g.lord || g.members.length > 12 || !pressed || S.groups.some(o => o.lord === g.id)) continue;
    const L = S._a.get(g.leader); if (!L) continue;
    let best = null, bv = 0;
    for (const o of S.groups) {
      if (o === g || !o.home || o.lord || o.members.length < g.members.length * 2) continue;
      const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d > 380) continue;
      const LO = S._a.get(o.leader); if (!LO) continue;
      const tr = (L.trust[LO.id] || 0) + (S.routes[key(g.id, o.id)] ? 0.2 : 0) + (o.faith && o.faith === g.faith ? 0.2 : 0) - (S.hostility[key(g.id, o.id)] || 0);
      const v = tr * o.members.length / (1 + d / 200);
      if (tr > 0.15 && v > bv) { bv = v; best = o; }
    }
    if (!best || rnd(S) > 0.35) continue;
    g.lord = best.id; g.tribRate = 0.012; convertForAlliance(S, g, best); // В3
    const LO = S._a.get(best.leader);
    const pe = log(S, 'state', `«${g.name}» просит покровительства «${best.name}» и становится её вассалом`, g.home.x, g.home.y, best.hue, { why: sent([`маленькой деревне (${g.members.length} чел.) ${(g.threat || 0) > 0.6 ? 'всерьёз угрожают' : 'угрожают'} соседи`, `«${best.name}» сильнее вдвое и ей доверяют${S.routes[key(g.id, best.id)] ? ': они давно торгуют' : ''}${best.faith && best.faith === g.faith ? ', и вера у них одна' : ''}`, 'за защиту вассал платит половину обычной дани', LO ? `покровитель — ${LO.name}` : '']), gs: [g.id, best.id] });
    instMark(S, g, pe.id); instMark(S, best, pe.id);
    for (const h of lineHeads(S, g)) bio(S, h, 'tribute', `«${g.name}» уходит под руку «${best.name}» и платит ей дань за защиту`, pe.id);
  }
}
function states(S) {
  protection(S);
  const vill = S.groups.filter(g => g.home);
  const uf = new Map(); const find = x => { while (uf.get(x) !== x) { uf.set(x, uf.get(uf.get(x))); x = uf.get(x); } return x; };
  for (const g of vill) uf.set(g.id, g.id);
  for (const g of vill) { const r = rootOf(S, g); if (r !== g) uf.set(find(g.id), find(r.id)); }
  const confed = new Set();
  for (const al of S.alliances) {
    const A = S._g.get(al.a), B = S._g.get(al.b);
    if (!A || !B || !A.home || !B.home || S.tick - al.since < 360 * 10) continue; // a confederation is a long alliance, not a passing one
    const ra = find(A.id), rb = find(B.id); if (ra !== rb) { uf.set(ra, rb); confed.add(rb); confed.add(ra); }
  }
  const sets = new Map();
  for (const g of vill) { const r = find(g.id); if (!sets.has(r)) sets.set(r, []); sets.get(r).push(g); }
  const old = S.states || [], next = [];
  S.sarch = S.sarch || {};
  const taken = new Set(); // each old state continues in at most one new one
  for (const mem of sets.values()) {
    const pop = mem.reduce((s2, g) => s2 + g.members.length, 0), terr = mem.reduce((s2, g) => s2 + (g.terr || 0), 0);
    const roots = mem.filter(g => !g.lord || !mem.some(o => o.id === g.lord));
    // a state keeps its capital while that village stays in it and on top; only then does it pass to the largest
    const oldCap = roots.find(g => old.some(o => o.cap === g.id && !taken.has(o.id)));
    const cap = oldCap || roots.sort((a, b) => b.members.length - a.members.length)[0] || mem[0];
    const vass = mem.filter(g => g.lord).length;
    let type = null;
    if (mem.length >= 2) type = vass && cap.dynasty ? 'Королевство' : vass && mem.length - vass <= 1 ? 'Держава' : 'Конфедерация';
    else if (cap.members.length >= ((old.find(o => o.cap === cap.id && o.type === 'Город-государство')) ? 30 : 40) && (cap.terr || 0) >= 70) type = 'Город-государство';
    if (!type) continue;
    const share = o => o.members.filter(id => mem.some(g => g.id === id)).length;
    const prev = old.find(o => !taken.has(o.id) && o.cap === cap.id) || old.find(o => !taken.has(o.id) && share(o) > o.members.length / 2) || old.filter(o => !taken.has(o.id) && share(o) > 0).sort((a, b) => share(b) - share(a))[0];
    if (prev) taken.add(prev.id);
    const faiths = new Set(mem.map(g => g.faith).filter(Boolean)), f1 = faiths.size === 1 && mem.every(g => g.faith) ? S.faiths[[...faiths][0]] : null;
    const L = S._a.get(cap.leader);
    const name = prev && prev.type === type && prev.cap === cap.id ? prev.name : type === 'Королевство' ? `Королевство ${cap.dynName || (L ? L.name : shortName(cap))}` : type === 'Держава' ? `Держава ${shortName(cap)}` : type === 'Город-государство' ? `Город ${shortName(cap)}` : f1 ? `Союз ${f1.name.replace('культ ', 'культа ')}` : `Союз ${shortName(cap)}`;
    const st = { id: prev ? prev.id : 's' + (S.nextId++), name, type, cap: cap.id, members: mem.map(g => g.id), pop, terr, founded: prev ? prev.founded : S.tick, hue: cap.hue };
    next.push(st);
    if (!prev) {
      log(S, 'state', `Рождается государство: «${name}», ${mem.length > 1 ? `${mem.length} ${pl(mem.length, 'деревня', 'деревни', 'деревень')}, ` : ''}${pop} чел.`, cap.home.x, cap.home.y, cap.hue, { first: !S.firstState, why: sent([type === 'Королевство' || type === 'Держава' ? `«${cap.name}» держит ${vass} ${pl(vass, 'данника', 'данников', 'данников')}: власть стоит на завоевании и дани` : type === 'Конфедерация' ? `деревни дольше восьми лет в союзе${f1 ? ` и молятся одному богу: ${f1.name}` : ''}, они защищают друг друга и не воюют между собой` : `«${cap.name}» разрослась до ${cap.members.length} человек и ${cap.terr} клеток земли`, `столица — «${cap.name}»`, L ? `правит ${L.name}` : '']), gs: mem.map(g => g.id), who: L ? [L.id] : [] });
      S.firstState = true; S.stats.states = (S.stats.states || 0) + 1;
    } else {
      const added = mem.filter(g => !prev.members.includes(g.id));
      if (added.length) log(S, 'state', `«${name}» прирастает: ${added.map(g => `«${g.name}»`).join(', ')}`, added[0].home.x, added[0].home.y, cap.hue, { why: added.some(g => g.lord) ? 'Новые земли добыты войной и обложены данью.' : 'Новые члены вступили в союз после долгой дружбы.', gs: [cap.id, ...added.map(g => g.id)] });
      if (prev.type !== type) log(S, 'state', `«${prev.name}» становится «${name}»`, cap.home.x, cap.home.y, cap.hue, { why: type === 'Королевство' ? 'Правящий род столицы ввёл наследование: держава превращается в королевство.' : type === 'Конфедерация' ? 'Данники вырвались на свободу, но союз остался.' : 'Устройство государства изменилось.', gs: [cap.id] });
    }
    S.sarch[st.id] = { name: st.name, type, founded: st.founded, end: null, peak: Math.max(pop, (S.sarch[st.id] || {}).peak || 0) };
  }
  for (const o of old) if (!next.some(n => n.id === o.id)) {
    const cap = S._g.get(o.cap), yrs0 = Math.round((S.tick - o.founded) / 360);
    if (S.sarch[o.id]) S.sarch[o.id].end = S.tick;
    log(S, 'state', `«${o.name}» распадается спустя ${yrs(Math.max(1, yrs0))}`, cap && cap.home ? cap.home.x : undefined, cap && cap.home ? cap.home.y : undefined, o.hue, { why: sent([!cap ? 'столица исчезла' : cap.lord ? 'столица сама попала под чужую власть' : o.type === 'Город-государство' ? `город обезлюдел: в «${cap.name}» осталось ${cap.members.length} человек` : 'данники восстали или союз распался', `на пике в нём жило ${(S.sarch[o.id] || {}).peak || o.pop} человек`]), gs: o.members.filter(id => S._g.has(id)) });
  }
  S.states = next;
  for (const g of S.groups) g.state = null;
  for (const st of next) for (const id of st.members) { const g = S._g.get(id); if (g) g.state = st.id; }
}
// the institutional base of a regime: what a law, a coup or a conquest changes; trade and inequality are its flavour
const regimeBase = g => [g.dynasty ? 'h' : '', g.gov === 'assembly' ? 'a' : '', g.land === 'private' ? 'p' : '', g.priestRule ? 'r' : '', g.lord ? 'v' : '', g.code || ''].join('');
function regime(S, g) {
  const n = g.members.length, mem = g.members.map(id => S._a.get(id)).filter(Boolean), L = S._a.get(g.leader);
  if (!g.home) return { type: 'Кочевая ватага', c: 0.3, b: 0.5, gi: 0, vass: 0 };
  const gi = gini(mem.map(m => m.wealth));
  const c = clamp(0.3 * clamp((g.take - 0.05) / 0.3, 0, 1) + 0.2 * clamp((g.depth - 1) / 3, 0, 1) + 0.25 * gi + 0.15 * (1 - g.norm) + (g.dynasty ? 0.15 : 0) + (g.priestRule ? 0.05 : 0), 0, 1);
  const vass = S.groups.filter(o => o.lord === g.id).length;
  const guards = mem.filter(m => m.job === 'guard' || m.war).length / Math.max(1, n);
  const crafters = mem.filter(m => m.job === 'craft' || m.job === 'trade' || m.car).length / Math.max(1, n);
  const comm = clamp(Math.min(1, (g.trades || 0) / 25) * 0.6 + (g.workshop ? 0.15 : 0) + crafters * 1.5, 0, 1);
  const force = clamp((g.warsWon || 0) * 0.2 + vass * 0.3 + guards * 1.8 + (g.walls ? 0.1 : 0), 0, 1);
  const b = clamp(0.5 + 0.5 * (comm - force), 0, 1);
  const rich = mem.slice().sort((x, y) => y.wealth - x.wealth)[0];
  const merchantRule = !!(rich && L && rich !== L && (rich.trades || 0) >= 3 && rich.wealth > L.wealth * 1.3);
  let type;
  if (n < 5) type = 'Хутор';
  else if (g.priestRule) type = 'Теократия';
  else if (vass >= 1 && b < 0.55) type = 'Держава данников';
  else if (g.gov === 'assembly' && g.dynasty) type = 'Вождь с советом';
  else if (g.gov === 'assembly') type = b > 0.62 ? 'Торговая республика' : 'Вечевая республика';
  else if (g.land === 'private' && (landTop(g) || {}).share > 0.35) type = (g.dynasty || c > 0.55) ? 'Феодальное княжество' : 'Земельная знать';
  else if (g.dynasty) type = c > 0.55 ? 'Наследственное княжество' : 'Родовая община';
  else if (b > 0.62) type = c > 0.5 || merchantRule ? 'Купеческая олигархия' : 'Вольная торговая община';
  else if (b < 0.38) type = c > 0.5 ? 'Военная деспотия' : 'Воинское братство';
  else type = c > 0.6 ? 'Вождество' : c < 0.33 ? 'Община равных' : 'Земледельческая община';
  const why = sent([
    `власть ${c > 0.6 ? 'сосредоточена в одних руках' : c < 0.35 ? 'размыта' : 'распределена умеренно'}: вождь берёт себе ${P0(g.take)} общего урожая, ${stepsWord(g.depth)}, ${gi > 0.5 ? 'богатые и бедные живут очень по-разному' : gi > 0.3 ? 'есть богатые и бедные' : 'живут примерно одинаково'}${g.norm < 0.4 ? ', делят по положению' : g.norm > 0.6 ? ', делят поровну' : ''}`,
    `опора ${b > 0.62 ? 'на торговлю и ремесло' : b < 0.38 ? 'на силу' : 'смешанная'}: ${g.trades || 0} ${pl(g.trades || 0, 'сделка', 'сделки', 'сделок')}${g.workshop ? ', мастерская' : ''}${g.warsWon ? `, побед ${g.warsWon}` : ''}${vass ? `, данников ${vass}` : ''}${guards > 0.1 ? `, в страже каждый ${Math.max(2, Math.round(1 / guards))}-й` : ''}`,
    g.coin ? 'в ходу монета' : '', (() => { const b = g.members.filter(id => { const m = S._a.get(id); return m && m.bond; }).length; return b ? `в кабале ${b} ${pl(b, 'человек', 'человека', 'человек')}` : ''; })(),
    g.gov === 'assembly' ? 'решения принимает вече' : '', g.land === 'private' ? `поля в частной собственности${landTop(g) ? `, у крупнейшего хозяина ${P0(landTop(g).share)} земли` : ''}` : '',
    g.dynasty ? `правит династия ${g.dynName}` : '', g.priestRule ? 'правит бывший жрец' : '', merchantRule ? `богатейший — купец ${rich.name}, он богаче вождя` : ''
  ]);
  return { type, c, b, gi, vass, merchantRule, why };
}
function yearly(S) {
  archiveGC(S);
  ageYear(S);
  oldYear(S);
  circleYear(S);
  newsShipYear(S);
  omenYear(S);
  sayingYear(S);
  customsYear(S);
  droughtYear(S);
  for (const g of S.groups) { g.cross12 = g.cross || 0; g.cross = 0; }
  for (const a of S.agents) ageTemper(S, a);
  roomYear(S);
  plagueYear(S);
  territories(S);
  states(S);
  for (const g of S.groups) {
    if (!g.home) continue;
    const r = regime(S, g);
    g.rhist = g.rhist || []; const lp = g.rhist[g.rhist.length - 1]; g.rhist.push(lp ? [+(lp[0] * 0.6 + r.c * 0.4).toFixed(3), +(lp[1] * 0.6 + r.b * 0.4).toFixed(3)] : [+r.c.toFixed(3), +r.b.toFixed(3)]); if (g.rhist.length > 30) g.rhist.shift();
    if (g.members.length < 6) { g.rcand = null; continue; }
    if (!g.rtype) { g.rtype = r.type; g.rT = S.tick; g.rBase = regimeBase(g); continue; }
    if (r.type === g.rtype) { g.rcand = null; continue; }
    // the regime changes with history (П4): at once after a law, a coup, a conquest or a revolt; otherwise only when the
    // new order has held for ten years, so a few more trades in a good year do not relabel a village
    const base = regimeBase(g), cause = base !== g.rBase && g.instT && g.instT > (g.rT || 0) && g.instEv && eventById(S, g.instEv) ? g.instEv : null;
    if (!cause) { if (g.rcand !== r.type) { g.rcand = r.type; g.rcandT = S.tick; continue; } if (S.tick - g.rcandT < 360 * 10) continue; }
    const from = g.rtype; g.rtype = r.type; g.rcand = null; g.rT = S.tick; g.rBase = base;
    const rev = log(S, 'regime', `«${g.name}» меняет строй: ${from.toLowerCase()} → ${r.type.toLowerCase()}`, g.home.x, g.home.y, g.hue, { why: r.why + (cause ? '' : ' Перемена копилась десять лет.'), gs: [g.id], who: [g.leader], causes: cause ? [cause] : undefined, drift: !cause });
    (g.regimes || (g.regimes = [])).push([S.tick, r.type, rev.id]); if (g.regimes.length > 8) g.regimes.shift();
  }
  for (const g of S.groups) { villageYear(S, g); memoryYear(S, g); mythYear(S, g); }
  for (const g of S.groups) for (const id of g.members) { const a = S._a.get(id); if (a && !a.home0) setHome0(S, a, g); }
  cultureYear(S);
  faithYear(S);
  faithMoves(S);
  waysYear(S); // Л6: the roads people take and their names
  meetYear(S); // Б5: the people's assembly, the fairs
  holyYear(S); // Б7: shrine forms, sketes and monasteries, chapels by the pilgrim ways
  ironYear(S); // Б4б: heirs of workshops, apprentices, iron dependence, ships from over the sea
  for (const g of S.groups) if (g.home && !g.dead) heroCults(S, g);
  if (S.tick % 3600 === 0) era(S);
}
function era(S) {
  const t1 = S.tick, t0 = t1 - 3600, st = S.stats, p = S.eraStats || {};
  const nG = Math.max(1, S.groups.length / 7), pe = S.eraEvc || {}, d = k => ((st[k] || 0) - (p[k] || 0)) / nG, c = ty => ((S.evc || {})[ty] || 0) - (pe[ty] || 0);
  const th = [['Эпоха войн', d('wars') * 3 + d('conquests') * 4 + d('revolts') * 3 + d('raids')], ['Эпоха торговли', d('trades') / 10 + c('route') * 1.2], ['Мор', c('plague') * 5], ['Смута', d('coups') * 2 + d('schisms') * 1.2 + c('crisis') * 2 / nG], ['Время строителей', Math.min(14, (c('settle') + c('tech') + c('milestone') * 0.3) / nG) * (t0 === 0 ? 1.5 : 0.8)], ['Время веры и законов', (c('faith') * 3 + c('law') * 3) / Math.sqrt(nG)], ['Голодные годы', c('famine') * 3 / nG]];
  th.sort((a, b) => b[1] - a[1]);
  const theme = th[0][1] >= 3 ? th[0][0] : 'Тихие годы';
  const big = S.groups.slice().sort((a, b) => b.members.length - a.members.length)[0];
  const fallen = Object.values(S.arch || {}).filter(a => a.end && a.end > t0 && a.end <= t1 && a.end - a.founded > 1800).map(a => `«${a.name}»`).slice(0, 3);
  const pop0 = S.eraPop || 60, pop1 = S.agents.length, nf = new Set(S.groups.map(g => g.faith).filter(Boolean)).size;
  const y0 = Math.round(t0 / 360), y1 = Math.round(t1 / 360) - 1;
  log(S, 'era', `Годы ${y0}–${y1}: ${theme.toLowerCase()}`, undefined, undefined, 0, { why: sent([
    `население ${pop0} → ${pop1}`,
    `сделок ${d('trades')}, походов ${d('wars')}, переворотов ${d('coups')}, расколов ${d('schisms')}${c('famine') ? `, голодных зим ${c('famine')}` : ''}`,
    big ? `сильнейшая — «${big.name}» (${big.members.length} чел., ${regime(S, big).type.toLowerCase()})` : '',
    fallen.length ? `сошли со сцены: ${fallen.join(', ')}` : '',
    nf ? `вер в мире: ${nf}` : '', S.groups.some(g => g.dynasty) ? `династий: ${S.groups.filter(g => g.dynasty).length}` : ''
  ]), gs: big ? [big.id] : [] });
  // only the counters: a shallow copy would share nested stats with the live ones, and a reload would part them
  S.eraStats = Object.fromEntries(Object.entries(st).filter(([, v]) => typeof v === 'number')); S.eraPop = pop1; S.eraEvc = Object.assign({}, S.evc || {});
}
function gini(vals) {
  const v = vals.map(x => Math.max(0, x)).sort((a, b) => a - b), n = v.length;
  const s = v.reduce((a, b) => a + b, 0); if (!n || !s) return 0;
  let c = 0; v.forEach((x, i) => c += (i + 1) * x);
  return (2 * c) / (n * s) - (n + 1) / n;
}

function sample(S) {
  const h = S.hist, gs = S.groups;
  let ew = 0, en = 0; for (const g of gs) { ew += g.entropy * g.members.length; en += g.members.length; }
  h.pop.push(popOf(S)); h.groups.push(gs.length); h.entropy.push(en ? ew / en : 0);
  h.gini.push(gini(S.agents.map(a => a.wealth)));
  if (!h.gs) { h.gs = []; h.solo = []; }
  if (!h.pf) { h.pf = []; h.pw = []; h.ps = []; h.pt = []; }
  const pr = S.price || { food: 1, wood: 1.5, stone: 2.5, tools: 6 };
  h.pf.push(+pr.food.toFixed(3)); h.pw.push(+pr.wood.toFixed(3)); h.ps.push(+pr.stone.toFixed(3)); h.pt.push(+pr.tools.toFixed(3));
  h.gs.push(gs.flatMap(g => [g.id, g.members.length])); h.solo.push(S.agents.filter(a => !a.group).length); h.big.push(gs.reduce((m, g) => Math.max(m, g.members.length), 0));
  for (const k in h) if (h[k].length > 720) h[k].shift();
}

function shock(S, kind) {
  const big = S.groups.slice().sort((a, b) => b.members.length - a.members.length);
  if (kind === 'drought') { S.drought = S.tick + 360; log(S, 'shock', 'Засуха: источники восстанавливаются втрое медленнее целый год', undefined, undefined, 0, { why: 'Это ваш шок. Смотрите, кто первым начнёт голодать, где вырастет обида и где вспыхнет вражда за оставшееся.' }); }
  if (kind === 'land') {
    let x = 500, y = 500, t = 0;
    do { x = 80 + rnd(S) * 840; y = 80 + rnd(S) * 840; } while (t++ < 200 && S.nodes.some(n => Math.hypot(n.x - x, n.y - y) < 150));
    S.nodes.push({ id: S.nextId++, x, y, amt: 90, cap: 90 });
    if (S.nodes.length > 14) S.nodes.shift();
    S._nodesById = null;
    log(S, 'shock', 'Открыт новый богатый источник', x, y, 45, { why: 'Новый ресурс меняет баланс сил: кто дотянется до него первым, тот усилится.' });
  }
  if (kind === 'strangers') {
    const avgNorm = S.agents.reduce((s, a) => s + a.norm, 0) / Math.max(1, S.agents.length);
    const side = rnd(S) < 0.5 ? 0 : 1, ids = [];
    for (let i = 0; i < 15; i++) ids.push(spawn(S, 'out', { side, culture: () => ({ norm: clamp(1 - avgNorm + gauss(S) * 0.15, 0, 1), ambition: clamp(0.75 + gauss(S) * 0.2, 0, 1), coop: clamp(0.55 + gauss(S) * 0.2, 0, 1), wealth: 6 }) }));
    for (const a of ids) for (const b of ids) if (a !== b) a.trust[b.id] = 0.4;
    log(S, 'shock', `С ${side === 0 ? 'востока' : 'запада'} приходят 15 чужаков со своими нормами`, side === 0 ? 960 : 40, 500, 0, { why: 'Их понятие справедливости противоположно здешнему, они рвутся к власти и держатся друг друга. Скорее всего, они сплотятся в свою общину и начнут спорить за землю и добычу.', who: ids.map(a => a.id) });
  }
  if (kind === 'decap' && big[0]) {
    removeAgent(S, S._a.get(big[0].leader), 'vanish');
    // A shock can trigger a wake outside step(), before the next snapshot.
    resolveBeerDeaths(S);
  }
  if (kind === 'rumor' && big[1]) {
    const A = big[0], B = big[1], LA = S._a.get(A.leader), LB = S._a.get(B.leader);
    bump(LA, LB, -0.6); bump(LB, LA, -0.6);
    S.hostility[key(A.id, B.id)] = (S.hostility[key(A.id, B.id)] || 0) + 0.8;
    log(S, 'shock', `Слух: «${A.name}» будто бы готовит удар по «${B.name}»`, (A.cx + B.cx) / 2, (A.cy + B.cy) / 2, 0, { why: `Вожди ${LA.name} и ${LB.name} резко перестали доверять друг другу, вражда выросла. Дальше всё решит их характер.`, who: [LA.id, LB.id], gs: [A.id, B.id] });
  }
}

function serialize(S) {
  return JSON.stringify(S, (k, v) => k[0] === '_' ? undefined : k === 'trailGround' ? packTrailGround(v) : v);
}
function restore(str) {
  const S = JSON.parse(str); index(S);
  S.wind ||= newWind(S);
  if (!S.forest) forestInit(S);
  S.forestStools ??= {};
  S.forestBranches ??= initialBranches(S);
  S.deposits ??= geology(S);
  if (!Number.isInteger(S.minute) || S.minute < 0 || S.minute >= DAY_MINUTES) S.minute = 0;
  for (const g of S.groups) {
    initCrafts(g);
    if (!g.home) { initBuildings(g); continue; }
    if (g.plan && !g.plan.street) g.plan.street = streetFor(S, g);
    if (g.wallPlan) {
      const { segments, gates, built } = g.wallPlan;
      if (segments.length) (g.fortifications ||= []).push({ id: 'old:' + g.id, kind: 'palisade', segments, gates, built, height: 5.5 });
      delete g.wallPlan;
    }
    if (g.site?.kind === 'walls') {
      g.wood += g.site.wood || 0;
      g.site = null;
    }
    initBuildings(g);
  }
  restoreBridgeBuildings(S);
  if (S.trailGround) S.trailGround = unpackTrailGround(S.trailGround, S);
  else {
    trailsInit(S);
    projectTrails(S, S.trails);
  }
  return S;
}

return { MODEL, SHORES, landingView, AGES, ageView, epitaph, OLD_TALE, oldView, CIRCLE_WORD, circleView, OMEN_WORD, omenView, SAYINGS, sayingsView, sayingFor, dryApproaches, walkPoints, seaFishingView, seaBoatPosition, riverFishingView, riverFishingChildPosition, ironView, captivesView, depositView, craftView, depositsNear, ironOf, saltOf, holyView, SHRINE_FORM, meetView, plantingsView, fortView, WAY_KIND, wayView, MILL_OWNER, millView, TRAIL_STEP, trailView, CLEAR_WORD, woodlandView, PLAN_KIND, planView, planGeometry, townView, houseView, TOWN, sheltersView, SHELTER, plotCandidates, FOREST_STAGE, forestPlot, clearanceOf, GOAT_VALUE, herdView, livestockView, LIVESTOCK, BUILD_KINDS, BEER_KIND, placeBy, HOUSE_KIND, YARD_OUT, houseWord, yardView, yardLayout, ROOF, roofView, FAITH_CHAR, ISLANDS, CLIMATES, seasonOf, ORIGINS, CULT, cultWord, cultSim, COLOR_HEX, COLOR_PEOPLE, witnesses, CASE_LABEL, householdView, villageHistory, storyOf, familyOf, storyWhy, personOf, dayWords, TRAITS, VILLAGE, word, statusLvl, repLvl, trustWord, hostWord, stepsWord, resWhy, GOAL_NAME, GOAL_OUT, nameCase, clanName, linMembers, linHead, linShare, sidesOf, topFates, dramaMeasure, turnKind, bondLabel, eventById, housemates, DAY_MINUTES, CELL_METRES, daylightHours, prepareDay, commitPreparedDay, queueDayIntent, cancelDayIntent, dayIntentView, advanceMinutes, eventTime, routinePosition, routineDoing, kidPlanKeys, LIFE_WORD, LIFE_POSE, newWorld, step: advanceDay, shock, serialize, restore, propose, judgeDeal, dealView, DEAL_WHY, setHero, heroKnowledge, knowsEv, KNOW_HOW, rightsOf, RIGHT_WORD, date, key, gini, regime, landTop, popOf, kin, kidsOf, groupName };

// Opt-in observations for the Node audit. They never affect a simulation decision.
function noteAgeExit(S, a, why) {
  const audit = S.ageAudit;
  const unobserved = why === 'emigr' || why === 'move' || why === 'vanish';
  if (!unobserved && a.age >= 15) {
    audit.adultDeaths++;
    audit.ageAtDeath += a.age;
  }
  if (!(a.bornT > 0 && a.bornT <= audit.lastBirthTick)) return;
  if (S.tick - a.bornT >= 60 * 360) audit.reached60++;
  else if (unobserved) audit.leftBefore60++;
}
})();
if (typeof module !== 'undefined') module.exports = SIM;
