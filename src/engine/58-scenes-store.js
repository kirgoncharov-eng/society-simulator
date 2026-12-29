/* ---------- «Полный амбар»: the common store holds more than it can keep, and the chief decides where the rest goes ---------- */
// Played by hand (2026-12-25): in every second autumn the barn holds more than it can keep, and what is over rots month by
// month (61-monthly, storeCap). The chief was never told, though it is the best question a chief can get: whose bread is
// the bread nobody needs? To the yards, to those who are at odds with you, to your own house while nobody looks, or to
// the mice. Everything is real: the grain leaves the common store and comes to those it was given to.
const STORE_FULL = 0.8; // measures over the cap a head: less is not worth a question
const storeCap = (g, n = g.members.length) => n * (g.granary ? 6.5 : 3.5) * ((g.pots || 0) >= n * 0.5 ? 1.15 : 1);
const storeGrown = (S, g, a) => g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 16).sort((x, y) => x.id - y.id);
// a neighbour to send it to: one that is short of bread, else one that is at odds with the village
function storeTo(S, g) {
  const L = S.groups.filter(q => q !== g && q.home && !q.dead && !q.monastery && S._a.has(q.leader) && Math.hypot(q.home.x - g.home.x, q.home.y - g.home.y) <= 460 && reach(S, g.home.x, g.home.y, q.home.x, q.home.y))
    .map(q => ({ q, h: S.hostility[key(g.id, q.id)] || 0, per: q.treasury / Math.max(1, q.members.length) }));
  const lean = L.filter(x => x.per < 2).sort((x, y) => x.per - y.per || x.q.id - y.q.id)[0], foe = L.filter(x => x.h > 0.2).sort((x, y) => y.h - x.h || x.q.id - y.q.id)[0];
  return lean ? { ...lean, why: 'lean' } : foe ? { ...foe, why: 'foe' } : null;
}
sceneAdd({
  key: 'store.full', ambient: true, cool: 1080, days: 20, who: 'k',
  when(S, a) {
    const g = a.group && S._g.get(a.group); if (!g || !g.home || g.dead || g.leader !== a.id || g.members.length < 6) return null;
    const cap = storeCap(g), over = Math.floor(g.treasury - cap); if (over < Math.max(8, g.members.length * STORE_FULL)) return null;
    const M = storeGrown(S, g, a), T = storeTo(S, g), k = M.filter(m => m.id !== a.spouse && !kin(m, a)).sort((x, y) => (y.norm || 0) - (x.norm || 0) || x.id - y.id)[0]; if (!k) return null;
    const v = Math.min(over, 60), each = Math.round(v / (M.length + 1) * 10) / 10, take = Math.min(v, 20);
    return { g1: g.id, k: k.id, v, vt: fmtM(v), cap: fmtM(Math.round(cap)), have: fmtM(Math.round(g.treasury)), each, eacht: fmtM(each), take, taket: fmtM(take), all: M.map(m => m.id), store: g.granary ? 'амбар' : 'общий запас', storeP: g.granary ? 'амбаре' : 'общем запасе', storeG: g.granary ? 'амбара' : 'общей кладовой',
      q: T ? T.q.id : null, qn: T ? T.q.name : '', qw: T ? T.why : '', lo: T ? T.q.leader : null, p: clamp(0.6 - 0.02 * M.length, 0.2, 0.5) };
  },
  roles: { hero: 'hero', k: (S, c) => c.k }, near: ['k'],
  need: (S, c) => { const a = S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group); return !g || g.leader !== a.id ? 'вы больше не глава' : g.treasury < c.v + g.members.length * 3 ? 'лишнего зерна уже нет' : ''; },
  title: '{k} {k?пришёл|пришла} из {=storeG}: «Снизу зерно уже гниёт»',
  why: ['в {=storeP} {=have} зерна, а сохранить можно только {=cap}', (S, c) => c.qw === 'lean' ? 'у соседей в «{=qn}» запас почти пуст' : c.qw === 'foe' ? 'с соседями из «{=qn}» у вас вражда' : ''],
  opts: [
    { id: 'a', label: 'Раздать {=vt} по дворам', then: 'Поровну, по {=eacht}, и вам столько же. Сегодня вас хвалят, а завтра спросят, когда ещё.',
      do: [['barn', 'share'], ['trustAll', '=all', 'hero', 0.06], ['rep', 'hero', 0.02]],
      say: '{hero} {you?открывает|открываете} {=store} и {you?раздаёт|раздаёте} по дворам {=vt} зерна. Очередь стоит до вечера, и никто не ругается' },
    { id: 'b', label: 'Отвезти {=vt} в «{=qn}»', then: (S, c) => c.qw === 'lean' ? 'Им это зерно сейчас нужнее. Свои спросят, почему чужим.' : 'На сытый желудок воюют реже. Свои спросят, почему чужим.', need: (S, c) => c.q != null,
      do: [['barn', 'send'], ['hostile', '=g1', '=q', -0.35], ['trustAll', '=all', 'hero', -0.03]],
      say: '{hero} {you?отправляет|отправляете} в «{=qn}» {=vt} зерна. Там долго ищут, в чём подвох, потом зовут возчиков за стол' },
    { id: 'c', label: 'Ночью перенести {=taket} к себе', then: 'Оно всё равно бы сгнило. Но мешки понесут мимо чужих окон, и объяснять это придётся вам.',
      roll: { or: ['не заметят', 'заметят'], p: (S, c) => c.p, win: [['barn', 'take']], lose: [['barn', 'take'], ['trustAll', '=all', 'hero', -0.12], ['rep', 'hero', -0.05], ['trust', 'k', 'hero', -0.2]],
        winSay: '{hero} {you?переносит|переносите} домой {=taket} общего зерна. Утром {k} долго смотрит на пустое место в углу и ничего не говорит',
        loseSay: '{hero} {you?переносит|переносите} домой {=taket} общего зерна. Утром {k} идёт по дорожке из зёрен и приходит к {hero?его|её|вашей} двери' } },
    { id: 'd', label: 'Пусть лежит: запас карман не тянет', then: 'Ссор не будет. Лишнее съедят мыши.', do: [],
      say: '{hero} {you?велит|велите} не трогать зерно. Мыши в {=storeP} в этом году толстые и ничего не боятся' }
  ],
  def: 'd'
});
// ['barn', mode]: the grain of the common store goes where the chief said
function barnDo(S, sc, mode) {
  const c = sc.c, a = S._a.get(S.hero.id), g = S._g.get(sc.g); if (!a || !g) return;
  const out = v => { const x = Math.max(0, Math.min(v, g.treasury)); g.treasury -= x; g.grain = Math.max(0, (g.grain || 0) - x); return x; };
  if (mode === 'share') { const M = [a, ...c.all.map(id => S._a.get(id)).filter(m => m && m.group === g.id)], x = out(c.v) / M.length; for (const m of M) m.wealth += x; }
  else if (mode === 'send') { const q = S._g.get(c.q), x = q && !q.dead ? out(c.v) : 0, L = q && S._a.get(q.leader); if (x) { q.treasury += x; q.grain = (q.grain || 0) + x; if (L) bump(L, a, 0.25); } }
  else if (mode === 'take') a.wealth += out(c.take);
  else if (mode === 'gift') { const b = S._a.get(sc.cast.borrower); if (b) b.wealth += out(c.bn); } // ties.borrow: a loan he pays with the common bread
}
