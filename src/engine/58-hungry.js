/* ---------- «Голодная зима»: a wet summer spoils the bread of the whole island, and the hero who is chief leads his people to the warm days ---------- */
// Measured (2026-12-26): in 1722 village-years there were four hungry winters, and a common yard had bread for three years
// ahead. The game is called «Сто зим», and nobody in it had to be afraid of a winter; so every price in grain was no price.
// Once in some years it rains from July till the snow. What lay in the pits has sprouted, the field has rotted, and what is
// left is counted: so many measures, so many mouths, so many days till the ice goes. From here on
// - nothing comes in by itself (the woods are empty, the river is under ice): what is eaten is taken from the store, day by
//   day, by the bowl the chief has set (hgrTick — the same count is run ahead for the forecast the player reads);
// - each has strength (body: 0 — as ever, 3 — dead). Half a bowl wears an old man down sooner than a grown one;
// - the hero may send people for food, take, forgive, share, eat the seed; every measure is a real measure of this village.
// S.hero.hungry = { t, st: 'rain'|'open'|'on'|'spring'|'end', g, step, warm, was, now, need, mode, own, stash, hid, seed, body: {key: 0..3}, cut, plus,
//   turn, at, n, done: {}, dead: [], guests, said, how }
// It lives in the hero's own layer: only a hero who decides and is chief ever has it, its dice are dramaRoll, and a world
// without one is as before. The scenes are in 58-scenes-hungry.js.
const HGR_CALM = 600, HGR_AGAIN = 2160;   // the first two years of a life are quiet ones; and not again for six years
const HGR_RAIN = 252, HGR_OPEN = 288;     // the day of the year it begins, and the day the store is opened
const HGR_KEEP = 0.28, HGR_RICH = 0.2;    // of what the winter needs: so much is left even with a poor yard (and less each next time), and so much more with a full one
const HGR_WEAK = 150;
const HGR_EAT = 0.033, HGR_EAT_KID = 0.025;
const HGR_WEAR = 0.026, HGR_NONE = 0.028, HGR_BACK = 0.018; // what a day without half the bowl, without any bowl, and with a full one does to one's strength
const HGR_LIE = 2.3, HGR_DIE = 3, HGR_TURNS = 7;
const HGR_MODE = {
  full: { t: 'досыта', e: 'досыта', b: 'Досыта', r: 1, k: 1 }, kids: { t: 'детям досыта, взрослым половину', e: 'дети досыта, взрослые по полмиски', b: 'Детям больше', r: 0.5, k: 1 }, half: { t: 'половина миски всем', e: 'по полмиски', b: 'Половина', r: 0.5, k: 0.5 }, third: { t: 'треть миски всем', e: 'по трети миски', b: 'Треть', r: 0.33, k: 0.33 }
};
const hgrOf = S => (S.hero && !S.hero.dead && S.hero.hungry) || null;
const hgrOn = S => { const C = hgrOf(S); return !!C && C.st !== 'end'; };
const hgrHard = S => { const C = hgrOf(S); return !!C && (C.st === 'open' || C.st === 'on' || C.st === 'spring'); };
const hgrRoll = (S, C, k) => dramaRoll(S, `hungry:${C.t}:${k}`);
const hgrWarm = (S, t) => { const y = Math.floor(t / 360) + 1; return y * 360 + (S.climate === 'north' ? 128 : 104); };
const hgrDays = n => `${n} ${pl(n, 'день', 'дня', 'дней')}`;

/* --- mouths: grown ones and children, each with a name --- */
const hgrKidKey = k => `k${k.mo0 ?? k.mo}:${k.t}`;
const hgrKidName = (S, k) => { const p = S._a.get(k.mo) || S._a.get(k.fa), y = Math.floor((S.tick - k.t) / 360), w = k.name || (k.sex === 'f' ? p ? 'дочь' : 'девочка-сирота' : p ? 'сын' : 'мальчик-сирота'); return { n: k.name || `${w} ${p ? nameCase(p, 'genitive') : ''}`.trim(), y, f: k.sex === 'f' }; };
// one is lean and lasts, another melts in a month: thrown once for each, from the winter itself
const hgrBone = (C, k) => { if (!C) return 1; let x = 2166136261 ^ C.t; for (const ch of String(k)) x = Math.imul(x ^ ch.charCodeAt(0), 16777619); x ^= x >>> 15; return 0.6 + 0.9 * ((x >>> 0) % 1000) / 1000; };
function hgrEaters(S, g) {
  const L = [], C = hgrOf(S);
  for (const id of g.members) { const m = S._a.get(id); if (m) L.push({ k: id, p: m, need: m.age < 18 ? HGR_EAT_KID : HGR_EAT, w: m.age >= 58 ? 1.55 : m.preg ? 1.3 : 1, kid: 0, old: m.age >= 58 ? 1 : 0, pay: id, c: hgrBone(C, id) }); }
  for (const k of S.kids) if (k.g === g.id) { const c = S._a.get(k.mo) || S._a.get(k.fa), age = (S.tick - k.t) / 360; L.push({ k: hgrKidKey(k), kid: 1, q: k, need: HGR_EAT_KID, w: age < 7 ? 1.25 : 1.05, pay: c ? c.id : null, c: hgrBone(C, hgrKidKey(k)) }); }
  return L;
}
// one day at the table: M = { F, W: {id: own store}, B: {key: body} } — the real one, or a copy for the forecast
function hgrTick(C, M, E, mode) {
  const D = HGR_MODE[mode], want = [];
  let sum = 0;
  for (const e of E) {
    let own = 0, r = e.kid || e.p && e.p.preg ? D.k : D.r;
    if (C.cut && C.cut[e.k]) r *= 0.5; if (C.plus && C.plus[e.k]) r = 1.5;
    if (C.own) { if (e.pay != null && (M.W[e.pay] || 0) > 0.1 + e.need) { M.W[e.pay] -= e.need; own = 1; } else r = C.plus && C.plus[e.k] ? 1.5 : 0.5; }
    want.push([e, own, r]); if (!own) sum += r * e.need;
  }
  const guests = (C.guests || 0) * HGR_EAT_KID; sum += guests;
  const f = sum > 0 ? Math.min(1, Math.max(0, M.F) / sum) : 1; M.F = Math.max(0, M.F - sum * f);
  for (const [e, own, r] of want) {
    const q = own ? 1 : r * f, b = M.B[e.k] || 0;
    M.B[e.k] = Math.max(0, b + (q >= 0.95 ? -HGR_BACK * (q > 1.2 ? 2.4 : 1) : q < 0.2 ? HGR_NONE * e.w * e.c * (1 - q) : HGR_WEAR * e.w * e.c * (1 - q)));
  }
  return f;
}
// what will be if nothing changes: how many days the bread lasts, who lies and who dies before the warm days
// hunger does not take a whole house in one night: one a day, the weakest first, and the rest hold on till tomorrow — the chief has time to answer the first death
function hgrWorst(B, E, hero) {
  const L = E.filter(e => e.k !== hero && (B[e.k] || 0) >= HGR_DIE); if (!L.length) return null;
  L.sort((x, y) => B[y.k] - B[x.k] || (String(x.k) < String(y.k) ? -1 : 1)); for (const e of L.slice(1)) B[e.k] = HGR_DIE - 0.01; return L[0];
}
function hgrAhead(S, C, mode, add) {
  const g = S._g.get(C.g), E = hgrEaters(S, g), M = { F: Math.max(0, g.treasury + (add || 0)), W: {}, B: { ...C.body } }, left = Math.max(0, C.warm - S.tick);
  if (C.own) for (const e of E) if (e.p) M.W[e.k] = Math.max(0, e.p.wealth);
  let days = null, low = null; const die = new Set(), lie = new Set();
  for (let d = 1; d <= left; d++) {
    const f = hgrTick(C, M, E.filter(e => !die.has(e.k)), mode || C.mode); if (f < 0.98 && days == null) { days = d - 1; low = [die.size, E.filter(e => !die.has(e.k) && M.B[e.k] >= HGR_LIE).length]; }
    const w = hgrWorst(M.B, E.filter(e => !die.has(e.k)), S.hero.id); if (w) die.add(w.k); for (const e of E) if (e !== w && M.B[e.k] >= HGR_LIE) lie.add(e.k);
  }
  let more = left; if (days == null) while (more < left + 200 && M.F > 0.05) { hgrTick(C, M, E, mode || C.mode); more++; }
  for (const k of die) lie.delete(k);
  return { days: days ?? more, left, ok: days == null, die: die.size, lie: lie.size, die0: low ? low[0] : die.size, lie0: low ? low[1] : lie.size, dieK: [...die], over: Math.round(M.F * 10) / 10 };
}
const hgrFood = (S, C) => { const g = S._g.get(C.g); return Math.max(0, g.treasury) + (C.own ? g.members.reduce((s, id) => { const m = S._a.get(id); return s + (m ? Math.max(0, m.wealth) : 0); }, 0) : 0); };
// how many days longer (or shorter) the bread lasts with v measures more, by today's bowl
const hgrSpan = (S, C, v) => { const E = hgrEaters(S, S._g.get(C.g)), D = HGR_MODE[C.mode], day = E.reduce((s, e) => s + e.need * (C.own ? 0.7 : (e.kid ? D.k : D.r)), 0) + (C.guests || 0) * HGR_EAT_KID; return Math.round(Math.abs(v) / Math.max(0.05, day)); };
const hgrB = (C, k) => C.body[k] || 0;
const hgrWord = (b, f) => b >= HGR_LIE ? 'не встаёт' : b >= 1.9 ? (f ? 'слегла' : 'слёг') : b >= 1.3 ? 'еле ходит' : b >= 0.7 ? (f ? 'ослабла' : 'ослаб') : f ? 'держится' : 'держится';
const hgrTone = b => (b >= HGR_LIE ? 'bad' : b >= 1.5 ? 'warn' : '');
const hgrWho = (S, e) => { if (e.p) return { name: e.p.name, f: e.p.sex === 'f', y: Math.floor(e.p.age) }; const k = hgrKidName(S, e.q); return { name: k.n, f: k.f, y: k.y }; };
const hgrLine = (S, C, text, why, who) => { const g = S._g.get(C.g); heroLife(S, 'word', text, { you: text, why: why || '', who: (who || []).filter(Boolean), gs: [C.g], ...(g && g.home && { x: g.home.x, y: g.home.y }) }); };

/* --- it begins --- */
function hgrCan(S) {
  const a = heroDeciding(S), g = a && a.group && S._g.get(a.group), H = S.hero;
  if (!g || g.dead || !g.home || g.leader !== a.id || g.members.length < 6 || a.visit || awayOf(S, a)) return null;
  if (hgrOn(S) || mutOn(S) || elderOn(S) || tableOn(S) || (g.sick || 0) > 0 || S.wars.some(w => w.att === g.id || w.def === g.id)) return null;
  if (S.tick - (H.since || 0) < HGR_CALM || H.hungry && S.tick - (H.hungry.end || 0) < HGR_AGAIN) return null;
  return { a, g };
}
function hgrBegin(S, k) {
  const { a, g } = k, was = S.hero.hungry, C = S.hero.hungry = { t: S.tick, st: 'rain', step: 'rain', g: g.id, warm: hgrWarm(S, S.tick), nth: was ? (was.nth || 1) + 1 : 1, mode: 'half', add: 0, body: {}, cut: {}, plus: {}, done: {}, dead: [], n: 0, guests: 0 };
  C.open = S.tick + HGR_OPEN - HGR_RAIN; g.coupCool = Math.max(g.coupCool || 0, C.warm + 40);
  Object.assign(C, hgrGuess(S, C));
  const ev = log(S, 'drought', `Дождь на острове не перестаёт третью неделю: хлеб лёг и прорастает`, g.home.x, g.home.y, g.hue, { who: [a.id], gs: [g.id], why: 'Солнца не было с середины лета, в зерновых ямах стоит вода. Зимой хлеба не хватит многим.' }); C.ev = ev && ev.id;
  return C;
}
// what will be left by the count of the autumn: a village that has laid by more saves more, and never so much that nobody has to think
function hgrGuess(S, C) {
  const g = S._g.get(C.g), E = hgrEaters(S, g), F = Math.max(0, g.treasury) + g.members.reduce((s, id) => s + Math.max(0, (S._a.get(id) || { wealth: 0 }).wealth), 0), need = E.reduce((s, e) => s + e.need, 0) * (C.warm - C.t - (HGR_OPEN - HGR_RAIN)), rich = Math.min(1, F / Math.max(1, E.length) / 90);
  return { was: Math.round(F), need: Math.round(need * 10) / 10, rich: Math.round(rich * 100) / 100, keep: Math.round(Math.min(F * 0.92, need * (HGR_KEEP - 0.03 * Math.min(3, (S.hero.hungry ? S.hero.hungry.nth : 1) - 1) + HGR_RICH * rich + (g.granary ? 0.06 : 0) + barnKeep(g))) * 10) / 10 };
}
// the autumn: the store is opened. Everything that is said is done to the real grain of every yard, here and in the other villages
function hgrOpen(S, C, a, g) {
  Object.assign(C, hgrGuess(S, C)); const total = Math.min(C.was * 0.95, C.keep + C.add), k = total / Math.max(1, C.was);
  g.treasury = Math.max(0, g.treasury) * k; g.grain = Math.min(g.treasury, Math.max(0, g.grain || 0)); for (const id of g.members) { const m = S._a.get(id); if (m) m.wealth = Math.max(0, m.wealth) * k; }
  C.now = Math.round(total * 10) / 10; C.seed = Math.max(3, Math.round(total * 0.14)); g.thin = 1;
  const near = S.groups.filter(q => q !== g && q.home && !q.dead).sort((p, q) => p.treasury / Math.max(1, p.members.length) - q.treasury / Math.max(1, q.members.length) || p.id - q.id);
  near.forEach((q, i) => { const f = i < 2 && q.treasury / Math.max(1, q.members.length) < 12 ? 0.18 : 0.3 + 0.25 * hgrRoll(S, C, `near:${q.id}`); const own = q.members.reduce((s, id) => s + Math.max(0, (S._a.get(id) || { wealth: 0 }).wealth), 0) * f, full = (q.members.length * HGR_EAT + S.kids.filter(k => k.g === q.id).length * HGR_EAT_KID) * (C.warm - S.tick); q.treasury = Math.min(Math.max(0, q.treasury) * f, Math.max(q.members.length, full * (0.95 + 0.6 * hgrRoll(S, C, `full:${q.id}`)) - own)); /* nobody on the island comes to this winter with bread for two */ q.grain = Math.min(q.treasury, Math.max(0, q.grain || 0)); for (const id of q.members) { const m = S._a.get(id); if (m && m.wealth > 1) m.wealth = Math.max(1, m.wealth * f); } });
  for (const o of S.oaths || []) if (o.st === 'open' && o.due != null && o.due < C.warm + 60 && (o.k === 'grain' || o.k === 'vow' && o.what.do === 'grain')) oathDelay(S, o, 360); // in such a year nobody asks a debt back
  for (const m of S.agents) if (!m.group && m.wealth > 4) m.wealth = 4 + (m.wealth - 4) * 0.2; // and who is on the road carries no barn with him
  C.st = 'open'; C.step = 'open'; C.own = 1;
}
// «всё в один амбар»: what each has beyond a day's bread goes to the common store; some do not bring it all
function hgrPool(S, C, a, g, stash) {
  const M = g.members.map(id => S._a.get(id)).filter(Boolean), rich = M.filter(m => m !== a && m.id !== a.spouse && m.age >= 18 && m.wealth > 3.2).sort((x, y) => y.wealth * (1.2 - y.norm) - x.wealth * (1.2 - x.norm) || x.id - y.id)[0];
  if (stash) { C.stash = stash; a.wealth -= stash; }
  if (rich) { const v = Math.round(Math.min(rich.wealth * 0.7, 9) * 10) / 10; if (v >= 1.5) { C.hid = { id: rich.id, v }; rich.wealth -= v; } }
  for (const m of M) { const v = m.wealth - 1.2; g.treasury += v; if (v > 0) g.grain = (g.grain || 0) + v; m.wealth = 1.2; }
  g.treasury = Math.max(0, g.treasury); C.own = 0; C.pool = 1; C.in = {}; for (const m of M) C.in[m.id] = 1;
}

/* --- every day --- */
function hgrFree(S, C) {
  const g = S._g.get(C.g); if (g) delete g.thin; for (const m of S.agents) if (m.thin) delete m.thin; if (g && !g.dead && C.st === 'spring') { C.weak = C.warm + HGR_WEAK; for (const id of g.members) { const m = S._a.get(id); if (m) m.thin = 0.35; } } // people come out of such a winter weak: till the harvest a day in the woods brings a third
  const a = S._a.get(S.hero.id); if (a && C.stash) { a.wealth += C.stash; C.stash = 0; } if (C.hid && !C.hid.out) { const m = S._a.get(C.hid.id); if (m) m.wealth += C.hid.v; C.hid = null; }
  if (g && C.seed) { g.treasury += C.seed; C.seed = 0; }
}
function hgrStop(S, C, how) { hgrFree(S, C); C.st = 'end'; C.end = S.tick; C.how = how; C.turn = null; }
const hgrAte = (C, g) => (C.own ? 'у каждого был только свой хлеб' : g.treasury <= 0.05 ? 'общий хлеб кончился' : `ели ${HGR_MODE[C.mode].e}`);
const hgrThen = (S, t) => { const C = S.hero.hungry; return !!C && C.st !== 'rain' && t >= C.open && t <= C.warm + 10; };
function hgrBury(S, C, g, e) {
  const w = hgrWho(S, e), n = { name: w.name, y: w.y, f: w.f ? 1 : 0, kid: e.kid, t: S.tick, id: e.p ? e.p.id : null };
  const D = C.deny && C.deny[e.k]; delete C.body[e.k]; C.mourn = S.tick; if (!C.done.grave && !C.turn) C.at = Math.min(C.at, S.tick + 2); // his own people come to the chief before anybody else
  const near = e.p ? g.members.filter(id => { const m = S._a.get(id); return m && m !== e.p && (m.id === e.p.spouse || kin(m, e.p)); }).sort((x, y) => (y === e.p.spouse) - (x === e.p.spouse)) : [e.q.mo, e.q.fa].filter(id => S._a.has(id));
  Object.assign(n, { near: near.slice(), acc: e.p || e.q.name ? hgrCase(S, e, 'accusative') : '', ...(D && { why: D }) }); C.dead.push(n);
  const told = S.hero.lifeId; // his own dead are named by his own page: not twice
  if (e.p) removeAgent(S, e.p, 'burnout'); else { const k = e.q, mo = S._a.get(k.mo), fa = S._a.get(k.fa); S.kids = S.kids.filter(x => x !== k); kidDeath(S, k, mo, fa, (S.tick - k.t) / 360, g, true); }
  const a = S._a.get(S.hero.id); for (const id of g.members) { const m = S._a.get(id); if (m && m !== a) bump(m, a, near.includes(id) ? -0.18 : -0.05); }
  if (S.hero.lifeId === told) hgrLine(S, C, `${w.f ? 'Умерла' : 'Умер'} ${w.name}, ${yrs(Math.max(1, w.y))}. В деревне теперь на одну миску меньше`, w.y < 1 ? '' : `Сил не осталось: ${hgrAte(C, g)}`, near);
}
function hgrDay(S) {
  const H = S.hero, a = heroDeciding(S); if (!a) return; const C = H.hungry, g = a.group && S._g.get(a.group);
  if (!C || C.st === 'end') {
    if (C && C.weak && S.tick >= C.weak) { C.weak = 0; for (const m of S.agents) if (m.thin) delete m.thin; }
    if (S.tick % 360 !== HGR_RAIN || S.tick - (H.since || 0) < HGR_CALM) return; const k = hgrCan(S); if (!k) return;
    H.wetN = (H.wetN || 0) + 1; if (dramaRoll(S, `hungry:begin:${S.tick}`) < 0.25 + 0.25 * H.wetN) { H.wetN = 0; hgrBegin(S, k); } return;
  }
  if (!g || g.dead || g.id !== C.g || g.leader !== a.id) { hgrStop(S, C, 'off'); return; }
  if (C.st === 'rain') { if (S.tick >= C.open) hgrOpen(S, C, a, g); return; }
  if (C.st === 'spring') { if (S.tick >= C.warm + 16) hgrStop2(S, C); return; } // nobody left to come running from the river
  for (const m of S.agents) if (m.group === g.id) m.thin = 1; else if (m.thin) delete m.thin;
  if (C.st === 'open' && S.tick >= C.open + 14) { if (C.step === 'open') hgrPool(S, C, a, g, 0); hgrStart(S, C); } // no one to ask him: by half a bowl, as anybody would
  if (C.st !== 'on') return; // the evening of the store: nothing is shared out until the chief has said how
  const E = hgrEaters(S, g), M = { F: g.treasury, W: {}, B: C.body }, F0 = M.F; for (const e of E) if (e.p) M.W[e.k] = e.p.wealth + e.need; // 60-step has taken the day's bread from each already: here it is taken where it is really eaten
  if (C.pool) for (const e of E) if (e.p && !C.in[e.k]) { C.in[e.k] = 1; const v = Math.max(0, M.W[e.k] - 1.2 - e.need); M.W[e.k] -= v; M.F += Math.min(v, 3); } // who has come to them since: with what is left in the bag
  hgrTick(C, M, E, C.mode); if (C.pool) for (const e of E) if (e.p && M.W[e.k] < 1.2) M.W[e.k] = 1.2; // from one pot: nobody's own store runs dry
  g.treasury = M.F; if (F0 > 0) g.grain = Math.min(g.treasury, (g.grain || 0) * (M.F / F0));
  for (const e of E) if (e.p) { e.p.wealth = M.W[e.k]; const b = hgrB(C, e.k); e.p.energy = Math.min(e.p.energy, Math.max(0.36, 1 - 0.22 * b)); }
  C.body[a.id] = Math.min(2.9, hgrB(C, a.id)); // the hero himself is on the brink only by the world's own dangers (58-danger)
  if (S.scenes && S.scenes.open.some(s => s.key.startsWith('hungry.'))) for (const e of E) if (hgrB(C, e.k) >= HGR_DIE) C.body[e.k] = HGR_DIE - 0.02; // the chief is being asked: nobody dies before he has answered
  const down = [], gone = hgrWorst(C.body, E, a.id);
  for (const e of E) {
    const b = hgrB(C, e.k), L = C.lay || (C.lay = {});
    if (e === gone) { hgrBury(S, C, g, e); if (S.hero.dead || g.dead) return; } else if (b >= HGR_LIE && !L[e.k]) { L[e.k] = S.tick; if (e.k !== a.id) down.push(e); } else if (b < 1.9) delete L[e.k];
  }
  if (down.length) { const w = down.map(e => hgrWho(S, e)), one = w.length === 1; hgrLine(S, C, one ? `${ucFirst(w[0].name)} больше не встаёт` : `Больше не встают: ${crownNames(w.map(x => x.name))}`, one ? `${w[0].f ? 'Ей' : 'Ему'} ${yrs(Math.max(1, w[0].y))}. Если миска не станет полнее, ${w[0].f ? 'она' : 'он'} может не дожить до тепла` : 'Если миски не станут полнее, кто-то из них не доживёт до тепла', down.map(e => e.p ? e.p.id : e.pay)); }
  if (S.tick >= C.warm) { hgrSpring(S, C, a, g); return; }
  if (g.treasury <= 0.05 && !C.empty) { C.empty = S.tick; hgrLine(S, C, 'Амбар пуст. Общего хлеба больше нет', `До тепла ещё ${hgrDays(C.warm - S.tick)}`); } else if (g.treasury > 3) C.empty = 0;
  if (!C.turn && S.tick >= C.at && S.tick < C.warm - 8) hgrTurn(S, C, a, g);
}
// what comes next: of what can really happen in this village today, not the same thing twice
function hgrTurn(S, C, a, g) {
  const L = []; for (const k in HGR_DECK) { const D = HGR_DECK[k]; if ((C.done[k] || 0) >= (D.max || 1) || D.gap && C.last === k) continue; const c = D.can(S, C, a, g); if (c) L.push([k, D.w(S, C, c) + hgrRoll(S, C, `turn:${C.n}:${k}`)]); }
  L.sort((x, y) => y[1] - x[1]); if (!L.length) { C.at = S.tick + 9; return; } C.turn = L[0][0]; C.turnT = S.tick;
}
function hgrNext(S, C, days) {
  if (C.turn) { C.done[C.turn] = (C.done[C.turn] || 0) + 1; C.last = C.turn; } C.turn = null; C.n++; const left = C.warm - S.tick, more = Math.max(1, HGR_TURNS - C.n);
  C.at = S.tick + (days ?? Math.round(clamp((left - 10) / (more + 0.4), 13, 27)));
}
/* --- the ice goes --- */
function hgrSpring(S, C, a, g) {
  C.st = 'spring'; C.step = 'spring'; C.turn = null; C.rest = Math.round(g.treasury * 10) / 10; C.lived = hgrEaters(S, g).length; hgrFree(S, C);
  const v = Math.round(C.lived * 1.6); g.treasury += v; C.fish = v; if (C.guests) { C.home = C.guests; C.guests = 0; }
  const n = C.dead.length, ev = log(S, 'aid', n ? `Голодная зима в «${g.name}» кончилась: ${hgrHeads(C.lived)} дожили, ${n} ${pl(n, 'умер', 'умерли', 'умерли')}` : `Голодная зима в «${g.name}» кончилась: дожили все`, g.home.x, g.home.y, g.hue, { who: [a.id], gs: [g.id], why: `Осенью из ${measN(C.was)} зерна годилось ${measN(yardNum(C.now))}. Хлеб делил вождь ${a.name}.`, causes: [C.ev].filter(Boolean) }); C.evEnd = ev && ev.id;
  bio(S, a, 'arc', n ? `Ведёт «${g.name}» через голодную зиму: дожили ${C.lived}, не дожили ${n}` : `Ведёт «${g.name}» через голодную зиму, и доживают все`, C.evEnd);
  for (const id of g.members) { const m = S._a.get(id); if (m && m !== a) bump(m, a, n ? 0.04 : 0.16); } a.rep = clamp((a.rep || 0) + (n ? n > 2 ? -0.04 : 0.02 : 0.1), -1, 1); a.status = (a.status || 0) + (n ? 0.5 : 2.5);
}
const hgrHeads = n => `${n} ${pl(n, 'человек', 'человека', 'человек')}`;

/* --- the bowl: an order from «Моё дело» at any time --- */
function bowlCmd(S, o) {
  const a = S._a.get(o.by), C = hgrOf(S); if (!a || !deciding(S, a)) return { ok: false, why: 'хлеб делит сам герой' };
  if (!C || C.st !== 'on' || !C.pool) return { ok: false, why: 'сейчас каждый ест своё' }; if (!Object.hasOwn(HGR_MODE, o.to)) return { ok: false, why: 'такой миски нет' }; if (o.to === C.mode) return { ok: false, why: 'так едят и сейчас' };
  if (C.bowlT != null && S.tick - C.bowlT < 6) return { ok: false, why: `миску меняли ${hgrDays(Math.max(1, S.tick - C.bowlT))} назад, дайте людям привыкнуть` };
  const less = HGR_MODE[o.to].r + HGR_MODE[o.to].k < HGR_MODE[C.mode].r + HGR_MODE[C.mode].k; C.mode = o.to; C.bowlT = S.tick; const g = S._g.get(C.g); for (const id of g.members) { const m = S._a.get(id); if (m && m !== a) bump(m, a, less ? -0.02 : 0.02); }
  return { ok: true, said: `Теперь едят так: ${HGR_MODE[o.to].t}` };
}
/* --- for the page --- */
function hgrView(S) {
  const C = hgrOf(S), g = C && S._g.get(C.g); if (!C || !g || C.st !== 'on' && C.st !== 'open') return null; const A = hgrAhead(S, C), E = hgrEaters(S, g);
  const weak = E.map(e => ({ e, b: hgrB(C, e.k) })).filter(x => x.b >= 0.7).sort((x, y) => y.b - x.b || String(x.e.k).localeCompare(String(y.e.k))).map(({ e, b }) => { const w = hgrWho(S, e); return { id: e.p ? e.p.id : e.pay, name: w.name, y: w.y, kid: e.kid, word: hgrWord(b, w.f), tone: hgrTone(b), b: Math.round(b * 100) / 100, doom: A.ok && A.dieK.includes(e.k) ? 1 : 0 }; });
  return { st: C.st, food: yardNum(hgrFood(S, C)), n: E.length + (C.guests || 0), days: A.days, left: A.left, ok: A.ok, die: A.die, lie: A.lie, die0: A.die0, lie0: A.lie0, mode: C.mode, modeT: C.own ? 'каждый ест своё' : HGR_MODE[C.mode].t, own: C.own ? 1 : 0, weak, dead: C.dead.length, seed: C.seed || 0, stash: C.stash || 0, pool: C.pool && C.st === 'on' ? 1 : 0, bowl: HGR_MODE[C.mode].b, you: hgrB(C, S.hero.id) };
}
const hgrFall = (n, m) => [n ? `${n} ${pl(n, 'умрёт', 'умрут', 'умрут')}` : '', m ? `${m} ${pl(m, 'сляжет', 'слягут', 'слягут')}` : ''].filter(Boolean).join(', ');
// if nothing changes: with bread to the end — who will not live to see it; without — how many days are short, and who is down by then
const hgrFate = A => A.ok ? A.die || A.lie ? `до тепла ${hgrFall(A.die, A.lie)}` : 'доживут все' : `не хватит на последние ${hgrDays(A.left - A.days)}`;
function hgrAim(S, a, g, out, push) {
  const C = hgrOf(S), V = hgrView(S); out.goal = C.st === 'spring' ? 'Голодная зима позади' : 'Довести деревню до тепла';
  if (!V) { out.block = C.st === 'rain' ? `Сейчас: хлеб гниёт на корню. Через ${hgrDays(Math.max(1, C.open - S.tick))} откроете амбар и узнаете, сколько уцелело.` : 'Сейчас: лёд сошёл, рыба идёт сама. Скажите людям, что дальше.'; return out; }
  out.title = V.food <= 0.05 && V.left ? `Хлеба больше нет, тепло через ${hgrDays(V.left)}` : V.ok ? V.die ? 'Хлеба хватит, а сил — нет' : 'Хлеба хватит до тепла' : `Хлеба на ${hgrDays(V.days)}, тепло через ${hgrDays(V.left)}`;
  out.block = V.food <= 0.05 ? `Сейчас: амбар пуст, едоков ${V.n}. Если ничего не менять, до тепла ${hgrFall(V.die, V.lie) || 'дотянут все'}.${V.stash ? ` У вас под полом ещё ${measN(yardNum(V.stash))}.` : ''}` : `Сейчас: в ${C.own ? 'домах и амбаре' : 'амбаре'} ${measN(V.food)} на ${hgrHeads(V.n)}. Если ничего не менять, ${hgrFate(V)}${V.ok || !(V.die0 + V.lie0) ? '' : `, и ещё раньше ${hgrFall(V.die0, V.lie0)}`}.${V.stash ? ` У вас под полом ещё ${measN(yardNum(V.stash))}.` : ''}`;
  out.rows = V.weak.filter(w => w.id != null && w.b >= 1.2).slice(0, 5).map(w => ({ id: w.id, name: w.name, tail: yrs(Math.max(1, w.y)), word: w.word, tone: w.tone === 'warn' ? '' : w.tone, hint: w.doom ? 'Если ничего не менять, до тепла не доживёт' : '', act: null, no: '', kid: w.kid, f: w.b }));
  // the page draws it as a bar with four bowls (49-hungry); the acts are the same orders in words
  const wait = C.bowlT != null && S.tick - C.bowlT < 6 ? 6 - (S.tick - C.bowlT) : 0; out.bread = { days: V.days, left: V.left, ok: V.ok ? 1 : 0, die: V.die, own: V.own, wait, modes: C.st === 'on' && C.pool ? Object.keys(HGR_MODE).map(k => { const A = hgrAhead(S, C, k); return { k, label: HGR_MODE[k].b, on: k === C.mode ? 1 : 0, days: A.days, ok: A.ok ? 1 : 0, bad: !A.ok || A.die ? 1 : 0, end: A.ok ? A.die ? `${pl(A.die, 'умрёт', 'умрут', 'умрут')} ${A.die}` : A.lie ? `${pl(A.lie, 'сляжет', 'слягут', 'слягут')} ${A.lie}` : 'дотянут все' : `на ${hgrDays(A.days)}`, tip: `${ucFirst(HGR_MODE[k].t)}: ${A.ok ? 'хлеба хватит до тепла' : `хлеба на ${hgrDays(A.days)}`}, ${hgrFate(A)}` }; }) : [] };
  if (!wait) for (const m of out.bread.modes) if (!m.on) push({ k: 'cmd', cmd: 'bowl', arg: m.k, label: `Есть так: ${HGR_MODE[m.k].t}`, tip: m.tip });
  return out;
}
