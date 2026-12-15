/* ---------- С1.2 Ответная услуга: who the hero helped at his work, and the hours he gives back ---------- */
// A neighbour who worked alone and got a hand from the hero remembers it. A day's help among equals is paid back
// in kind and in about the same measure, when the one who owes is free (balanced reciprocity: Sahlins 1972; the
// labour exchange of peasant households, «помочь» and «отработка»: Chayanov 1925, Gromyko 1986). It is not a contract:
// he gives back if he is free and finds it fitting, and the reason he does not is visible.
//
// Contract with С1.1 (Codex, PR #200): when the hero has really worked at someone's task, the engine writes
//   S.hero.fieldHelp = { day, who, minutes, effort }   (day of the work, the one helped, minutes worked, effort laid)
// This file only reads it. In the evening the helped one decides whether to take the help; if he took it and is free,
// he pledges part of his own next work day to the hero's timber:
//   S.hero.helpBack = { day, who, minutes, effort, state, why, until, ret: { day, who, minutes, cell } }
// On ret.day his work day is split: ret.minutes go to felling in the village wood (the same rule as any felling,
// with his own skill and strength), the rest to his own work. The timber goes to the village store; the hero's
// house is credited with what was really cut, as with a hired cutter. No date of the house is promised.
const HELP_MIN = 30;          // minutes: less than this is a hand lent in passing, nobody owes for it
const HELP_WAIT = 12;         // days he looks for a free day to give back
const HELP_SHARE = 0.5;       // at most half of his own work day
const HELP_STATES = { owed: 'должен', pledged: 'обещал', paid: 'отплатил', refused: 'не принял', thanks: 'поблагодарил', lapsed: 'не смог' };
const hbMin = v => Math.round(v);
const hbWord = min => min >= 60 ? `${Math.floor(min / 60)} ч${min % 60 ? ` ${min % 60} мин` : ''}` : `${min} мин`;

// does m take the hero's help, and why (the same rule for anyone the hero helps)
function helpTake(S, a, m, g, fh) {
  const t = m.trust[a.id] || 0, bd = bondOf(m, a);
  if ((bd && BOND_W[bd[0]] < 0 && bd[2] > 0.2) || t < -0.1)
    return { take: false, why: `${m.name} не ${fem(m, 'хочет', 'хочет')} быть ${fem(m, 'обязанным', 'обязанной')} тому, кому не верит` };
  if (fh.minutes < HELP_MIN)
    return { take: false, thanks: true, why: `помощь была недолгой: ${m.name} ${fem(m, 'благодарит', 'благодарит')}, но ничего не ${fem(m, 'должен', 'должна')}` };
  const site = g.site, hands = g.members.reduce((n, id) => { const o = S._a.get(id); return n + (o && o.job === 'build' && o !== a ? 1 : 0); }, 0);
  const work = fh.building ? 'работает на стройке' : site && site.kind === 'field' ? 'готовит общее поле' : 'ведёт общую стройку';
  return { take: true, why: hands <= 1 ? `${m.name} ${fem(m, 'один', 'одна')} ${work}, лишние руки ${fem(m, 'ему', 'ей')} кстати` : `на общем деле мало рук, ${m.name} рад${fem(m, '', 'а')} помощи` };
}

// a help the engine counted: taken (a debt) or not (and why)
function helpTaken(S, H, fh) {
  H.helpSeen = fh.day + ':' + fh.who;
  const a = S._a.get(H.id), m = S._a.get(fh.who);
  if (!a || !m || m === a || !a.group || m.group !== a.group) return;
  const g = S._g.get(a.group); if (!g) return;
  const r = helpTake(S, a, m, g, fh), B0 = H.helpBack;
  // a second help to the same one before he paid back adds to what he owes
  const more = B0 && B0.who === m.id && (B0.state === 'owed' || B0.state === 'pledged') && r.take;
  const B = H.helpBack = more ? B0 : { day: fh.day, who: m.id, minutes: 0, effort: 0, paid: 0, logs: 0 };
  if (more) B.day = fh.day;
  B.minutes = hbMin(B.minutes + (r.take ? fh.minutes : 0)); B.effort += r.take ? fh.effort || 0 : 0;
  B.state = r.take ? (B.ret && !B.ret.done ? 'pledged' : 'owed') : r.thanks ? 'thanks' : 'refused';
  B.why = r.why; B.until = S.tick + HELP_WAIT;
  const said = r.take ? `${m.name} ${fem(m, 'принимает', 'принимает')} помощь ${nameCase(a, 'genitive')} и ${fem(m, 'обещает', 'обещает')} ответить тем же`
    : `${m.name} не ${fem(m, 'считает', 'считает')} себя ${fem(m, 'обязанным', 'обязанной')} ${nameCase(a, 'dative')}`;
  B.ev = note(S, 'arc', said, fh.building?.x ?? m.x, fh.building?.y ?? m.y, g.hue, {
    who: [a.id, m.id], gs: [g.id],
    why: sent([`${a.name} ${fem(a, 'работал', 'работала')} с ${nameCase(m, 'instrumental')} ${hbWord(hbMin(fh.minutes))}`,
      fh.building && `стройка — ${fh.building.label}`, r.why].filter(Boolean))
  }).id;
  if (r.thanks) { bump(m, a, 0.02); return; }
  if (!r.take) return;
  // the longer the help, the deeper the obligation (half a day is not a season)
  bond(S, m, a, 'debt', `${a.name} ${fem(a, 'пришёл', 'пришла')} помочь на общем деле`, clamp(0.2 + 0.3 * fh.minutes / 480, 0.2, 0.5), false, B.ev);
  bump(m, a, 0.04);
}

// why m cannot give the hero part of tomorrow, or null when he can and finds it fitting
function helpBackBusy(S, a, m, g, day = S.tick + 1) {
  if (!m.group || m.group !== a.group) return [true, `${m.name} теперь живёт в другой деревне`];
  if (hasOwnRoof(S, g, heroFamily(S, g, a)[1]) || (S.hero.logs || 0) >= roofCost(g)) return [true, 'лес на избу вам больше не нужен'];
  if (g.woodCell == null) return [true, 'у деревни нет своей лесосеки'];
  if ((m.trust[a.id] || 0) < -0.1) return [true, `${m.name} больше вам не верит`];
  if (unfree(m) || m.car || m.job === 'guard' || m.job === 'water') return [false, `день ${gnC(m)} занят другим делом`];
  if (m.war) return [false, `${m.name} в походе`];
  if (m.rite && day < m.rite.until) return [false, `у ${nameCase(m, 'genitive')} обряд`];
  if (m.energy < 0.45) return [false, `${m.name} ${fem(m, 'выбился', 'выбилась')} из сил`];
  if (m.wealth < 1) return [false, `${m.name} ${fem(m, 'должен', 'должна')} сперва прокормить своих`];
  if (m.job === 'farm' && inHarvest(day)) return [false, `у ${nameCase(m, 'genitive')} жатва`];
  if (g.site && m.job === 'build' && urgentBuild(S, g, g.site)) return [false, `${m.name} на срочной стройке`];
  return null;
}

// every evening, in the hero's hour
function helpBackEvening(S) {
  const H = S.hero; if (!H || H.dead) return;
  const fh = H.fieldHelp;
  if (fh && fh.day <= S.tick && Number.isFinite(fh.minutes) && H.helpSeen !== fh.day + ':' + fh.who) helpTaken(S, H, fh);
  const B = H.helpBack; if (!B || (B.state !== 'owed' && B.state !== 'pledged')) return;
  const a = S._a.get(H.id), m = S._a.get(B.who), g = a && a.group && S._g.get(a.group);
  if (!a || !m || !g) { B.state = 'lapsed'; B.why = 'уговор некому исполнить'; B.ret = null; return; }
  // the pledged day has passed and he did not come: the reason, and he looks for another day
  if (B.ret && !B.ret.done && B.ret.day <= S.tick) {
    const busy = helpBackBusy(S, a, m, g);
    B.ret.missed ||= busy ? busy[1] : `${m.name} в тот день не ${fem(m, 'дошёл', 'дошла')} до леса`;
    B.why = `${m.name} не ${fem(m, 'пришёл', 'пришла')}: ${B.ret.missed}`; B.ret = null; B.state = 'owed';
    return;
  }
  if (B.state !== 'owed') return;
  const left = B.minutes - B.paid;
  if (left < HELP_MIN) { B.state = 'paid'; return; }
  const busy = helpBackBusy(S, a, m, g);
  if (busy && busy[0]) { B.state = 'lapsed'; B.why = busy[1]; return; }
  if (S.tick >= B.until) { B.state = 'lapsed'; B.why = `${m.name} так и не ${fem(m, 'нашёл', 'нашла')} свободного дня`; return; }
  if (busy) { B.why = `${m.name} пока не может: ${busy[1]}`; return; }
  const work = m._day && m._day.work > 0 ? m._day.work : 8;
  const minutes = hbMin(Math.min(left, HELP_SHARE * work * 60));
  B.ret = { day: S.tick + 1, who: m.id, minutes, cell: g.woodCell };
  B.state = 'pledged';
  B.why = `${m.name} ${fem(m, 'обещает', 'обещает')} завтра прийти к вам в лес на ${hbWord(minutes)}`;
}

// Put the return visit in the same plan both playback and production use.
function planHelpBack(S, plans, ret) {
  const a = heroDeciding(S), m = S._a.get(ret.who), g = m && S._g.get(m.group);
  if (!a || !m || !g?.home) return null;
  const busy = helpBackBusy(S, a, m, g, S.tick);
  if (busy) { ret.missed = busy[1]; return null; }
  const plan = plans.get(m.id);
  if (!plan || plan.blocked || plan.leave == null || plan.leave <= plan.arrive ||
      plan.kind !== m.job || plan.kind === 'home' || plan.sea) return null;
  const cell = forestTarget(S, g, false);
  if (cell == null) return null;
  const start = Math.max(8 * 60, plan.arrive), wood = cellCenter(cell);
  const to = dayWorkLeg(S, m, plan.destination, wood, start, false);
  if (!to) { ret.missed = 'к лесу нет сухого пути'; return null; }
  const place = to.route.points.at(-1);
  const back = dayWorkLeg(S, m, place, plan.destination, to.arrive, true);
  if (!back || cellAt(place.x, place.y) !== cell) { ret.missed = 'от леса нет проходимой дороги обратно'; return null; }
  const shift = plan.leave - plan.arrive, road = back.arrive - start;
  const minutes = Math.min(ret.minutes, Math.floor(shift * HELP_SHARE) - road, plan.leave - back.arrive);
  if (minutes < HELP_MIN) { ret.missed = 'дорога не оставляет времени на рубку'; return null; }
  back.start += minutes;
  back.arrive += minutes;
  back.end += minutes;
  plan.workSegments = [to, { start: to.arrive, end: back.start, place, kind: 'wood' }, back];
  return { who: m.id, cell, place, minutes, road, shift, at: to.arrive };
}

// the pledged day, inside the village's work: the part of his day he gives, felled as any felling. Returns the share
// of his work day that went to the hero's timber (his own work keeps the rest).
function helpBackWork(S, g, m, b, tm, syn, ironBonus, trip) {
  const H = S.hero, B = H.helpBack, R = B && B.ret;
  if (!R || R.done || R.day !== S.tick || R.who !== m.id || b.work <= 0) return 0;
  const a = S._a.get(H.id); if (!a || a.group !== g.id) return 0;
  const need = roofCost(g) - (H.logs || 0);
  if (need <= 0) return 0;
  const c = trip.cell, minutes = trip.minutes;
  const share = minutes / trip.shift;
  const timeSpent = (minutes + trip.road) / trip.shift;
  const e = jobSkill(m, 'wood') * m.energy * tm * b.f;
  const v = cutWood(S, g, c, 0.1 * e * syn * HAUL * ironBonus * share, false);
  if (v <= 0) { R.missed = 'на лесосеке больше нет дерева'; return timeSpent; }
  addStock(g, 'wood', v);
  S.stats.timberCut = (S.stats.timberCut || 0) + v;
  const got = Math.min(v, need);
  H.logs = (H.logs || 0) + got;
  R.done = true; R.logs = Math.round(got * 100) / 100; R.cell = c;
  B.paid += minutes; B.logs += got;
  B.state = B.minutes - B.paid >= HELP_MIN ? 'owed' : 'paid';
  B.why = `${m.name} ${fem(m, 'отработал', 'отработала')} у вас в лесу ${hbWord(minutes)}`;
  const ev = note(S, 'arc', `${m.name} ${fem(m, 'помог', 'помогла')} рубить лес на избу ${nameCase(a, 'genitive')}`, trip.place.x, trip.place.y, g.hue,
    { minute: trip.at + minutes, who: [m.id, a.id], gs: [g.id], causes: B.ev ? [B.ev] : undefined, why: sent([`${a.name} ${fem(a, 'помог', 'помогла')} ${nameCase(m, 'dative')} на общем деле`, `за ${hbWord(minutes)} ${fem(m, 'срубил', 'срубила')} ${String(R.logs).replace('.', ',')} воза`, 'на своём деле в этот день сделано меньше']) }).id;
  // the obligation is met; the hero now trusts the one who kept his word
  const x = bondOf(m, a);
  if (x && x[0] === 'debt' && B.state === 'paid') x[2] *= 0.4;
  bump(a, m, 0.06); bump(m, a, 0.02);
  bio(S, a, 'favor', `${m.name} ${fem(m, 'отрабатывает', 'отрабатывает')} помощь у вас в лесу`, ev);
  return timeSpent;
}

// for the hero's page: what became of the help
function helpBackView(S) {
  const H = S.hero, B = H && H.helpBack; if (!B) return null;
  const m = S._a.get(B.who);
  const today = B.state === 'pledged' && B.ret?.day === S.tick + 1;
  const why = today && m ? `${m.name} собирается сегодня прийти к вам в лес на ${hbWord(B.ret.minutes)}` : B.why || '';
  return { who: B.who, name: m ? m.name : '', day: B.day, state: B.state, word: HELP_STATES[B.state] || '', why,
    minutes: B.minutes, paid: B.paid, logs: Math.round(B.logs * 100) / 100, until: B.until,
    ret: B.ret ? { day: B.ret.day, minutes: B.ret.minutes, cell: B.ret.cell, done: !!B.ret.done, logs: B.ret.logs || 0 } : null };
}
