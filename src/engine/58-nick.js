/* ---------- nicknames: no two of one name at the hero's well ----------
   A story is told by names. In a world of short names a quarter of the villages had two living Таарs, and the card «Таар
   говорит за всех» could not be read. People have always solved it with a by-name, and so does the village of the hero:
   the one who came later is «Таар Пришлый», the younger one «Таар Младший», after that it goes by temper.
   Whom it concerns: the hero's own village, the chiefs of the island, the hero's family, friends and foes elsewhere.
   The hero is never renamed; the one who already has a by-name keeps it for life, as people do. A world nobody plays stays
   byte for byte as it was. The declension of a by-name is in 02-petrovich (nameCase). */
const NICK_NEW = 720; // one who has come from another village in the last two years is «Пришлый»
const nickBase = a => a.name.split(' ')[0];
const NICK_WAYS = [
  ['Тихий', 'Тихая', m => 0.3 - m.ambition], ['Гордый', 'Гордая', m => m.ambition - 0.7], ['Упрямый', 'Упрямая', m => 0.3 - m.coop], ['Добрый', 'Добрая', m => m.coop - 0.7],
  ['Умелый', 'Умелая', m => m.skill - 0.7], ['Богатый', 'Богатая', m => (m.wealth - 60) / 100], ['Дальний', 'Дальняя', () => -1], ['Другой', 'Другая', () => -2]
];
// the people the hero hears of by name
function nickFolk(S, a) {
  const g = a.group && S._g.get(a.group), ids = new Set([a.id, ...(g ? g.members : []), ...Object.keys(a.bonds || {}).map(Number), a.spouse, a.father, a.mother]);
  for (const q of S.groups) if (!q.dead && q.home && q.leader) ids.add(q.leader);
  for (const m of S.agents) if (m.father === a.id || m.mother === a.id) ids.add(m.id);
  return [...ids].map(id => S._a.get(id)).filter(Boolean);
}
function nickDay(S) {
  const H = S.hero, a = H && H.decide && !H.dead && S._a.get(H.id); if (!a || S.tick % 3 && H.nick) return; H.nick = 1;
  const by = new Map(); for (const m of nickFolk(S, a)) { const b = m.name; by.has(b) ? by.get(b).push(m) : by.set(b, [m]); }
  for (const ms of by.values()) if (ms.length > 1) {
    // who keeps the plain name: the hero, his family, whoever has a by-name already (it is his), a chief, the one who has been here longer
    const own = m => (m.id === a.id ? 9 : a.spouse === m.id ? 6 : m.father === a.id || m.mother === a.id || a.father === m.id || a.mother === m.id ? 5 : 0) + (m.group === a.group ? 1 : 0) + ((S._g.get(m.group) || {}).leader === m.id ? 2 : 0);
    ms.sort((p, q) => own(q) - own(p) || q.age - p.age || p.id - q.id); for (const m of ms.slice(1)) nickGive(S, a, ms[0], m);
  }
}
function nickGive(S, a, one, m) {
  const base = nickBase(m), f = m.sex === 'f' ? 1 : 0, taken = new Set(S.agents.map(q => q.name)), g = S._g.get(m.group);
  const came = m.group === a.group && S.tick - (m.joined || 0) < NICK_NEW && (m.bio || []).some(b => b[1] === 'move' && S.tick - b[0] < NICK_NEW);
  const L = [came && ['Пришлый', 'Пришлая'], one.age - m.age >= 1 && ['Младший', 'Младшая'], m.age - one.age >= 1 && ['Старший', 'Старшая'],
    ...NICK_WAYS.map(w => [w, w[2](m)]).sort((p, q) => q[1] - p[1]).map(w => w[0])].filter(Boolean);
  const w = L.find(x => !taken.has(`${base} ${x[f]}`)); if (!w) return;
  const was = m.name; m.name = `${base} ${w[f]}`;
  bio(S, m, 'named', `${g ? `В «${g.name}»` : 'Люди'} ${g ? 'его зовут'.replace('его', f ? 'её' : 'его') : `зовут ${f ? 'её' : 'его'}`} ${m.name}, чтобы не путать: есть ещё ${was === one.name ? one.name : base}`);
}
