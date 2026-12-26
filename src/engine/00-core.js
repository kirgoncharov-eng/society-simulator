const SYL = ['ар','вен','ли','мир','та','ро','эл','ка','дан','ис','ор','ну','са','вел','ин','то','ри','ла','мэ','зор','ан','ви','лей','дар','ми','ту','ре','ол','фа','ям','бо','се','ха','ют'];
const T_EG = ['Круг','Община','Братство','Артель','Совет'];
const T_HI = ['Дом','Орден','Престол','Дело','Удел']; // СХ.5: «Удел» вместо чужого этому миру «Синдиката»
// model version: bump on any change that alters how worlds unfold (the page shows it, cached atlases are dropped)
const MODEL = { v: 'm98', date: '2026-12-25', note: 'Женятся и растят детей только взрослые: с восемнадцати, а в деревне обычно с девятнадцати' };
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
// «на 21 едока, на 24 едока, на 26 едоков» (but «на 3 едоков»: only a compound number keeps the short form)
const fewOf = n => one(n) || (n > 20 && n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14)), eatersW = n => (fewOf(n) ? 'едока' : 'едоков');
const yrs = n => `${n} ${one(n) ? 'год' : (n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14)) ? 'года' : 'лет'}`;
const P0 = v => Math.round(v * 100) + '%';
const avg = (arr, f) => arr.length ? arr.reduce((s, m) => s + f(m), 0) / arr.length : 0;
const sent = parts => { const t = parts.filter(Boolean).join('; '); return t ? t[0].toUpperCase() + t.slice(1) + '.' : ''; };
const key = (a, b) => a < b ? a + '|' + b : b + '|' + a;
const date = (t, climate) => `г.${Math.floor(t / 360)} · ${SEASON[seasonOf(t, climate)]}`;
// «до …» in plain words: «до лета года 2» — the same season and year the clock on the screen shows
const dateTo = (t, climate) => `${['зимы', 'весны', 'лета', 'осени'][seasonOf(t, climate)]} года ${Math.floor(t / 360)}`;
// The chronicle of a world nobody plays (no hero, or a hero who only looks) stays byte for byte as it was, words too
// (tools/world-same-check, season-check). The plain words are for the player: «до лета года 2», «свидетели» for «видоки»
const plainW = S => !!(S.hero && S.hero.decide);
const termW = (S, t) => plainW(S) ? dateTo(t, S.climate) : date(t, S.climate);
const witW = (S, of) => plainW(S) ? (of ? 'свидетелей' : 'свидетели') : of ? 'видоков' : 'видоки';

function index(S) {
  S._a = new Map(S.agents.map(a => [a.id, a]));
  S._g = new Map(S.groups.map(g => [g.id, g]));
  S._agentsById = [];
  S._groupsById = [];
  for (const a of S.agents) S._agentsById[a.id] = a;
  for (const a of S.guests || []) S._a.set(a.id, S._agentsById[a.id] = a); // 58-sea: they are here, but this world does not live their life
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
    if (a.obsess) keep.add(a.obsess.ev);
    goalRefs(a.goals);
  }
  for (const l of S.legends || []) { refs(l.bio); goalRefs(l.goals); }
  for (const id in S.shades || {}) refs(S.shades[id].bio); // the chronicle of the dead, while someone still names them
  for (const id of S.secrets || []) keep.add(id);
  if (S.secretsP) confidenceRefs(S, keep);
  for (const d of S.deals || []) { if (d.ev) keep.add(d.ev); if (d.builtEv) keep.add(d.builtEv); if (d.endEv) keep.add(d.endEv); if (d.partner && d.partner.endEv) keep.add(d.partner.endEv); if (d.breach) { for (const k of ['ev', 'suitEv', 'respEv']) if (d.breach[k]) keep.add(d.breach[k]); } } // КМ1.1, КМ1.6, КМ2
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
  for (const p of S.places || []) {
    if (p.ev) keep.add(p.ev);
    const seal = p.seal;
    if (seal) {
      for (const id of [seal.ev, seal.dugEv, seal.freshEv, seal.endEv, seal.refusedEv]) if (id) keep.add(id);
    }
  }
  // ЛМ4–ЛМ7: the tales of the Former, the signs and the sayings keep what taught them
  for (const g of S.groups) { for (const k in g.oldTales || {}) if (g.oldTales[k].ev) keep.add(g.oldTales[k].ev); for (const x of g.sayings || []) { if (x.ev) keep.add(x.ev); if (x.sev) keep.add(x.sev); } }
  for (const o of S.omens || []) keep.add(o.ev);
  const stack = [...keep];
  while (stack.length) { const e = A[stack.pop()]; for (const c of (e && e.causes) || []) if (!keep.has(c)) { keep.add(c); stack.push(c); } }
  for (const id in A) if (!keep.has(+id)) delete A[id];
  shadesGC(S);
}
