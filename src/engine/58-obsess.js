/* Ш3. An obsession is attached to a person and an incident, not a roll on every resident.
   A grudge keeps a story going even after its subject dies. Loyalty holds it back. */
const OBSESSION = { grudge: 'не прощает обиды', loyalty: 'бережёт чужое имя', glory: 'жаждет славы' };
function obsessOf(S, id) {
  const x = S._a.get(id)?.obsess;
  return x ? { ...x, word: OBSESSION[x.k] } : null;
}
function obsessSet(S, id, k, of, strength, ev) {
  const a = S._a.get(id);
  if (!a || !Object.hasOwn(OBSESSION, k) || !S._a.has(of) || !eventById(S, ev) ||
      !Number.isFinite(strength) || strength <= 0 || strength > 1) return false;
  a.obsess = { k, of, since: S.tick, strength, ev: cite(S, ev) };
  return true;
}
// Betrayal and exceptional generosity can change the same person's loyalties.
function confidenceMotive(S, o, a, b) {
  if (!a || !b || !o.endEv) return;
  if (o.st === 'broken' && (o.k === 'silence' || o.secretId)) {
    obsessSet(S, b.id, 'grudge', a.id, 1, o.endEv);
  } else if (o.st === 'kept' && o.secretId && o.what.v >= 3 && !b.obsess && b.coop > 0.65) {
    obsessSet(S, b.id, 'loyalty', a.id, 0.9, o.endEv);
  }
}
function rumorMotive(a, f) {
  const x = a.obsess;
  if (!x || (x.of !== f.about && !f.knows.slice(0, f.initial).includes(x.of))) return 0;
  return x.k === 'loyalty' ? -x.strength : x.strength;
}
