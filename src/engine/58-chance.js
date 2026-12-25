// «На уме» — только чтение. Не создаём просьб и не разыгрываем исход заранее.
// Выбрать = отправить обычную команду. Идентификатор не раскрывает имя незнакомого места.
function heroChances(S) {
  const a = heroDeciding(S);
  if (!a || unfree(a) || awayOf(S, a)) return [];
  const H = S.hero, g = S._g.get(a.group), rows = [], by = a.id;
  const site = (p, group = null) => p ? { x: p.x, y: p.y, g: group } : null;
  const home = g?.home ? site(g.home, g.id) : null;
  const already = t => t != null && seasonKey({ tick: t, climate: S.climate }) === seasonKey(S);
  function add(k, key, stake, kind, args, info) {
    const row = { id: [by, k, key].join(':'), k, who: null, where: home && { ...home }, until: null,
      rival: null, risk: null, ...info, cmd: { kind, args: kind === 'answer' ? args : { by, ...args } } };
    if (row.until != null && row.until < S.tick) return;
    const w = row.where, d = w ? Math.hypot(a.x - w.x, a.y - w.y) : 0;
    const recent = row.since == null ? 1 : 1 + 30 / (30 + Math.max(0, S.tick - row.since));
    const urgent = row.until == null ? 1 : 1 + 15 / (15 + row.until - S.tick);
    rows.push({ score: stake * recent * urgent / (1 + d / 500), row });
  }

  for (const offer of heroBusiness(S).offers) {
    const cmd = offer.cmd || offer.contest?.cmd;
    if (!cmd) continue;
    add('business', offer.bid, 5, 'business', cmd.args, {
      source: 'Хозяин дела', who: offer.owner, where: offer.where, rival: offer.rival,
      title: offer.cmd ? `Купить ${SHOP_ACC[offer.kind]} за ${fmtM(offer.price)} зерна` : `${offer.title}. ${offer.contest.title}`,
      why: offer.why, risk: offer.cmd ? offer.risk : offer.contest.risk });
  }

  // Долг с известным сроком. Чужие слова, тайны и местонахождение дальних людей не показываем.
  for (const x of S.oaths || []) {
    if (x.by !== by || x.k !== 'grain' || x.st !== 'open' || a.wealth < x.what.v) continue;
    const m = S._a.get(x.to);
    if (!m || m.group !== a.group || !g?.home || !meetOf(S, a, m).ok) continue;
    add('word', x.id, 6, 'oathkeep', { to: m.id, id: x.id }, {
      who: m.id, since: x.t, until: x.due, source: 'Моё слово',
      title: `Отнести ${nameCase(m, 'dative')} ${fmtM(x.what.v)} зерна`,
      why: `Вы обещали отдать зерно до ${dateTo(x.due, S.climate)}. Сейчас у вас ${fmtM(a.wealth)}.`,
      risk: 'Если срок пройдёт, слово будет нарушено.' });
  }

  for (const x of spendView(S).acts) {
    if (x.cmd === 'dole' && already(H.doleT)) continue;
    const kin = S._a.get(x.to);
    if (x.to != null && (!kin || !g?.home || kin.group !== g.id)) continue;
    const wedding = x.cmd === 'wed' ? wedOf(S, kin) : null;
    add(x.cmd, x.to ?? g.id, x.cmd === 'kinbread' ? 6 : 3, x.cmd, kin ? { to: x.to } : { v: x.v }, {
      who: x.to ?? null, source: kin ? 'Родня' : 'Общий амбар', title: x.label, why: x.sub,
      since: wedding, until: wedding == null ? null : wedding + WED_DAYS });
  }
  const f = heroFavors(S);
  if (f && !f.wait && !already(H.favorT)) for (const { id, need: n } of f.list) {
    if (!n || n.busy || daylifeBusy(S, id) || !meetOf(S, a, S._a.get(id)).ok) continue;
    if (n.give === 'grain' && a.wealth < n.cost || n.give === 'logs' && !(H.logs >= 3)) continue;
    if (n.give === 'work' && H.task?.favor) continue;
    add('favor', n.k + ':' + id, n.k === 'bread' ? 5 : 3, 'favor', { to: id, need: n.k }, {
      who: id, source: 'Соседи', title: n.act, why: n.text,
      risk: n.give === 'work' ? 'До конца сезона своё дело придётся отложить.' : 'Помощь не обязывает голосовать за вас.' });
  }

  // «Соседи» (58-neighbours): where something has happened and he may still come
  for (const o of heroNear(S)?.open || []) if (!o.no)
    add('near', o.id, o.tie ? 8 : 6, 'near', { id: o.id }, { who: o.who, where: site(o, g.id), since: o.t, until: o.until, source: 'Соседи', title: `Пойти к ${nameCase(S._a.get(o.who), 'dative')}`,
      why: `${o.text}.${o.tie ? ` ${o.tie[0].toUpperCase()}${o.tie.slice(1)}: там вас ждут.` : ''}`, risk: 'Что сделать, решите на месте. Сходить и просто поздороваться ничего не стоит.' });

  if (g?.home && !g.dead) {
    const P = heroPower(S);
    if (P.L && !P.feastWait && a.wealth >= P.feast)
      add('feast', g.id, 3, 'feast', {}, { source: 'Сход', rival: P.L,
        title: `Созвать деревню на пир за ${fmtM(P.feast)} зерна`,
        why: `Во главе деревни — ${P.Lname}. За вами сейчас ${P.n} из ${P.of}. За столом можно склонить соседей на свою сторону.`,
        risk: 'Зерно потратите сразу. Сколько людей поддержит вас, решится на сходе.' });
    const haul = chiefHaul(S, a, g);
    if (haul) add('haul', g.id, 4, 'haul', {}, { source: 'Стройка', title: 'Отправить людей за лесом', why: haulLabel(haul) });

    // Берём ровно те варианты, которые предлагает выбор сезона или смена дела.
    const q = askOpen(S, 'season'), work = q ? null : heroWork(S, false, true);
    // Просьба может висеть несколько дней. Проверяем заново и хозяина поля, и доступность мастера.
    const opts = q ? seasonOptions(S, a, g, true).opts.filter(([k]) => q.opts.some(([old]) => k === old))
      .map(([opt, label, detail]) => ({ opt, label, detail })) : work.opts;
    for (const { opt, label, detail, who } of opts) {
      if (!['roof', 'field', 'learn', 'canvass'].includes(opt)) continue;
      const m = opt === 'learn' ? teacherFor(S, g, a) : null;
      if (opt === 'learn' && (!m || daylifeBusy(S, m.id) || awayOf(S, m))) continue;
      const args = q ? { ask: q.id, opt } : { since: work.since, opt, ...(who == null ? {} : { who }) };
      add(opt, m?.id ?? g.id, 3, q ? 'answer' : 'work', args, { who: m?.id ?? null, source: opt === 'canvass' ? 'Сход' : 'Своё дело',
        rival: opt === 'canvass' ? P.L : null,
        title: label, why: detail, since: q?.t ?? work?.since, until: q ? q.until - 1 : null, risk: work?.cost || null });
    }
  }

  // findNear уже скрывает залежи и не даёт названий, о которых герой не слышал.
  // a community still looking for its shore, or a season nobody has planned yet: first things first
  if (g && !g.home) return [];
  if (!already(H.lookT)) for (const p of findNear(S)) {
    if (!p.can) continue;
    add('look', p.x + ':' + p.y, p.heard ? 5 : 3, 'look', { x: p.x, y: p.y }, {
      where: site(p), source: p.heard ? 'Слух' : 'Окрестности',
      title: p.heard ? `Проверить слух о месте «${p.heard}»` : 'Сходить посмотреть новое место',
      why: `${p.dir}, ${String(p.km).replace('.', ',')} км в одну сторону. Там вы ещё не бывали: может найтись вода, руда или старое место. К ночи будете дома.`,
      risk: 'Уйдёт день и часть сил.' });
  }
  const p = sealedPlace(S);
  if (p && !H.dig && placeFound(S, p.id) && ['sealed', 'digging'].includes(p.seal.st) && reach(S, a.x, a.y, p.x, p.y))
    add('dig', p.id, 5, 'dig', {}, { where: site(p), source: 'Знакомое место', title: 'Раскопать ключ',
      why: `Вы бывали у ключа «${p.name}». Воду до сих пор запирают камни.` });
  const seenFord = S.places?.some(o => (o.kind === 'ford' || o.old === 'ford') && placeFound(S, o.id));
  if (seenFord && !a.guide && g?.leader !== by) {
    const spot = guideSpot(S, a);
    if (spot?.kind === 'ford' && placeFound(S, spot.id))
      add('guide', spot.id, 5, 'guide', {}, { where: site(spot), source: 'Знакомый брод',
        title: 'Поставить стан проводника', why: 'Вы знаете брод вдали от деревни. Можно брать плату за провод.',
        risk: g ? `Вы покинете «${g.name}». Заработок зависит от путников.` : 'Заработок зависит от путников.' });
  }
  const kinds = new Set(), out = [];
  for (const { row } of rows.sort((l, r) => r.score - l.score)) {
    if (kinds.has(row.k)) continue;
    kinds.add(row.k);
    out.push(row);
    if (out.length === 6) break;
  }
  return out;
}
