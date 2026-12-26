/* ---------- Ш4 «Пир и похвальба»: what is said at the table is a word before everyone (кампания v2) ---------- */
// A feast is the world's own (57-beer: the harvest feast, a wedding, a house-raising; not a wake). When the hero sits at
// the table the cups go round and somebody boasts. A boast here is a vow in the register of words (58-oaths, kind
// 'vow'): every guest of weight heard it, so keeping it raises the hero and breaking it costs him before all of them.
// The hero chooses: vow grain to the common store, vow to raise his own house, cut the boaster down, only listen — and
// then the boaster vows himself, a word the hero will see kept or broken. Drinking more for courage is the one risk the
// hero takes of his own will: the hop may make him merry, or say more than he meant. No vow is ever put in his mouth
// without that choice. The scene is bound to the feast: the same village, the guests who were at the table, the day of
// it; the hidden rolls are the die of drama (58-scene), not the world's.
const FEAST_VOW_DAYS = 240;          // a grain vow: till the next harvest feast or so
const FEAST_HOUSE_DAYS = 360;        // a house: within a year
const FEAST_WIT = 6;                 // the guests of weight who will remember a vow
// the hero at a feast (57-beer beerAt): remembered for a day or two, for the scene
function feastSeen(S, g, guests, kind, ev, pair) {
  const H = S.hero; if (!H || H.dead || kind === 'wake' || kind === 'tavern') return;
  if (!guests.some(m => m && m.id === H.id)) return;
  H.feast = { g: g.id, kind, t: S.tick, guests: guests.filter(m => m && m.age >= 16).map(m => m.id).slice(0, 24), ev: ev && typeof ev === 'object' ? ev.id : ev || undefined };
  if (kind === 'wedding' && pair) H.feast.pair = pair.filter(Boolean).map(m => m.id); // Ш5: the gift to the young (58-scenes-ties)
}
const feastOwnHouse = (S, a) => ownRoof(S, a); // a husband's house is the wife's too: there is nothing left to vow
sceneAdd({
  key: 'feast.boast', who: 'boaster', near: ['boaster'], cool: 60, p: 0.6, pKey: c => `${c.g}:${c.t}`, // not at every feast: a year has its quiet harvest
  when(S, a) {
    const F = S.hero.feast;
    if (!F || S.tick - F.t > 1 || a.group !== F.g || (S.scenes && S.scenes.mem[`feast:${F.g}:${F.t}`]) || wncEve(S)) return null;
    if (tiesWedKin(S, a, F)) return null; // the wedding of his own: the table asks for his gift, not for boasts (58-scenes-ties)
    const g = S._g.get(F.g); if (!g || g.dead) return null;
    return { g: F.g, t: F.t, gname: g.name, kindWord: BEER_KIND[F.kind] || 'пир', guests: F.guests.filter(id => S._a.has(id)), ev: F.ev };
  },
  roles: {
    host: (S, c) => { const g = S._g.get(c.g), L = g && S._a.get(g.leader); if (L && L.id !== S.hero.id && c.guests.includes(L.id)) return L.id;
      return c.guests.map(id => S._a.get(id)).filter(m => m && m.id !== S.hero.id).sort((x, y) => y.age - x.age || x.id - y.id).map(m => m.id)[0]; },
    // the boaster: one of the three most ambitious grown men and women at the table
    // not one who vowed at a table these two years: the same braggart every harvest is a circus (Ш5 review)
    boaster: (S, c, sc) => c.guests.map(id => S._a.get(id)).filter(m => m && m.age >= 18 && m.id !== S.hero.id && m.id !== sc.cast.host && !(S.oaths || []).some(o => o.k === 'vow' && o.by === m.id && S.tick - o.t < 720))
      .sort((x, y) => (y.ambition || 0) - (x.ambition || 0) || x.id - y.id).slice(0, 3).map(m => m.id)
  },
  place: (S, c) => c.g,
  need(S, c, sc, a) { return a.group !== c.g ? 'вы уже не в той деревне' : ''; },
  prep(S, c, sc, a) {
    const B = S._a.get(sc.cast.boaster);
    c.wit = c.guests.map(id => S._a.get(id)).filter(m => m && m.age >= 18 && m.id !== a.id && m.id !== sc.cast.boaster && m.id !== sc.cast.host)
      .sort((x, y) => (y.rep || 0) + (y.status || 0) * 0.1 - (x.rep || 0) - (x.status || 0) * 0.1 || x.id - y.id).slice(0, FEAST_WIT).map(m => m.id);
    c.witH = c.wit.concat([a.id]);
    c.vn = clamp(Math.round(a.wealth * 0.6) + 2, 3, 20); c.v = fmtM(c.vn);
    c.v2n = c.vn * 2; c.v2 = fmtM(c.v2n);
    c.bvn = clamp(Math.round(B.wealth * 0.9) + 3, 3, 40); // a boast: about all one has, and a bit more — the year decides
    c.dueG = dateTo(S.tick + FEAST_VOW_DAYS, S.climate); c.dueH = dateTo(S.tick + FEAST_HOUSE_DAYS, S.climate);
    c.n = c.wit.length;
    const wb = woodsBeast(S, S._g.get(c.g)), wm = wb && wb.seen && !woodsVowed(S, a, wb) && woodsMark(wb); if (wm) { c.wb = wb.id; c.wnick = wm[1]; c.wnickA = wm[2]; c.wacc = WOODS_BEAST[wb.k].acc; }
    (S.scenes || sceneState(S)).mem[`feast:${c.g}:${c.t}`] = 1;
  },
  title: 'Пир в «{=gname}» ({=kindWord}): чаши идут по кругу',
  why: (S, c, sc) => { const B = S._a.get(sc.cast.boaster), Ho = S._a.get(sc.cast.host);
    return [`${B.name} уже ${fem(B, 'поднялся', 'поднялась')} с чашей: за столом ждут, кто скажет следующим`,
      `сказанное за столом слышат ${Ho ? `${Ho.name} и ` : ''}ещё ${c.n} ${pl(c.n, 'человек', 'человека', 'человек')} — потом спросят`]; },
  opts: [
    { id: 'a', label: 'Поднять чашу и пообещать внести {=v} зерна в общий амбар до {=dueG}', // in a full barn the sack is not needed: he is told that it is the word that counts
      then: (S, c) => `${barnRich(S._g.get(c.g)) ? 'Амбар и так полон: здесь дорог не мешок, а слово при всех.' : 'Это обет при всех.'} Сдержите — запомнят, нарушите — запомнят тоже.`,
      do: [['vow', 'hero', 'host', { do: 'grain', v: '=vn' }, FEAST_VOW_DAYS], ['trustAll', '=wit', 'hero', 0.03]],
      say: '{hero} {you?поднимает|поднимаете} чашу на пиру и при всех {you?обещает|обещаете} {=vowText}' },
    { id: 'b', label: 'Поклясться поставить свою избу до {=dueH}', then: 'Обет при всех. Изба встанет — обет сдержан сам.',
      need: (S, c, sc, a) => !c.wb && !feastOwnHouse(S, a),
      do: [['vow', 'hero', 'host', { do: 'house' }, FEAST_HOUSE_DAYS], ['trustAll', '=wit', 'hero', 0.03]],
      say: '{hero} {you?клянётся|клянётесь} на пиру в «{=gname}» при всех {=vowText}' },
    // «Лес помнит» (58-woods): the beast that got away from him, known to the whole table by name
    { id: 'f', label: 'Пообещать взять {=wacc} по кличке {=wnick} до {=dueH}', then: '{=wnick} ушёл от вас, и за столом это знают все. Возьмёте — будут рассказывать внукам. Не возьмёте — тоже.',
      need: (S, c) => !!c.wb,
      do: [['vow', 'hero', 'host', { do: 'beast', b: '=wb', nick: '=wnick', nickA: '=wnickA', acc: '=wacc' }, FEAST_HOUSE_DAYS], ['trustAll', '=wit', 'hero', 0.03]],
      say: '{hero} {you?ставит|ставите} чашу и при всех {you?обещает|обещаете} {=vowText}. За столом делают ставки, и не все на {hero.acc}' },
    { id: 'c', label: 'Выпить ещё и сказать от души', then: 'Хмель может выручить, а может сказать за вас больше, чем вы хотели бы обещать.',
      roll: { p: 0.5,
        win: [['trustAll', '=wit', 'hero', 0.05]], winSay: '{hero} {you?говорит|говорите} на пиру складно и смешно: за столом смеются и пьют за {hero.acc}',
        lose: [['vow', 'hero', 'host', { do: 'grain', v: '=v2n' }, FEAST_VOW_DAYS]], loseSay: 'Хмель говорит за {hero.acc}: на пиру {hero?он|она|вы} при всех {you?обещает|обещаете} {=vowText}' } },
    { id: 'd', label: 'Осадить {boaster.acc}: пусть сначала сделает, потом хвастает', then: 'Поддержит стол — хвастун потеряет лицо. Не поддержит — посмеются над вами.',
      roll: { p: (S, c, sc, a) => clamp(0.4 + ((a.rep || 0) - (S._a.get(sc.cast.boaster).rep || 0)) * 0.6, 0.15, 0.8),
        win: [['rep', 'boaster', -0.03], ['rep', 'hero', 0.02], ['bond', 'boaster', 'hero', 'rival', '{hero?осадил|осадила|осадили} на пиру при всех', 0.35]],
        winSay: '{hero} {you?осаживает|осаживаете} {boaster.acc} на пиру: стол смеётся над хвастуном',
        lose: [['rep', 'hero', -0.02], ['trust', 'boaster', 'hero', -0.05]],
        loseSay: '{hero} {you?пытается|пытаетесь} осадить {boaster.acc} на пиру, но смеются над {hero.ins}' } },
    { id: 'e', label: 'Слушать, как хвастают другие', then: '{boaster} даст обет при всех. Сдержит или нет — увидите.',
      do: [['vow', 'boaster', 'host', { do: 'grain', v: '=bvn' }, FEAST_VOW_DAYS, '=witH']],
      say: '{boaster} на пиру при всех {boaster?обещает|обещает} {=vowText}' }
  ],
  def: 'e', days: 2
});
