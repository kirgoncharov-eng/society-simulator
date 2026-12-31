/* ---------- Выбор героя: мир больше не решает за игрока (модель m81) ---------- */
// The author played and found the hero a spectator of his own life: the world married him, put him up as a lodger, took
// him into a retinue and turned his faith before he could act. Here every such turn, where a rule of the world would
// choose for the hero, becomes the player's choice (S.hero.asks). Nothing new is invented: the question comes from the
// same cause the rule would act on (a woman chooses him, the leader wants another sword, the village presses an
// unbeliever, a neighbour comes for grain), the options are the ones the rule itself knows, and each says what it costs.
// - Only a hero who decides (order «decide», which the page gives at once) is asked: a hero who only looks changes nothing
//   (КМ1.3), and the tools keep their measured worlds.
// - An unanswered question falls to the rule's own answer when its days run out: the world does not wait (the page stops
//   time on every new question that cannot wait; since СХ.3 what has no hurry waits aside, or for the council — askSide).
// - Answers go through the day-boundary queue (order «answer»): one seed with one record of intentions is one world.
// - The world never breaks the hero's word or goes courting for him: those he does by his own orders.
const ASK_DAYS = { court: 5, place: 6, hands: 5, boss: 6, season: 6, case: 5, war: 10, threat: 8, exile: 20, hered: 30, band: 20, wed: 12, retainer: 20, faith: 30, lodge: 20, pledge: 20, ryadIn: 15, feud: 20, fall: 30 };
const ASK_COOL = 360 * 2;        // a refusal is not asked again of the same person for two years
const ASK_OPT = ['yes', 'no', 'look', 'gift', 'wait', 'serve', 'roof', 'field', 'hunt', 'court', 'help', 'help2', 'learn', 'canvass', 'a', 'b', 'c', 'rule', 'build', 'build2', 'raid', 'peace', 'retinue', 'guard', 'trade', 'teach', 'elder', 'stay', 'friend', 'lead', 'back']; // КМ10.5: after the fall; m82–m84: the season's work, its cases, the works of a role

const deciding = (S, a) => !!(a && S.hero && S.hero.decide && !S.hero.dead && S.hero.id === a.id);
const heroDeciding = S => (S.hero && S.hero.decide && !S.hero.dead ? S._a.get(S.hero.id) || null : null);
function askOpen(S, k, pred) { for (const x of (S.hero && S.hero.asks) || []) if (x.k === k && (!pred || pred(x))) return x; return null; }
function askRefused(S, k, who) { const t = S.hero && S.hero.no && S.hero.no[k + ':' + (who || 0)]; return t !== undefined && S.tick - t < ASK_COOL; }
function askNo(S, k, who) { (S.hero.no || (S.hero.no = {}))[k + ':' + (who || 0)] = S.tick; }
// how many times within a year the clock has stopped for him: a question, the season's council, a birth, a death (58-chronicler paceNote)
const heroHalts = S => (S.hero.halts || []).filter(t => S.tick - t < 360).length;
// a question to the hero: why it comes (a chronicle line if there is one), the options and what the rule would do
function ask(S, k, o) {
  const H = S.hero;
  H.askId = (H.askId || 0) + 1;
  const x = Object.assign({ id: H.askId, k, t: S.tick, until: S.tick + (ASK_DAYS[k] || 15) }, o);
  askSide(S, x); pacedAsk(S, x);
  if (x.side) paceNote(S, 1);
  else if (!x.own) { if (x.k !== 'season') H.stopW = S.tick; paceNote(S, 0, x.grave || PACE_GRAVE.has(x.k)); } // stopW: without the season's council, which comes in its own time; own: he has gone there himself, nothing has stopped him
  if (o.ev && eventById(S, o.ev)) x.ev = cite(S, o.ev); else delete x.ev;
  (H.asks || (H.asks = [])).push(x);
  const St = S.stats.asks || (S.stats.asks = {}); St[k] = (St[k] || 0) + 1;
  return x;
}

// СХ.3 «Совет сезона»: what has no hurry does not stop time (x.side: the page shows it aside, time goes on). A case of
// the season's work waits till the season's end (it is about this season's work); a neighbour's request, a call to the
// retinue, the village's faith wait for the council at the turn of the season (x.council), where the page gathers them
// on one screen with the choice of the season's work. An unanswered one falls to the rule's answer, as before. A hungry
// neighbour's pledge and the hero's own hunger do not wait for the council: they keep their days, aside.
// «Меньше остановок»: a dispute brought to his judgement, the hands and the master for a building wait aside too, and so
// does a scene (58-scene, sceneNow): only what is over by tomorrow, a turn of life or a danger stops the clock.
const ASK_SIDE = new Set(['case', 'ryadIn', 'lodge', 'retainer', 'faith', 'court', 'hands', 'boss']);
const RETAINER_CALM = 360; // the chief looks at a man for a year before he calls him to his retinue: in the first months the player does not yet know what a chief is
const ASK_WAIT = { case: 20, court: 20, hands: 15, boss: 15, place: 10 }; // days aside; the rest wait for the council of the season
// the budget of stops (58-chronicler): what may not stop the clock today waits aside, with days enough to be seen there; and
// when the clock has not stopped for long, what would have waited aside is asked aloud. A scene has asked already (scenePace)
function pacedAsk(S, x) {
  if (x.k === 'scene' || x.own) return;
  const kind = PACE_GRAVE.has(x.k) ? 'grave' : PACE_MUST.has(x.k) ? 'turn' : 'plain';
  if (x.side) { if ((paceStill(S) || x.fresh) && paceMay(S, 'plain')) { delete x.side; delete x.council; x.until = Math.min(x.until, S.tick + 12); } return; }
  if (x.k === 'season' && paceYear(S) >= PACE_ROOM && !paceStill(S)) {} // a year already full: his work goes on as it went, and the question waits on the council's page
  else if (paceMay(S, kind) || x.k === 'fall' || x.k === 'oath' && (x.def !== 'keep' || paceYear(S) < PACE_YEAR)) return; // a word whose day has come waits for nobody
  x.side = 1; if (x.k === 'oath') return; // …but a tenth stop in a year it is not: he has what he promised, and unanswered the word is simply kept on its day
  x.until = Math.max(x.until, S.tick + (x.k === 'season' ? PACE_WAIT * 2 : PACE_WAIT));
}
const STOP_GAP = 90;             // days after a stop (the season's council aside) without a chance stop of the season's work (a fresh track, a blizzard)
function seasonTurn(S, t) { const s = seasonOf(t, S.climate); for (let d = t + 1; d < t + 200; d++) if (seasonOf(d, S.climate) !== s) return d; return t + 90; }
function askSide(S, x) {
  // Immediate on-the-spot cases (blizzard in the woods, fresh beast track, tonight's meeting, caught thief)
  // stop time at once and never sit aside for 20 days.
  if (x.urgent) {
    if (x.days) x.until = S.tick + x.days;
    return;
  }
  if (!ASK_SIDE.has(x.k)) return;
  x.side = 1;
  const turn = seasonTurn(S, S.tick);
  if (x.k === 'case') { x.until = Math.max(x.until, Math.min(S.tick + ASK_WAIT.case, turn - 1)); return; }
  if (ASK_WAIT[x.k]) { x.until = Math.max(x.until, S.tick + ASK_WAIT[x.k]); return; }
  const deal = x.k === 'ryadIn' && dealById(S, x.deal);
  if (deal && deal.kind === 'pledge') return;
  x.council = turn; x.until = Math.max(x.until, turn + ASK_DAYS.season);
}

/* --- where the world would choose for the hero --- */
// a wedding: the woman chooses the man (families) or answers his courting (courtMonth); one of them is the hero
// the hero's own people among these: parents and children first, then the sworn, then friends
function ownAmong(S, a, ids, n) {
  return ids.map(id => S._a.get(id)).filter(p => p && p !== a && p.id !== a.spouse && p.age >= 15).map(p => {
    const b = (a.bonds && a.bonds[p.id] || [])[0], w = p.id === a.mother ? 'ваша мать' : p.id === a.father ? 'ваш отец' : p.mother === a.id || p.father === a.id ? fem(p, 'ваш сын', 'ваша дочь') : b === 'sworn' ? fem(p, 'ваш названый брат', 'ваша названая сестра') : b === 'friend' ? fem(p, 'ваш друг', 'ваша подруга') : '';
    return w && { p, w, k: /мать|отец|сын|дочь/.test(w) ? 0 : b === 'sworn' ? 1 : 2 };
  }).filter(Boolean).sort((x, y) => x.k - y.k || x.p.id - y.p.id).slice(0, n);
}
// what the move costs the hero: whom he leaves here and how they live there
function wedLeaves(S, a, og) {
  const g = a.group && S._g.get(a.group); if (!g || !og) return [];
  const near = ownAmong(S, a, g.members, 2).map(x => `${x.p.name}, ${x.w}`);
  return [near.length ? `здесь ${near.length > 1 ? 'останутся' : 'останется'} ${near.join(', и ')}` : '',
    og.thirst ? `в «${og.name}» плохо с водой` : og.sick ? `в «${og.name}» сейчас мор` : og.treasury < og.members.length * 0.7 ? `амбар в «${og.name}» почти пуст` : ''].filter(Boolean);
}
function askWed(S, f, m) {
  const a = deciding(S, f) ? f : deciding(S, m) ? m : null;
  if (!a) return false;
  const o = a === f ? m : f;
  if (!grownPair(f, m)) return true; // not asked and not wed: one of the two is not grown yet
  if (askRefused(S, 'wed', o.id) || askOpen(S, 'wed')) return true;
  const og = o.group && S._g.get(o.group), mover = wedMover(S, f, m);
  const why = [
    `${yrsOld(o)}, ${og ? `из «${og.name}»` : 'без общины'}`,
    trustLine(a, o),
    mover === a ? `жить придётся в «${og.name}», у ${a === f ? 'мужа' : 'жены'}` : mover === o ? `${o.name} переедет к вам` : '',
    ...(mover === a ? wedLeaves(S, a, og) : []),
    bondLine(S, a, o)
  ].filter(Boolean);
  ask(S, 'wed', {
    title: a === f ? `${o.name} сватается к вам` : `${o.name} хочет пойти за вас`,
    why, who: o.id, f: f.id, m: m.id, def: 'yes',
    opts: [['yes', a === f ? 'Пойти за него' : 'Жениться', 'Свадьба, общий двор, дети — род продолжится.'],
      ...(!S.hero.woo || !wooOn(S) ? wooCast(S, a, o)?.f ? [['look', 'Сначала присмотреться', `Пять вечеров: узнаете, что за человек и чего ждёт родня. А там решите.`]] : [] : []),
      ['no', 'Отказать', `${o.name} обидится. Ждать ${a === f ? 'другого' : 'другую'} — время уходит, а без ${a === f ? 'мужа' : 'жены'} нет наследника.`]]
  });
  return true;
}
// the leader wants the hero in his retinue
function askRetainer(S, c, L, g) {
  if (!deciding(S, c)) return false;
  if (askRefused(S, 'retainer', L.id) || askOpen(S, 'retainer')) return true;
  ask(S, 'retainer', {
    title: `${homeHead(c, L, 'вождь')} зовёт вас в дружину`,
    why: [`вождь богат и держит при себе людей с оружием`, trustLine(c, L), `в «${g.name}» ${g.members.length} ${pl(g.members.length, 'человек', 'человека', 'человек')}`].filter(Boolean),
    who: L.id, L: L.id, g: g.id, def: 'yes',
    opts: [['yes', 'Пойти в дружину', 'Вождь кормит: около 7 мер в год. Зато в сечу идёте по его слову, а враги вождя — ваши враги.'],
      ['no', 'Остаться при своём хозяйстве', `Вы вольны, но ${L.name} это запомнит.`]]
  });
  return true;
}
// the village presses an unbeliever
function askFaith(S, a, g, fid) {
  if (!deciding(S, a)) return false;
  if (askRefused(S, 'faith', fid) || askOpen(S, 'faith')) return true;
  const f = faithOf(S, fid), mine = a.faith && faithOf(S, a.faith);
  ask(S, 'faith', {
    title: `В «${g.name}» косятся на вашу веру`,
    why: [`деревня держится ${f ? faithCase(f, 'gen') : 'своей веры'}`, mine ? `вы держитесь ${faithCase(mine, 'gen')}` : '', 'иноверцу в деревне живётся тяжело'].filter(Boolean),
    who: g.leader, fid, g: g.id, def: 'yes',
    opts: [['yes', `Принять ${f ? faithCase(f, 'acc') : 'их веру'}`, 'Соседи перестанут коситься. Вера отцов уйдёт из вашего рода.'],
      ['no', 'Держаться веры отцов', 'Вы останетесь чужим в своей деревне: доверие к вам упадёт. Через пару лет спросят снова.']]
  });
  return true;
}
// no free house: whom to ask for a roof
function askLodge(S, H, O, h, rent) {
  if (!deciding(S, H) || H.house === h.id) return false; // the term ran out where he already lives: the same host renews
  if (askOpen(S, 'lodge') || hgrHard(S)) return true; // in the hungry winter he sleeps where he sleeps
  ask(S, 'lodge', {
    title: 'Своей избы пока нет',
    why: [`свободной избы в деревне нет, изба на всех ставится месяцами`, `у ${nameCase(O, 'genitive')} есть место`, trustLine(H, O)].filter(Boolean),
    who: O.id, O: O.id, h: h.id, rent, def: 'yes',
    opts: [['yes', `Проситься на постой к ${nameCase(O, 'dative')}`, `Крыша над головой за ${fmtM(rent)} зерна в год. ${O.name} может и отказать.`],
      ['no', 'Жить в шалаше', 'Ничего не платите, но зимой в шалаше болеют. Через полгода можно попроситься снова.']]
  });
  return true;
}
// the hero is in want: the world would pledge his field or yard for grain
function askPledge(S, m, L, g, o) {
  if (!deciding(S, m)) return false;
  if (askOpen(S, 'pledge')) return true;
  ask(S, 'pledge', {
    title: 'Зерно кончилось',
    why: [`ваш запас — ${fmtM(m.wealth)}`, `${L.name} даст ${fmtM(o.grain)} зерна под ${o.field != null ? 'ваше поле' : 'ваш двор'}`, `выкупить можно за ${fmtM(o.price)} в ${PLEDGE_YEARS} ${pl(PLEDGE_YEARS, 'год', 'года', 'лет')}, иначе ${o.field != null ? 'поле' : 'двор'} останется у него`],
    who: L.id, offer: o, g: g.id, def: 'yes',
    opts: [['yes', `Заложить ${o.field != null ? 'поле' : 'двор'}`, 'Хлеб сейчас. Не выкупите — потеряете землю.'],
      ['no', 'Затянуть пояс', 'Земля останется при вас, но голод бьёт и по детям.']]
  });
  return true;
}
const LODGE_ASK_GAP = 60; // days between lodgers who come to the hero's own door
// a neighbour comes to the hero: to pledge for his grain, to take his field on half-shares, to lodge in his house
function askRyadIn(S, d, j) {
  const J = S._a.get(j.by), a = S._a.get(j.asker);
  if (!deciding(S, J) || d.cmd || d.heroSay || j.hard.length) return false;
  const asked = askOpen(S, 'ryadIn', x => x.deal === d.id);
  if (d.kind === 'lodge' && !asked) { // review 8: after every storm four neighbours asked the same thing on four mornings
    if (S.tick - (S.hero.lodgeAsk ?? -1e9) < LODGE_ASK_GAP || hgrHard(S)) return false; // the household answers by itself, as it would without a player
    S.hero.lodgeAsk = S.tick;
  }
  if (!asked) {
    const what = d.kind === 'pledge' ? `просит ${fmtM(d.grain)} зерна под ${d.field != null ? 'своё поле' : 'свой двор'}`
      : d.kind === 'share' ? 'просит ваше поле: урожай пополам' : d.kind === 'lodge' ? `просится к вам на постой за ${fmtM(d.rent)} в год` : 'рядится с вами';
    const opts = [['yes', d.kind === 'pledge' ? 'Дать зерно под заклад' : d.kind === 'share' ? 'Отдать поле исполу' : 'Пустить', d.kind === 'pledge' ? `Не выкупит за ${fmtM(d.price)} — ${d.field != null ? 'поле' : 'двор'} ваш. Зато в деревне скажут, что вы наживаетесь на беде.` : d.kind === 'share' ? 'Половина урожая с поля ваша, работа — его.' : 'Плата зерном каждый год, но в доме станет теснее.'],
      ['no', 'Отказать', `${a.name} запомнит отказ.`]];
    if (d.kind === 'pledge' && J.wealth >= d.grain * 0.5 + 6) opts.splice(1, 0, ['gift', `Дать ${fmtM(Math.round(d.grain * 5) / 10)} даром`, 'Свои меры не вернутся, зато друг на всю жизнь и добрая слава в деревне.']);
    ask(S, 'ryadIn', { title: `${a.name} ${what}`, why: [a.wealth < 0 ? `у ${nameCase(a, 'genitive')} нет хлеба` : '', `ваш запас — ${fmtM(J.wealth)}`, trustLine(J, a)].filter(Boolean),
      who: a.id, deal: d.id, def: j.ok ? 'yes' : 'no', opts });
  }
  if (!(S.dealQ || []).some(q => q[0] === 'offer' && q[1] === d.id)) (S.dealQ || (S.dealQ = [])).push(['offer', d.id]);
  return true;
}
// the hero's kin was killed: the world swore revenge for him; the player may let it go
function askFeud(S, a) {
  const f = a.feud;
  if (!f || f.done || f.asked) return;
  f.asked = S.tick;
  ask(S, 'feud', {
    title: `Убит ${f.rel === 'мать' ? 'ваша мать' : f.rel === 'отца' ? 'ваш отец' : 'ваш родич'} ${f.v}`,
    why: [`${f.Lname ? `виновен ${f.Lname}` : `виновны люди «${f.gname}»`}`, 'по обычаю родня клянётся мстить'], ev: f.ev, who: f.L || null, def: 'yes',
    opts: [['yes', 'Поклясться отомстить', 'Кровь за кровь. Месть может стоить вам жизни и начать войну деревень.'],
      ['no', 'Отпустить обиду', 'Вражда кончится на вас. Кто-то в роду скажет, что вы слабы.']]
  });
}

/* --- the answers --- */
function answerCmd(S, o) {
  const H = S.hero, a = H && S._a.get(H.id);
  if (!a || H.dead) return { ok: false, why: 'героя нет' };
  const i = (H.asks || []).findIndex(x => x.id === o.ask);
  if (i < 0) return { ok: false, why: 'этот вопрос уже решён' };
  const x = H.asks[i];
  if (!x.opts.some(p => p[0] === o.opt)) return { ok: false, why: 'такого ответа нет' };
  H.asks.splice(i, 1);
  paceUnraise(S, x);
  const r = askResolve(S, a, x, o.opt, false);
  if (x.k === 'season' && o.keep !== undefined) { if (o.keep && r.ok) habitSet(S, a, o.opt); else habitDrop(S, 'off'); } // КМ8
  return r;
}
function decideCmd(S, o) { if (!S.hero) return { ok: false, why: 'героя нет' }; if (o.on === false) delete S.hero.decide; else S.hero.decide = 1; return { ok: true }; }
// a question that has lost its sense is taken away, and the count of questions knows it: none is lost in silence
function askMoot(S, x) { const St = S.stats.asks || (S.stats.asks = {}), k = x.k + '_moot'; St[k] = (St[k] || 0) + 1; }
function askDay(S) {
  const H = S.hero, a = H && S._a.get(H.id);
  if (!a) return;
  if (H.decide && a.feud && !a.feud.done && !a.feud.asked && S.tick - a.feud.t < 30) askFeud(S, a);
  if (!H.asks || !H.asks.length) return;
  // ИВ0: a request for a roof loses its sense once the family has one (its own house was raised, kin took it in)
  for (const x of H.asks.slice()) if (x.k === 'lodge' && a.house) { H.asks.splice(H.asks.indexOf(x), 1); askMoot(S, x); }
}
// the days of a question ran out: the rule's own answer — only after the player's orders of the day are heard (59-day-intents).
// Review 8: it ran first, so an answer given on the last day was lost and the blizzard always ended in «бросить всё»
function askExpire(S) {
  const H = S.hero, a = H && S._a.get(H.id);
  if (!a || !H.asks) return;
  for (const x of H.asks.slice()) if (S.tick >= x.until) { H.asks.splice(H.asks.indexOf(x), 1); askResolve(S, a, x, x.def, true); }
}
function askResolve(S, a, x, opt, late) {
  const was = x.k === 'season' ? null : goalCount(S, a), T = turnLook(S, a, x), r = askAnswer(S, a, x, opt, late), H = S.hero; // the season's own work counts itself
  const turn = H && H.last1 && x.k !== 'season' && turnWord(S, a, x, T); if (turn) H.last1.turn = turn; // the page holds the clock only for these (58-chronicler)
  const step = was && H && !H.dead && S._a.has(a.id) && goalStep(was, goalCount(S, a)); if (step && H.last1) H.last1.goal = step;
  return r;
}
function askAnswer(S, a, x, opt, late) {
  const H = S.hero, o = x.who != null ? S._a.get(x.who) : null, St = S.stats.asks || (S.stats.asks = {});
  St[x.k + '_' + opt + (late ? '_late' : '')] = (St[x.k + '_' + opt + (late ? '_late' : '')] || 0) + 1;
  H.last1 = { k: x.k, opt, t: S.tick, title: x.title, label: (x.opts.find(p => p[0] === opt) || [])[1] || '', late: late ? 1 : 0 };
  const said = (txt, ok) => { H.last1.txt = txt; return { ok: ok !== false, said: txt }; };
  const g = a.group && S._g.get(a.group);
  if (x.k === 'scene') return sceneResolve(S, a, x, opt, late, said); // Ш2 (58-scene)
  if (x.k === 'season') return seasonPick(S, a, x, opt, said); // m82
  if (x.k === 'case') return caseResolve(S, a, x, opt, said); // m83
  if (x.k === 'place') return said(''); // a save from before Фаза А: the place is chosen on the map now
  if (x.k === 'hands') return handsResolve(S, a, x, opt, late, said); // КМ9.3
  if (x.k === 'boss') return bossResolve(S, a, x, opt, late, said);
  if (x.k === 'court') return courtResolve(S, a, x, opt, late, said); // КМ9.5
  if (x.k === 'fall') return fallResolve(S, a, x, opt, said); // КМ10.5
  if (x.k === 'oath') return oathAskResolve(S, a, x, opt, late, said); // «Срок слова» (58-oaths-due)
  if (x.k === 'brink') return brinkResolve(S, a, x, opt, late, said); // «На краю» (58-danger)
  if (x.k === 'will') return willResolve(S, a, x, opt, late, said); // «Без вас — не вы» (58-will)
  if (x.k === 'kid') return kidResolve(S, a, x, opt, late, said); // шаг 3 к «можно играть» (58-sickkid)
  if (x.k === 'war' || x.k === 'threat' || x.k === 'exile' || x.k === 'hered' || x.k === 'band') { const r = roleResolve(S, a, x, opt, said); orderAsk(S, a, x, opt, r, late); return r; } // m84, КМ9.1
  if (x.k === 'wed') {
    const f = S._a.get(x.f), m = S._a.get(x.m);
    if (opt === 'look') { const q = wooBegin(S, x.who, 1); if (!q.ok) { x.until = Math.max(x.until, S.tick + ASK_DAYS.wed); H.asks.push(x); } return said(q.ok ? `Пять вечеров: ${o ? o.name : ''}` : `Присмотреться не выйдет: ${q.why}`, q.ok); }
    if (opt === 'yes') {
      if (!f || !m || f.spouse || m.spouse || kin(f, m) || !grownPair(f, m)) return said('Поздно: свадьбе не бывать', false);
      marry(S, f, m);
      const mate = f === a ? m : m === a ? f : null; return said(mate ? `Вы сыграли свадьбу. ${mate.name} теперь ${fem(mate, 'ваш муж', 'ваша жена')}` : `Свадьба: ${f.name} и ${m.name}`);
    }
    askNo(S, 'wed', x.who);
    if (o) { bump(o, a, -0.15); const ev = note(S, 'marriage', `${a.name} ${fem(a, 'отказывает', 'отказывает')} ${nameCase(o, 'dative')}`, a.x, a.y, g ? g.hue : 0, { who: [a.id, o.id], gs: [a.group, o.group].filter(Boolean) }).id; bio(S, a, 'love', `Отказывает ${nameCase(o, 'dative')}`, ev); }
    return said(o ? `${o.name} уходит ни с чем и затаивает обиду` : 'Отказ');
  }
  if (x.k === 'retainer') {
    const L = S._a.get(x.L), G = S._g.get(x.g);
    if (opt === 'yes') {
      if (!L || !G || L.id !== G.leader || a.group !== G.id) return said('Поздно: место в дружине занято', false);
      a.patron = L.id; bump(a, L, 0.2); a.lastPatron = L.id; a.retG = G.id;
      const ev = note(S, 'arc', `${a.name} ${fem(a, 'поступает', 'поступает')} в дружину вождя ${nameCase(L, 'genitive')}`, a.x, a.y, G.hue, { who: [a.id, L.id], gs: [G.id] }).id;
      bio(S, a, 'retainer', `Поступает в дружину вождя ${nameCase(L, 'genitive')} в «${G.name}»`, ev);
      return said(`Вы в дружине ${nameCase(L, 'genitive')}: ${fem(L, 'он', 'она')} кормит, вы служите`);
    }
    askNo(S, 'retainer', x.L); if (L) bump(L, a, -0.08);
    return said(L ? `${L.name} ${fem(L, 'недоволен', 'недовольна')}, но берёт другого` : 'Вы остаётесь при своём');
  }
  if (x.k === 'faith') {
    if (opt === 'yes') { joinFaith(S, a, x.fid, 'pressure'); S.stats.faithConverted = (S.stats.faithConverted || 0) + 1; return said('Вы приняли веру деревни: соседи смягчились'); }
    askNo(S, 'faith', x.fid); a.piety = Math.min(1, (a.piety || 0.4) + 0.1);
    const G = S._g.get(x.g); if (G) for (const id of G.members) { const m = S._a.get(id); if (m && m !== a && m.faith === x.fid && rnd(S) < 0.3) bump(m, a, -0.05); }
    return said('Вы держитесь веры отцов. Соседи косятся');
  }
  if (x.k === 'lodge') {
    if (a.house) return opt === 'yes' ? said('Поздно: крыша у вас уже есть', false) : said(a.lodger ? 'Вы остаётесь там, где живёте' : 'Вы остаётесь в своём доме'); // ИВ0
    if (opt === 'yes') {
      const r = ryadPropose(S, { kind: 'lodge', from: a.id, to: x.O, years: LODGE_YEARS, rent: x.rent }); a.askT = S.tick - 90; // refused, he does not ask at the same door every month
      return said(r.ok ? `Вы проситесь на постой к ${o ? nameCase(o, 'dative') : 'хозяину'}: ответ — на рассвете` : `Не вышло: ${r.why}`, r.ok);
    }
    a.askT = S.tick + 180; // not asked again for a year
    return said('Вы остаётесь в шалаше');
  }
  if (x.k === 'pledge') {
    const O = x.offer, L = S._a.get(O.lender);
    if (opt === 'yes') {
      if (!L || L.group !== a.group || !g) return said('Поздно: давать зерно некому', false);
      ryadOffer(S, O);
      return said(`Вы закладываете ${O.field != null ? 'поле' : 'двор'} ${nameCase(L, 'dative')}: ответ — на рассвете`);
    }
    a.askT = S.tick;
    return said('Вы затягиваете пояс и не отдаёте землю');
  }
  if (x.k === 'ryadIn') {
    const d = dealById(S, x.deal);
    if (!d || d.state !== 'offer') return said('Поздно: договор уже не нужен', false);
    if (opt === 'gift') {
      const asker = S._a.get(d.from), give = Math.round(d.grain * 5) / 10;
      if (!asker || a.wealth < give) { d.heroSay = 'no'; return said('Дать нечего', false); }
      a.wealth -= give; asker.wealth += give; bump(asker, a, 0.45); a.rep = clamp((a.rep || 0) + 0.08, -1, 1);
      bond(S, asker, a, 'friend', `${fem(a, 'дал', 'дала')} хлеба в голод даром`, 0.5, true);
      d.state = 'void'; d.answered = S.tick;
      const ev = log(S, 'deal', `${a.name} ${fem(a, 'даёт', 'даёт')} ${nameCase(asker, 'dative')} ${fmtM(give)} зерна даром, без заклада`, a.x, a.y, g ? g.hue : 0, { who: [a.id, asker.id], gs: g ? [g.id] : [], why: sent([`${asker.name} пришёл просить под заклад`, 'в деревне это запомнят']) }).id;
      bio(S, a, 'gift', `Даёт ${nameCase(asker, 'dative')} хлеба даром`, ev); bio(S, asker, 'gift', `${a.name} даёт хлеба даром, без заклада`, ev);
      return said(`${asker.name} — ваш друг. О вас говорят доброе`);
    }
    d.heroSay = opt === 'yes' ? 'yes' : 'no';
    return said(opt === 'yes' ? 'Вы согласны: договор вступит в силу утром' : 'Вы отказываете');
  }
  if (x.k === 'feud') {
    const f = a.feud;
    if (opt === 'no' && f && !f.done) {
      f.done = S.tick; f.out = 'forgiven';
      const ev = note(S, 'arc', `${a.name} ${fem(a, 'отпускает', 'отпускает')} обиду за ${feudKin(f)}`, a.x, a.y, g ? g.hue : 0, { who: [a.id], gs: g ? [g.id] : [], causes: f.ev ? [f.ev] : undefined }).id;
      bio(S, a, 'reconcile', `Отпускает обиду за ${feudKin(f)}: мести не будет`, ev);
      return said('Мести не будет. Вражда кончилась на вас');
    }
    return said('Вы поклялись отомстить');
  }
  return said('');
}
// helpers for the reasons, in words
function yrsOld(o) { const n = Math.floor(o.age); return `${n} ${pl(n, 'год', 'года', 'лет')}`; }
// one of the hero's own house is named so: «ваша жена», never as a stranger who «вам по душе»
const homeWord = (a, o) => (a.spouse === o.id ? fem(o, 'ваш муж', 'ваша жена') : a.mother === o.id || a.father === o.id ? fem(o, 'ваш отец', 'ваша мать') : o.mother === a.id || o.father === a.id ? fem(o, 'ваш сын', 'ваша дочь') : '');
const homeHead = (a, L, post) => { const w = homeWord(a, L); return w ? `${w[0].toUpperCase()}${w.slice(1)}, ${post} ${L.name},` : `${post[0].toUpperCase()}${post.slice(1)} ${L.name}`; };
const headWord = (a, L) => (L && homeWord(a, L) ? homeHead(a, L, 'староста') : 'Староста'); // where the post alone was named
function trustLine(a, o) {
  const b = [a.bonds && a.bonds[o.id], o.bonds && o.bonds[a.id]].find(x => x && (x[0] === 'rival' || x[0] === 'enemy')); // ИВ0: a rival or an enemy is never «по душе» on the same card, whichever of the two feels it
  if (b) return `${o.name} — ${b[0] === 'enemy' ? 'ваш враг' : fem(o, 'ваш соперник', 'ваша соперница')}`;
  if (homeWord(a, o)) return `${o.name} — ${homeWord(a, o)}`;
  const t = (a.trust && a.trust[o.id]) || 0; return t > 0.3 ? `${o.name} вам по душе` : t > 0.1 ? `вы с ${nameCase(o, 'instrumental')} ладите` : t < -0.2 ? `${o.name} вам не по душе` : t < -0.05 ? `вы с ${nameCase(o, 'instrumental')} не ладите` : o.bonds && o.bonds[a.id] && o.bonds[a.id][0] === 'debt' ? `${o.name} вам ${fem(o, 'обязан', 'обязана')}` : a.bonds && a.bonds[o.id] && a.bonds[o.id][0] === 'debt' ? `вы в долгу перед ${nameCase(o, 'instrumental')}` : ((o.trust && o.trust[a.id]) || 0) > 0.2 ? `${o.name} вам доверяет` : `вы почти не знаете ${nameCase(o, 'accusative')}`; }
function bondLine(S, a, o) { const b = bondOf(a, o); return b ? `${BOND_RU[b[0]] || b[0]}` : ''; }
// for the page: the open questions, the last answer
function heroAsks(S) { const H = S.hero; if (!H) return { asks: [], last: null }; const a = S._a.get(H.id); return { asks: (H.asks || []).filter(x => !(x.k === 'lodge' && a && a.house)).map(x => ({ ...x, left: Math.max(0, x.until - S.tick) })), last: H.last1 || null, decide: !!H.decide }; }

/* ---------- Замысел: дорога к власти (m81) ---------- */
// The world already raises leaders by its rules: the one with weight and ambition gathers those who trust him more than
// the leader, and when enough stand with him there is a coup, or a split if they are few (61-monthly). The hero walks
// the same road by his own orders, and the world no longer stages a coup in his name:
// - a feast (пир, литки) costs grain and wins trust; a feast is given at most once a season;
// - a challenge at the gathering succeeds only by the rule's own measure (supportOf, coupNeed): the share of the
//   village that stands with him must pass what the leader's retinue and custom demand. A failed challenge makes the
//   leader his enemy and may get him driven out;
// - a split: with three or more who stand with him in a village of eight, he leads them off to found a village.
const FEAST_COOL = 90;
const feastCost = g => Math.round((2 + 0.6 * Math.max(0, g.members.length - 1)) * 10) / 10;
// why nobody will talk of a new chief now, and for how many days: after a coup, and after a great gathering that the hero has
// lost to this very chief (58-winter-camp): what eight weeks of winter have decided, one button does not undo in spring
const LOST_SAID = 330; // from the beginning of the lost winter: till the next one may be begun
function powerCool(S, g, L) {
  const T = S.hero.winters || [], w = T[T.length - 1], days = d => `${Math.ceil(d)} ${pl(Math.ceil(d), 'день', 'дня', 'дней')}`;
  const coup = Math.max(0, (g.coupCool || 0) - S.tick), lost = w && w.how === 'loss' && w.L === L.id ? Math.max(0, w.t + LOST_SAID - S.tick) : 0;
  return lost > coup ? { cool: lost, coolWhy: `большой сход уже решил: вождь — ${L.name}. Заново спорить об этом не станут ещё ${days(lost)}` }
    : { cool: coup, coolWhy: coup ? `после недавнего переворота деревня не пойдёт за новым ещё ${days(coup)}` : '' };
}
function heroPower(S) {
  const a = heroDeciding(S); if (!a) return null;
  const g = a.group && S._g.get(a.group);
  if (!g || !g.home || g.dead) return { why: 'нет своей деревни' };
  const L = S._a.get(g.leader);
  if (!L || L === a) return { leader: true, n: g.members.length };
  const cur = g.members.map(id => S._a.get(id)).filter(m => m && m !== L);
  const sup = supportOf(S, L, a, cur).concat(vouchFollowers(S, g, L, a, cur, supportOf(S, L, a, cur))), of = Math.max(1, cur.length - 1), { need } = coupNeed(S, g, L, a, cur); // КМ10.2: those who follow a voucher
  const { cool, coolWhy } = powerCool(S, g, L), fc = Math.max(0, (S.hero.feastT || -1e9) + FEAST_COOL - S.tick);
  return { L: L.id, Lname: L.name, sup: sup.map(m => m.id), n: sup.length, of, need: Math.min(1, need), frac: sup.length / of, cool, coolWhy,
    feast: feastCost(g), feastWait: fc, canSplit: sup.length >= 3 && g.members.length >= 8, rets: cur.filter(m => m.patron === L.id).length };
}
function feastCmd(S, o) {
  const a = S._a.get(o.by), g = a && a.group && S._g.get(a.group);
  if (!a || !deciding(S, a)) return { ok: false, why: 'пир задаёт сам герой' };
  if (!g || !g.home) return { ok: false, why: 'звать на пир некого: нет своей деревни' };
  if (S.hero.feastT && S.tick - S.hero.feastT < FEAST_COOL) return { ok: false, why: 'пир был недавно' };
  const cost = feastCost(g);
  if (a.wealth < cost) return { ok: false, why: `на пир нужно ${fmtM(cost)} зерна` };
  a.wealth -= cost; S.hero.feastT = S.tick; a.status += 1; a.rep = clamp((a.rep || 0) + 0.03, -1, 1);
  let warm = 0;
  for (const id of g.members) { const m = S._a.get(id); if (!m || m === a) continue; const w = 0.05 + 0.05 * rnd(S) + (kin(m, a) ? 0.03 : 0) - (bondW(m, a) < 0 ? 0.04 : 0); bump(m, a, w); if (w > 0.07) warm++; }
  const ev = note(S, 'arc', `${a.name} ${fem(a, 'задаёт', 'задаёт')} пир в «${g.name}»`, a.x, a.y, g.hue, { who: [a.id], gs: [g.id], why: sent([`на столы ушло ${fmtM(cost)} зерна`, `${warm} ${pl(warm, 'человек', 'человека', 'человек')} уходят с пира ${pl(warm, 'другом', 'друзьями', 'друзьями')}`]) }).id;
  bio(S, a, 'feast', `Задаёт пир для всей «${g.name}»`, ev);
  const St = S.stats.asks || (S.stats.asks = {}); St.feast = (St.feast || 0) + 1;
  return { ok: true, warm };
}
function challengeCmd(S, o) {
  const a = S._a.get(o.by), P = heroPower(S);
  if (!a || !deciding(S, a)) return { ok: false, why: 'выйти против вождя может только сам герой' };
  if (!P || !P.L) return { ok: false, why: P && P.leader ? 'вы и так во главе' : 'нет своей деревни' };
  if (P.cool) return { ok: false, why: P.coolWhy };
  const g = S._g.get(a.group), L = S._a.get(P.L), cur = g.members.map(id => S._a.get(id)).filter(m => m && m !== L);
  const sup0 = supportOf(S, L, a, cur), fol = vouchFollowers(S, g, L, a, cur, sup0), sup = sup0.concat(fol), St = S.stats.asks || (S.stats.asks = {}); // КМ10.2
  if (fol.length) St.vouchCount = (St.vouchCount || 0) + fol.length;
  if (g.members.length >= 4 && P.frac > P.need) {
    St.coupWon = (St.coupWon || 0) + 1;
    coup(S, g, L, a, sup, cur, `${a.name} ${fem(a, 'выходит', 'выходит')} против вождя на сходе, и деревня ${fem(a, 'его', 'её')} поддерживает: за ${fem(a, 'него', 'неё')} ${sup.length} из ${P.of}${fol.length ? `, из них ${fol.length} ${pl(fol.length, 'пошёл', 'пошли', 'пошли')} за поручителями` : ''}.`);
    return { ok: true, won: true };
  }
  St.coupLost = (St.coupLost || 0) + 1;
  const ev = log(S, 'coup', `${a.name} ${fem(a, 'выходит', 'выходит')} против вождя ${nameCase(L, 'genitive')} на сходе — и проигрывает`, a.x, a.y, g.hue, { who: [a.id, L.id, ...sup.map(m => m.id)], gs: [g.id],
    why: sent([`за ${fem(a, 'него', 'неё')} встали ${sup.length} из ${P.of}${fol.length ? `, из них ${fol.length} — за поручителями` : ''}`, `чтобы взять власть, нужно больше ${Math.round(P.need * P.of)}`, P.rets ? `у вождя ${P.rets} ${pl(P.rets, 'дружинник', 'дружинника', 'дружинников')}` : '']) }).id;
  bond(S, L, a, 'enemy', `${fem(a, 'вышел', 'вышла')} против меня на сходе`, 0.7, false, ev); bump(L, a, -0.4);
  a.rep = clamp((a.rep || 0) - 0.08, -1, 1);
  bio(S, a, 'lawLost', `Выходит против вождя ${nameCase(L, 'genitive')} и проигрывает`, ev);
  powerLost(S, a, g, L, ev, `Место вождя «${g.name}» осталось за ${nameCase(L, 'instrumental')}, но надежда на власть не ушла`);
  // a hard leader drives the loser out
  if (rnd(S) < 0.6 * (1 - L.coop)) { powerExile(S, a, g, L, ev); return { ok: true, won: false, exiled: true }; }
  return { ok: true, won: false };
}
// the loser is driven out of the village (a failed challenge; a lost winter, 58-winter-camp)
function powerExile(S, a, g, L, ev) {
  const xev = note(S, 'exile', `${L.name} изгоняет ${nameCase(a, 'accusative')} из «${g.name}» за смуту`, a.x, a.y, g.hue, { who: [L.id, a.id], gs: [g.id], causes: [ev] }).id;
  bond(S, a, L, 'enemy', `${fem(L, 'изгнал', 'изгнала')} меня из «${g.name}»`, 0.6, false, xev); bio(S, a, 'exiled', `${fem(a, 'Изгнан', 'Изгнана')} из «${g.name}» за смуту`, xev);
  a.exiledFrom = g.id; (a.exiled = a.exiled || {})[g.id] = S.tick; returnGoal(S, a, g, L, xev, 'exile'); leave(S, a, 'move'); a.x += 40;
  S.stats.exiles = (S.stats.exiles || 0) + 1;
}
function splitCmd(S, o) {
  const a = S._a.get(o.by), P = heroPower(S);
  if (!a || !deciding(S, a)) return { ok: false, why: 'увести людей может только сам герой' };
  if (!P || !P.L) return { ok: false, why: 'уводить некого' };
  if (!P.canSplit) return { ok: false, why: 'за вами слишком мало людей, чтобы ставить свою деревню' };
  const g = S._g.get(a.group), L = S._a.get(P.L), sup = P.sup.map(id => S._a.get(id)).filter(Boolean);
  return { ok: true, ...splitOff(S, a, g, L, sup, [`${a.name} не ${fem(a, 'стал', 'стала')} ждать, пока деревня созреет для переворота`, `с ${fem(a, 'ним', 'ней')} уходят те, кто верит ${fem(a, 'ему', 'ей')} больше, чем вождю`]) };
}
// the hero leads people off and founds a village (his order; after a lost winter, 58-winter-camp)
function splitOff(S, a, g, L, sup, why) {
  const ng = createGroup(S, a, sup, g.id); ng.led = 1; // they left to live by themselves: few as they are, they settle (61-monthly)
  S.hostility[key(g.id, ng.id)] = 0.6; bump(a, L, -0.5); bump(L, a, -0.5); bond(S, L, a, 'enemy', `${fem(a, 'расколол', 'расколола')} «${g.name}» и ${fem(a, 'увёл', 'увела')} людей`, 0.6); S.stats.schisms++;
  const sev = log(S, 'schism', `Раскол в «${g.name}»: ${a.name} уводит ${sup.length} ${pl(sup.length, 'человека', 'человек', 'человек')} и основывает «${ng.name}»`, a.x, a.y, ng.hue, { sides: 1, who: [a.id, L.id, ...sup.map(m => m.id)], gs: [g.id, ng.id],
    why: sent(why) });
  if (!ng.powerEv) powerEvent(S, ng, sev.id);
  memFounding(S, ng, a, sev, 'schism');
  refBond(S, L, a, sev.id); refLast(S, a, 'schism', sev.id);
  return { g: ng.id };
}
