/* Ш3. Each listener remembers the first version and the person it came from.
   Only explicit revelation can replace hearsay with knowledge. */
function rumorStart(S, f, versions) {
  const stories = S.rumors || (S.rumors = []);
  const r = { id: stories.length + 1, secret: f.id, versions: [f.text, ...versions], heard: [], until: S.tick + 360 };
  stories.push(r);
  return r.id;
}
const rumorById = (S, id) => (S.rumors || []).find(r => r.id === id);
// Return only the listener's version. Someone later told the truth can still remember the old tale.
function hear(S, who, rumorId) {
  const r = rumorById(S, rumorId), h = r?.heard.find(x => x.to === who);
  if (!h) return null;
  return { id: r.id, from: h.from, fromName: h.name, t: h.t, age: S.tick - h.t, g: h.g, x: h.x, y: h.y,
    text: r.versions[h.version], confirmed: knowsFact(S, who, r.secret) && h.version === 0 };
}
function heroRumors(S) {
  const id = S.hero?.id;
  if (!S._a.has(id)) return [];
  return (S.rumors || []).map(r => hear(S, id, r.id)).filter(Boolean).sort((a, b) => b.t - a.t || b.id - a.id);
}
function tell(S, from, to, rumorId) {
  const r = rumorById(S, rumorId), f = r && factById(S, r.secret);
  const prev = r?.heard.find(h => h.to === from), direct = f?.knows.includes(from);
  if (!f || (!direct && !prev)) return { ok: false, why: 'рассказчик об этом не слышал' };
  const why = confidenceCheck(S, from, to);
  if (why) return { ok: false, why };
  if (f.knows.includes(to) || r.heard.some(h => h.to === to)) return { ok: false, why: 'это уже известно собеседнику' };
  const a = S._a.get(from), b = S._a.get(to);
  const source = direct ? f.trail.find(t => t.to === from)?.ev || f.ev : prev.ev;
  let version = direct ? 0 : prev.version;
  const motive = rumorMotive(a, f);
  if (version + 1 < r.versions.length && dramaRoll(S, 'rumor:drift:' + r.id) < clamp(0.25 + 0.65 * motive, 0, 1)) version++;
  const ev = confidenceNote(S, a, b, 'пересказывает весть', source);
  r.heard.push({ from, name: a.name, to, t: S.tick, version, ev, g: b.group || null, x: b.x, y: b.y });
  silenceBreach(S, f, from, to, ev);
  return { ok: true, ev };
}
// A listener can be persuaded to drop their report. Other branches keep going.
// Learning the actual fact later gives them a new source. This never chooses a hero's words for them.
function rumorHush(S, who, rumorId) {
  const h = rumorById(S, rumorId)?.heard.find(x => x.to === who);
  if (h) h.hushed = S.tick;
}
// Once a month, only to someone close and present. Take a snapshot before telling: one hop per month.
// Automatic retelling expires; intentional conversation and personal knowledge have no time limit.
function rumorMonth(S) {
  for (const r of S.rumors) {
    if (S.tick > r.until) continue;
    const f = factById(S, r.secret);
    const informed = new Set([...f.knows, ...r.heard.map(h => h.to)]);
    for (const id of [...informed]) {
      const a = S._a.get(id);
      if (!a || !a.group || id === S.hero?.id || awayOf(S, a) || silenceOath(S, id, f.id)) continue;
      if (!f.knows.includes(id) && r.heard.some(h => h.to === id && h.hushed != null)) continue;
      const close = listeners(S, a).filter(b => b.group === a.group && !informed.has(b.id) && !awayOf(S, b));
      if (!close.length) continue;
      const chance = clamp(0.14 + 0.2 * (1 - a.coop) + 0.86 * rumorMotive(a, f), 0, 1);
      if (dramaRoll(S, 'rumor:share:' + r.id + ':' + id) >= chance) continue;
      const b = dramaPick(S, 'rumor:who:' + r.id + ':' + id, close);
      if (tell(S, id, b.id, r.id).ok) informed.add(b.id);
    }
  }
}
