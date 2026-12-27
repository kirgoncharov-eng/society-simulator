/* ---------- Привычка: игрок не отвечает каждый сезон на один и тот же вопрос (КМ8, модель m85) ---------- */
// GPT-6.3 Astra played 120 lives (PR #176): in 75 % of neighbouring seasons the hero's set of work was the same, and the
// game asked again and again «are you still a hunter?». The author: «однообразно». Now the player may say once «I keep
// to this» (the answer to the season's question with keep), and when the season turns the hero goes on with it without a
// question — the way a settler who has chosen his trade does not choose it again every spring. The player is called back
// only when something has changed, and the season's question then names what:
// - the work is done or impossible: the house is built, he is married, the teacher is gone or nothing is left to learn,
//   the family he helped no longer needs him, the leader he canvassed against is gone;
// - his place in the village has changed: he became the chief, or lost it, or took service with the chief;
// - his store fell below the mark he named (3 measures unless he says otherwise), or reached the one he hunts for;
// - his village is in trouble: thirst, plague, hunger;
// - the people who would stand with him are already enough to take power.
// Cases of the season (58-season-cases) still come: they are the life of the village, not a repeated question.
// A habit is an order of the player (through the day-boundary queue), so one seed with one record of intentions is one
// world; the world without a playing hero never has one.

const HABIT_LOW = 3;            // call the player when his store falls below this, unless he named another mark
// the works one can keep to: the ones that are a way of life, not a single undertaking (a building, a raid, a peace)
const HABIT_OK = { serve: 1, roof: 1, field: 1, hunt: 1, court: 1, help: 1, learn: 1, canvass: 1, rule: 1, guard: 1, trade: 1, teach: 1, elder: 1 };
const HABIT_WORK = { serve: 'работать на общину', roof: 'ставить свою избу', field: 'пахать своё поле', hunt: 'промышлять', court: 'ходить на посиделки', help: 'помогать соседям', learn: 'учиться у мастера', canvass: 'собирать своих', rule: 'править', guard: 'служить в дружине', trade: 'торговать', teach: 'учить', elder: 'сидеть со стариками' };
const lessM = v => `${String(Math.round(v * 10) / 10).replace('.', ',')} ${v === Math.round(v) && v % 10 === 1 && v % 100 !== 11 ? 'меры' : 'мер'}`; // «меньше 3 мер», «меньше 1 меры»
const placeOf = (S, a, g) => { const R = rolesOf(S, a, g); return R.includes('chief') ? 'chief' : R.includes('retainer') ? 'retainer' : ''; };

// the player keeps to the work he has just chosen (answer with keep) — or gives the habit up
function habitSet(S, a, opt) {
  const H = S.hero, k = opt === 'help2' ? 'help' : opt === 'pairRoof' ? 'roof' : opt, T = H.task;
  if (!HABIT_OK[k] || !T || T.k !== k) { delete H.habit; return; }
  const g = a.group && S._g.get(a.group), old = H.habit;
  H.habit = { k, hid: a.id, t: S.tick, low: old && old.low != null ? old.low : HABIT_LOW, place: placeOf(S, a, g), n: 0 };
  if (old && old.till != null && k === 'hunt') H.habit.till = old.till;
  if (k === 'help') H.habit.who = T.who;
  if (k === 'learn') H.habit.who = T.who;
  const St = S.stats.asks || (S.stats.asks = {}); St.habitSet = (St.habitSet || 0) + 1;
}
// order «habit»: give it up, or change when to be called back
function habitCmd(S, o) {
  const H = S.hero, a = H && !H.dead && S._a.get(H.id);
  if (!a || !H.decide || o.by !== a.id) return { ok: false, why: 'привычку меняет сам герой' };
  if (o.off) { if (!H.habit) return { ok: false, why: 'привычки нет' }; habitDrop(S, 'off'); return { ok: true }; }
  if (!H.habit) return { ok: false, why: 'привычки нет: выберите дело на сезон и держитесь его' };
  if (o.low != null) { if (!(o.low >= 0 && o.low <= 100)) return { ok: false, why: 'такой меры нет' }; H.habit.low = Math.round(o.low * 10) / 10; }
  if (o.till != null) { if (o.till > 0 && o.till <= 1000) H.habit.till = Math.round(o.till * 10) / 10; else delete H.habit.till; }
  return { ok: true };
}
function habitDrop(S, why) {
  const H = S.hero;
  if (!H.habit) return;
  const St = S.stats.asks || (S.stats.asks = {}); St['habitStop_' + why] = (St['habitStop_' + why] || 0) + 1;
  delete H.habit;
}

// what has changed since the player chose: a line for the season's question, or '' when nothing has
function habitChange(S, a, g, Hb, opts) {
  const k = Hb.k, has = key => opts.some(p => p[0] === key), place = placeOf(S, a, g);
  if (place !== Hb.place) return ['place', place === 'chief' ? `вы теперь во главе «${g.name}»` : Hb.place === 'chief' ? 'вы больше не глава деревни' : place === 'retainer' ? 'вы теперь в дружине вождя' : 'вы больше не в дружине'];
  if (g.thirst) return ['trouble', `«${g.name}» мучается жаждой`];
  if (g.sick) return ['trouble', `в «${g.name}» мор`];
  if (S.events.some(e => e.type === 'famine' && S.tick - e.t < 90 && (e.gs || []).includes(g.id))) return ['trouble', `в «${g.name}» голод`];
  if (Hb.low > 0 && a.wealth < Hb.low) return ['low', `ваш запас меньше ${lessM(Hb.low)}`];
  if (k === 'hunt' && Hb.till && a.wealth >= Hb.till) return ['till', `вы накопили ${fmtM(Hb.till)}, как хотели`];
  if (k === 'roof' && !has('roof') && roofReady(S, g) && !hasOwnRoof(S, g, heroFamily(S, g, a)[1])) return ['done', 'брёвен на избу хватает. Её поставят в свой черёд, а вы пока вольны заняться другим'];
  if (k === 'roof' && !has('roof')) return ['done', hasOwnRoof(S, g, heroFamily(S, g, a)[1]) ? 'изба готова — вы живёте в своём доме' : 'рядом с деревней не осталось леса: рубить на избу негде'];
  if (k === 'court' && !has('court')) return ['done', a.spouse ? `вы ${fem(a, 'женаты', 'замужем')}` : 'на посиделки ходить больше не к кому'];
  if (k === 'learn') {
    const M = S._a.get(Hb.who), L = opts.find(p => p[0] === 'learn');
    if (!M || M.group !== a.group || !L) return ['done', M && (a.xp && a.xp[M.master] || 0) >= 0.95 ? `вы выучились ремеслу у ${nameCase(M, 'genitive')}` : 'учиться больше не у кого'];
  }
  if (k === 'help') {
    const o = S._a.get(Hb.who), i = (g._habitHelp || []).indexOf(Hb.who);
    if (!o || o.group !== a.group || i < 0) return ['done', o ? `семье ${nameCase(o, 'genitive')} помощь больше не нужна` : 'помогать больше некому'];
  }
  if (k === 'canvass') {
    if (!has('canvass')) return ['done', 'собирать своих больше не против кого'];
    const P = heroPower(S); if (P && P.L && !P.cool && P.frac > P.need) return ['ready', `за вас уже ${P.n} из ${P.of} — этого хватит, чтобы взять власть`];
  }
  if (k === 'field' && !has('field') && seasonOf(S.tick, S.climate) !== 0) return ['done', 'своего поля больше нет'];
  if (!has(k) && !(k === 'field' && seasonOf(S.tick, S.climate) === 0)) return ['done', `${HABIT_WORK[k] || 'это дело'} больше нельзя`];
  return null;
}

// the season turns: go on with the habit, or call the player and tell him why. Returns true when the hero went on.
function habitSeason(S, a, g) {
  const H = S.hero, Hb = H.habit;
  if (!Hb) return false;
  if (Hb.hid !== a.id) { habitDrop(S, 'heir'); return false; } // the heir chooses his own way of life
  const { opts, help, data } = seasonOptions(S, a, g);
  g._habitHelp = help.map(t => t.head);
  const ch = habitChange(S, a, g, Hb, opts);
  delete g._habitHelp;
  if (ch) { H.habitWhy = ch[1]; habitDrop(S, ch[0]); return false; }
  // the field sleeps in winter: the hero works for the village until spring, and goes back to his field after
  let opt = Hb.k === 'field' && seasonOf(S.tick, S.climate) === 0 ? 'serve' : Hb.k;
  if (opt === 'help') opt = help.findIndex(t => t.head === Hb.who) === 1 ? 'help2' : 'help';
  if (!opts.some(p => p[0] === opt)) { H.habitWhy = `${HABIT_WORK[Hb.k] || 'это дело'} больше нельзя`; habitDrop(S, 'done'); return false; }
  const x = { ...data, k: 'season', opts, help: help.map(t => t.head), s: seasonOf(S.tick, S.climate) };
  const r = seasonPick(S, a, x, opt, (txt, ok) => ({ ok: ok !== false, said: txt }));
  if (!r.ok || !H.task) { H.habitWhy = r.said || 'дело не задалось'; habitDrop(S, 'done'); return false; }
  H.task.habit = 1; Hb.n++;
  const St = S.stats.asks || (S.stats.asks = {}); St.habitAuto = (St.habitAuto || 0) + 1;
  return true;
}

// for the page: the habit and when the player will be called
function habitView(S) {
  const H = S.hero, Hb = H && H.habit;
  if (!Hb) return H && H.habitWhy ? { why: H.habitWhy } : null;
  const calls = ['дело кончится или станет невозможно', 'изменится ваше место в деревне', 'в деревню придёт беда'];
  if (Hb.low > 0) calls.unshift(`запас станет меньше ${lessM(Hb.low)}`);
  if (Hb.k === 'hunt' && Hb.till) calls.unshift(`накопите ${fmtM(Hb.till)}`);
  if (Hb.k === 'canvass') calls.unshift('за вас встанет достаточно людей');
  const o = Hb.who != null && S._a.get(Hb.who);
  return { k: Hb.k, work: HABIT_WORK[Hb.k] || Hb.k, who: o ? o.name : '', since: Hb.t, seasons: Hb.n, low: Hb.low, till: Hb.till || null, calls };
}
