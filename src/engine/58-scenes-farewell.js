/* ---------- «Свои не уходят молча»: a word from the one who has left (58-farewell holds the memory) ---------- */
// some months after the parting a man from the other village stops at the hero's gate. Once for each who left.
const FAREWELL_SOON = 100, FAREWELL_SACK = 3;
const farewellOf = (S, id) => (S.hero.bye || []).find(q => q.id === id);
function farewellDo(S, sc, mode) { // ['farewell', 'sent' | 'home']
  const q = farewellOf(S, sc.cast.m), m = S._a.get(sc.cast.m), a = S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group); if (q) q.sent = 1;
  if (mode !== 'home' || !m || !g || m.group === g.id) return;
  if (q) S.hero.bye.splice(S.hero.bye.indexOf(q), 1); const og = m.group && S._g.get(m.group), sp = m.spouse && S._a.get(m.spouse), two = sp && og && sp.group === og.id && og.leader !== sp.id ? sp : null;
  for (const o of [m, two]) if (o) { if (o.quit) delete o.quit[g.id]; if (o.exiled) delete o.exiled[g.id]; if (o.exiledFrom === g.id) o.exiledFrom = null; join(S, o, g, o === m ? g.leader : m.id); bio(S, o, 'returned', `Возвращается в «${g.name}»: позвал${fem(a, '', 'а')} ${a.name}`); o.res = Math.min(o.res, 0.3); }
  byeK(S)[m.id] = S.tick + BYE_STAY;
}
sceneAdd({
  key: 'farewell.word', ambient: true, near: [], far: ['m'], days: 12, p: 0.5, pKey: c => c.sk,
  when(S, a) {
    const g = a.group && S._g.get(a.group); if (!g || !g.home) return null;
    for (const q of S.hero.bye || []) {
      const m = S._a.get(q.id), o = m && m.group && S._g.get(m.group); if (q.sent || S.tick - q.t < FAREWELL_SOON || !o || !o.home || o.dead || o.id === g.id || unfree(m) || (S.hostility[key(g.id, o.id)] || 0) > 0.6) continue;
      const L = S._a.get(q.L), still = q.g === g.id && L && g.leader === L.id && L !== a ? 1 : 0, head = o.leader === m.id ? 1 : 0;
      return { m: m.id, sk: `bye:${q.id}:${q.t}`, on: o.name, o: o.id, g1: g.id, fed: q.fed ? 1 : 0, how: q.how, still, L: still ? L.name : '', head, ago: `${byeMonths(S.tick - q.t)} назад`, same: q.g === g.id ? 1 : 0 };
    }
    return null;
  },
  roles: { m: (S, c) => c.m },
  need: (S, c) => { const m = S._a.get(c.m); return m && m.group === c.o ? '' : 'там уже другие новости'; },
  title: 'Весть от {m.gen}',
  why: (S, c) => [`{m} {m?ушёл|ушла} ${c.ago}${c.how === 'cast' ? ': выгнали' : ''} и теперь ${c.head ? 'вождь' : 'живёт'} в «${c.on}»`, c.fed ? 'вы тогда не бросили {m?его|её} в беде, и {m?он|она} это помнит' : 'простились вы тогда коротко', c.still ? `вождь у вас всё тот же: ${c.L}` : ''],
  opts: [
    { id: 'a', label: 'Взять мешок, который {m} прислал{m?|а}', then: 'Это за хлеб на дорогу. С лихвой.', need: (S, c) => !!c.fed, do: [['find', 'hero', FAREWELL_SACK], ['quit', 'm', 'hero'], ['farewell', 'sent']],
      say: 'В мешке зерно, а сверху — завёрнутый в тряпку пирог. Пирог доехал не весь: посыльный честно в этом признаётся' },
    { id: 'b', label: 'Сходить к {m.dat} в гости', then: 'День туда, день обратно. В «{=on}» у вас будут свои люди.', do: [['tire', 'hero', 0.1], ['bond', 'm', 'hero', 'friend', '{hero?пришёл|пришла|пришли} ко мне на новое место', 0.6], ['trust', 'hero', 'm', 0.1], ['hostile', '=g1', '=o', -0.12], ['farewell', 'sent']],
      say: '{m} показывает {hero.dat} новый дом, новую печь и новых соседей. Про старых спрашивает, только когда {you?тот уже стоит|вы уже стоите} в дверях' },
    { id: 'c', label: 'Позвать назад', then: (S, c) => (c.still ? `${c.L} всё ещё вождь, так что надежды мало.` : 'Прежней причины уходить больше нет.'), need: (S, c) => !c.head,
      roll: { or: ['вернётся', 'не вернётся'], p: (S, c, sc) => { const m = S._a.get(sc.cast.m); return clamp(0.12 + 0.4 * (m.trust[S.hero.id] || 0) + (c.still ? 0 : 0.35), 0.08, 0.85); }, win: [['farewell', 'home'], ['trust', 'm', 'hero', 0.15]], lose: [['farewell', 'sent']],
        winSay: 'Через неделю {m} стоит у ворот с тем же узлом, с каким {m?уходил|уходила}. «Там тоже люди, — говорит. — Но не свои»',
        loseSay: 'Посыльный возвращается с ответом: «Скажи, что я ещё не {m?остыл|остыла}. И что скучаю»' } },
    { id: 'd', label: 'Передать, что всё по-старому', then: '{m} будет знать, что {m?его|её} помнят.', do: [['trust', 'm', 'hero', 0.05], ['farewell', 'sent']], say: 'Посыльный трижды повторяет: «Всё по-старому». На третий раз это звучит как плохая новость' }
  ],
  def: 'd'
});
