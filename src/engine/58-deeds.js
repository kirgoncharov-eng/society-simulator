/* ---------- ИВ6 «Действия на людях»: what a man wants now, and the 2–3 deeds the hero can do with him ---------- */
// The hero's deeds with people used to sit in the hero's sheet, in lists by kind: whom to help, whom to ask to vouch,
// whom to court, the feast and the challenge. Now they open from the man himself. The person card reads, in this order:
// what lies between you (КМ11.2), what he wants now, and the deeds that fit now. Each deed is an order the hero already
// has (favor, vouch, court, guardian, feast, challenge) or a ряд (lodge, share, pledge).
// What he wants is told only from what the hero can know: what the village sees (no roof, a hungry house, his side at
// the gathering, his need the hero was shown in КМ10.1), and a road of his own only when the hero knows the event that
// opened it. The same view marks on the map the people tied to the hero's aim and recent deeds.
// Read-only: the world is never touched, and nothing here draws a random number (tools/deeds-check.mjs).
const DEED_N = 3;
const DEED_VISIT = { favor: 1, vouch: 1, court: 1, guardian: 1, deal: 1 }; // a request is a visit (КМ11.1)
// the shared views, read once for a card or for the map
function deedCtx(S) {
  const a = heroDeciding(S); if (!a) return null;
  const g = a.group && S._g.get(a.group);
  const own = !!(g && g.home && !g.dead);
  return { a, g: own ? g : null, P: own ? heroPower(S) : null, G: own ? heroGathering(S) : null, F: own ? heroFavors(S) : null, R: own ? heroRival(S) : null };
}
// what m wants now, as far as the hero can know: { k, text } or null
function deedWant(S, c, m) {
  const { a, g, G, F, R } = c, same = !!g && m.group === g.id;
  const gx = G && G.list.find(x => x.id === m.id), fx = F && F.list.find(x => x.id === m.id && x.need);
  if (R && !R.quiet && R.ch === m.id && R.meet != null) return { k: 'power', text: `Хочет занять ваше место: ${R.meet ? `сход через ${R.meet} ${pl(R.meet, 'день', 'дня', 'дней')}` : 'сход сегодня'}` };
  const mv = R && !R.quiet && R.meet != null && mutV(S.hero.mut, m.id); // «Против вас»: whose side he is on, as far as the hero knows (58-mut)
  if (mv) return { k: 'rival', text: `На сходе: ${mutLvl(S, S.hero.mut, mv, mutKnow(mv))}` };
  if (R && !R.quiet && R.ch === m.id) return { k: 'power', text: `Метит на место главы: за ${fem(m, 'ним', 'ней')} ${R.n} из ${R.of}, для переворота нужно ${R.needN}` };
  if (fx) return { k: 'need', text: fx.need.text };
  if (gx && gx.side === 'waver') return { k: 'waver', text: `Колеблется, за кого встать на сходе: ${gx.sway}` };
  const ry = R && !R.quiet && R.you && R.meet == null && (R.yards || []).find(y => y.id === m.id);
  if (ry) return { k: 'rival', text: `Склоняется к ${nameCase(S._a.get(R.ch) || m, 'dative')}${ry.why.length ? `: ${ry.why.join(', ')}` : ''}` };
  for (const x of m.goals || []) if (!x.end && x.ev && knowsEv(S, x.ev)) return { k: 'goal', text: x.txt };
  if (same && g.leader === m.id && m !== a) {
    const angry = g.members.map(id => S._a.get(id)).filter(o => o && o !== m && (o.res || 0) > 0.55).length;
    return { k: 'chief', text: angry ? `Держать деревню: ропщут ${angry} из ${g.members.length - 1}` : 'Держать деревню в руках' };
  }
  if (same && m.age >= 18 && !m.house && !m.lodger) return { k: 'roof', text: m.shelter ? 'Своей избы: живёт в шалаше' : 'Крыши над головой: живёт без неё' };
  if (same && m.wealth < 0.5 && m.age >= 16) return { k: 'bread', text: 'Хлеба до жатвы: своего запаса почти нет' };
  if (!m.spouse && m.age >= 18 && m.age < 45 && !m.vow && same) return { k: 'match', text: m.sex === 'f' ? 'Выйти замуж' : 'Жениться' };
  if (gx && gx.side === 'for') return { k: 'for', text: 'Стоит за вас на сходе и ждёт от вас дела' };
  return null;
}
// the deeds with m that fit now, the ones that can be done first; at most DEED_N
function deedActs(S, c, m) {
  const { a, g, P, G, F, R } = c, out = [], same = !!g && m.group === g.id;
  const meet = meetOf(S, a, m), walk = meet.ok && !meet.here && meet.km > 0 ? `идти ${String(meet.km).replace('.', ',')} км` : '';
  const add = x => {
    if (DEED_VISIT[x.cmd || x.k] && !meet.ok) { x.ok = false; x.why = meet.away ? `${m.name} нет дома: ${meet.away}` : meet.why; }
    else if (x.ok && DEED_VISIT[x.cmd || x.k] && walk) x.sub = x.sub ? `${x.sub} · ${walk}` : walk;
    out.push(x);
  };
  // КМ10.1: help with his need
  const fx = F && F.list.find(x => x.id === m.id && x.need);
  if (fx) {
    const n = fx.need, can = !n.busy && !F.wait && (n.give === 'work' || (n.give === 'logs' ? F.logs >= 3 : a.wealth >= n.cost));
    add({ k: 'cmd', cmd: 'favor', to: m.id, label: n.act, ok: can, sub: can ? `${fem(m, 'Он', 'Она')} будет вам ${fem(m, 'обязан', 'обязана')}` : '',
      why: can ? '' : n.busy ? 'вы и так работаете на них' : F.wait ? `следующая помощь через ${F.wait} ${pl(F.wait, 'день', 'дня', 'дней')}` : n.give === 'logs' ? 'своих брёвен не хватает' : `нужно ${fmtM(n.cost)} зерна, у вас ${fmtM(a.wealth)}` });
  }
  // КМ10.2: one of weight vouches for the hero before the gathering
  const gx = G && G.list.find(x => x.id === m.id);
  if (gx && gx.canVouch) add({ k: 'cmd', cmd: 'vouch', to: m.id, label: 'Просить поручиться за вас перед сходом', ok: G.vouchLeft > 0,
    sub: `За ${fem(m, 'ним', 'ней')} пойдут колеблющиеся`, why: G.vouchLeft > 0 ? '' : 'за вас уже ручаются двое' });
  // the gathering: stand against the leader, on the leader's own card
  if (P && P.L === m.id && G && g.members.length >= 4) {
    const C = winterCan(S); if (C && C.fit) add({ k: 'winter', label: 'Собрать деревню против вождя', ok: C.ok, sub: `Восемь недель до схода. Нужны ${C.need} из ${C.of}`, why: C.why });
    add({ k: 'sure', cmd: 'challenge', label: 'Выйти против вождя', ok: !P.cool, risky: !G.win,
      sub: `За вас ${G.n} из ${G.of}, нужно ${G.needN}${G.win ? ': власть ваша' : ': сейчас проиграете'}`, why: P.coolWhy });
  }
  // a feast warms the whole village: on the card of the leader, of a waver, of the pretender and of those who lean to him
  const warmTo = (P && P.L === m.id) || (gx && gx.side === 'waver') || (R && !R.quiet && R.you && (R.ch === m.id || (R.yards || []).some(y => y.id === m.id)));
  if (same && warmTo) {
    const cost = feastCost(g), wait = Math.max(0, (S.hero.feastT || -1e9) + FEAST_COOL - S.tick), can = !wait && a.wealth >= cost + AIM_SUPPER; // he eats before the order is carried out (58-aim)
    // a feast out of reach is said once, on the leader's card; on the others it would only crowd the deeds
    if (can || (P && P.L === m.id) || (g.leader === a.id && R && R.ch === m.id)) add({ k: 'cmd', cmd: 'feast', label: `Задать пир (${fmtM(cost)})`, ok: can, sub: 'Вся деревня станет к вам теплее',
      why: wait ? `пир был недавно: следующий через ${wait} ${pl(wait, 'день', 'дня', 'дней')}` : a.wealth >= cost ? 'зерна впритык: поужинаете — и на пир уже не хватит' : `нужно ${fmtM(cost)} зерна, у вас ${fmtM(a.wealth)}` });
  }
  // КМ4: court him or her
  if (!a.spouse && !m.spouse && grownPair(a, m) && m.sex !== a.sex) {
    const cc = courtChoices(S, a.id, 24).find(x => x.id === m.id), mourn = S.tick - (a.widowT || -1e9) < 360;
    if (cc) add({ k: 'cmd', cmd: 'court', to: m.id, label: a.sex === 'f' ? `Позвать ${m.name} в мужья` : `Посвататься к ${nameCase(m, 'dative')}`, ok: !mourn,
      sub: `${cc.likely ? 'Скорее согласится' : 'Скорее откажет'}${cc.why && cc.why.length ? `: ${cc.why[0]}` : ''}`, why: mourn ? 'год траура ещё не прошёл' : '' });
  }
  // a ряд inside the village
  if (same) {
    if (!a.house && m.house && !m.lodger) add({ k: 'deal', deal: 'lodge', to: m.id, label: 'Проситься на постой', ok: true, sub: 'Крыша на зиму за плату к жатве' });
    if ((g.fields || []).some(x => x.owner === m.id && !x.pledge && !x.share)) add({ k: 'deal', deal: 'share', to: m.id, label: 'Взять поле исполу', ok: true, sub: 'Половина урожая — хозяину' });
    if ((m.wealth || 0) > 10 && a.wealth < 4 && (a.house || (g.fields || []).some(x => x.owner === a.id))) add({ k: 'deal', deal: 'pledge', to: m.id, label: 'Попросить зерна в заклад', ok: true, sub: 'Своего зерна мало: под ваше поле или двор' });
  }
  // КМ4: a guardian for the small children (разбор 2: or another one, when the one named has turned against the hero)
  const wf = wardFoe(S, a);
  if ((S.kids || []).some(k => k.mo === a.id || k.fa === a.id) && m.id !== a.spouse && m.age >= 20 && m.age < 60 && bondW(m, a) >= 0 && (m.trust[a.id] || 0) > -0.12
    && (wf ? wf.id !== m.id : !(S.rights || []).some(r => r.what === 'ward' && r.of === a.id && r.end === undefined)) && (same || kin(a, m)))
    add({ k: 'cmd', cmd: 'guardian', to: m.id, label: wf ? 'Назвать опекуном детей вместо ' + nameCase(wf, 'genitive') : 'Назвать опекуном детей', ok: true, sub: kin(a, m) || (m.trust[a.id] || 0) > 0.15 || bondW(m, a) > 0 ? 'Скорее согласится' : 'Может отказать: вы не так близки' });
  const rank = x => !x.ok ? 2 : x.risky ? 1 : 0; // what can be done, then what can be done at a risk (a challenge that loses), then what cannot
  out.sort((p, q) => rank(p) - rank(q));
  return out.slice(0, DEED_N);
}
// the people tied to the hero's aim and recent deeds: id → why, in a word (for the map)
function deedLinks(S, c, aim) {
  const H = S.hero, out = new Map(), put = (id, why) => { if (id != null && id !== c.a.id && !out.has(id) && S._a.has(id)) out.set(id, why); };
  for (const id of (aim && aim.who) || []) put(id, 'aim');
  for (const x of (aim && aim.acts) || []) if (x.k === 'cmd' && DEED_VISIT[x.cmd]) put(x.arg, 'aim'); // a deed with a man, not a move
  if (c.R && !c.R.quiet && c.R.ch != null && (c.R.you || aim && aim.key === 'power')) put(c.R.ch, 'aim');
  for (const x of (c.G && c.G.list) || []) if (x.side === 'waver' && x.sway && aim && aim.key === 'power') put(x.id, 'aim');
  const T = H.task;
  if (T && T.who != null) put(T.who, 'deed');
  if (H.helpBack && (H.helpBack.state === 'owed' || H.helpBack.state === 'pledged')) put(H.helpBack.who, 'deed');
  for (const v of H.vouch || []) put(v.id, 'deed');
  const met = Object.entries(H.met || {}).filter(([, v]) => S.tick - v.t < 60).sort((p, q) => q[1].t - p[1].t);
  for (const [id] of met.slice(0, 3)) put(+id, 'deed');
  return out;
}
// the person card: what lies between you is pastView; this is what he wants and what you can do
function personDeeds(S, id) {
  const c = deedCtx(S), m = S._a.get(id);
  if (!c || !m || m === c.a || m.dead) return null;
  const aim = heroAim(S, S.hero.aim), links = deedLinks(S, c, aim);
  return { want: deedWant(S, c, m), acts: deedActs(S, c, m), link: links.get(m.id) || null, aim: aim ? aim.title : '' };
}
// the map: who is tied to the aim and recent deeds; the rest are shown calmer
function deedPeople(S) {
  const c = deedCtx(S); if (!c) return null;
  const aim = heroAim(S, S.hero.aim), links = deedLinks(S, c, aim), out = {};
  for (const [id, why] of links) out[id] = why;
  return { aim: aim ? aim.title : '', ids: out };
}
// разбор 2: the guardian the hero named has turned against him (deposed by him, an enemy, no trust left): the right still
// stands in the register, and he would take the children; the hero is told so and may name another
function wardFoe(S, a) {
  const r = (S.rights || []).find(x => x.what === 'ward' && x.of === a.id && x.end === undefined), m = r && S._a.get(r.who);
  if (!m) return null;
  if (bondW(m, a) < 0 || (m.trust[a.id] || 0) <= -0.12) return m;
  for (const id in (S.hero && S.hero.ev) || {}) {
    const ev = eventById(S, +id);
    if (ev && ev.type === 'coup' && ev.who && ev.who[0] === a.id && ev.who[1] === m.id && ev.t >= r.since && !/проигрывает/.test(ev.text || '')) return m;
  }
  return null;
}
