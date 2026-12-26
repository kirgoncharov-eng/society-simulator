/* ---------- «Строю сам»: living with what the hero has raised (58-raise.js) ---------- */
// A building changes three things. Who comes: the women of the nearest yards to his well, the children and in the evening
// the young to his swing, his household — or the whole village, if it has no other — to his bath. What he may do there:
// each has a deed of its own, with its price and its rest. And what the world does by itself: the household falls ill
// less, the mice leave the grain alone, those who meet at the swing grow fond of each other.
const RAISE_REST = { bath: 7, well: 15, swing: 45, larder: 90 };
const STEAM_COST = 0.5, EVE_COST = 2, LEND_EACH = 2, LEND_MAX = 5;
const raiseRest = (S, b) => { const t = S.hero.raise && S.hero.raise.use[b.id]; return t === undefined ? 0 : Math.max(0, t + RAISE_REST[b.kind] - S.tick); };
const raiseDays = n => `${n} ${pl(n, 'день', 'дня', 'дней')}`;
const raiseFree = (S, a, m) => m && m !== a && m.group === a.group && m.age >= 18 && !unfree(m) && !awayOf(S, m);
const raiseTrust = (m, a) => m.trust[a.id] || 0;

/* --- who might be asked, what might be heard --- */
// a guest of the last two months is not called again: the bath is for the whole street
const steamed = (S, m) => { const t = S.hero.raise && S.hero.raise.heard[`steam:${m.id}`]; return t !== undefined && S.tick - t < 60; };
// whom to call to the bath: the one at odds with him, the chief, the one he is closest to winning
function steamGuests(S, a, g) {
  const ms = g.members.map(id => S._a.get(id)).filter(m => raiseFree(S, a, m) && !(a.house && m.house === a.house) && !steamed(S, m)), out = [];
  const add = (m, why) => { if (m && !out.some(x => x.m === m)) out.push({ m, why }); };
  const foe = m => { const B = m.bonds && m.bonds[a.id]; return raiseTrust(m, a) - (B && BOND_W[B[0]] < 0 ? B[2] * 0.4 : 0); };
  const bad = ms.slice().sort((p, q) => foe(p) - foe(q) || p.id - q.id)[0];
  if (bad && foe(bad) < -0.03) add(bad, fem(bad, 'зол на вас', 'зла на вас'));
  const L = S._a.get(g.leader); if (L && L !== a && ms.includes(L)) add(L, 'вождь');
  for (const m of ms.filter(m => foe(m) >= -0.03).sort((p, q) => raiseTrust(p, a) - raiseTrust(q, a) || p.id - q.id)) { if (out.length >= 3) break; add(m, raiseTrust(m, a) > 0.3 ? 'и так вам друг' : 'пока присматривается'); }
  return out.slice(0, 3);
}
// what is said at the well: all of it is true today; what was heard within half a year is not told again
function wellTalk(S, a, g) {
  const ms = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 18), out = [], L = S._a.get(g.leader), heard = (S.hero.raise && S.hero.raise.heard) || {};
  const put = (key, text, who) => { if (heard[key] === undefined || S.tick - heard[key] > 120) out.push({ key, text, who }); };
  const by = f => ms.slice().sort((p, q) => f(q) - f(p) || p.id - q.id)[0];
  const foe = by(m => -raiseTrust(m, a)), fan = by(m => (kin(m, a) ? -9 : raiseTrust(m, a)));
  if (foe && raiseTrust(foe, a) < -0.08) { const B = foe.bonds && foe.bonds[a.id]; put(`foe:${foe.id}`, `${foe.name} за глаза говорит о вас дурно${B && B[3] && BOND_W[B[0]] < 0 ? `: ${lcFirst(B[3])}` : ', а чем вы насолили — не говорит'}.`, foe.id); }
  if (fan && raiseTrust(fan, a) > 0.25) put(`fan:${fan.id}`, `${fan.name} за вас горой. Если что — ${fem(fan, 'он', 'она')} придёт первым делом.`.replace('придёт первым делом', fem(fan, 'придёт первым', 'придёт первой')), fan.id);
  if (L && L !== a) { const cross = ms.filter(m => m !== L && !kin(m, L) && raiseTrust(m, L) < -0.15); if (cross.length) put(`chief:${cross.length}`, `Вождём недовольны ${cross.length === 1 ? 'не все: ' + cross[0].name + ' ругается вслух' : `${ordNum(cross.length)}: ${cross.slice(0, 3).map(m => m.name).join(', ')}`}.`, cross[0].id); }
  else if (L === a) { const cross = ms.filter(m => !kin(m, a) && raiseTrust(m, a) < -0.15); if (cross.length > 1) put(`you:${cross.length}`, `Вами недовольны ${ordNum(cross.length)}: ${cross.slice(0, 3).map(m => m.name).join(', ')}. При вас они молчат.`, cross[0].id); }
  const poor = by(m => -m.wealth); if (poor && poor.wealth < 1.2 && !kin(poor, a)) put(`poor:${poor.id}`, `У ${nameCase(poor, 'genitive')} ларь пустой. ${fem(poor, 'Сам', 'Сама')} не попросит: ${fem(poor, 'гордый', 'гордая')}.`, poor.id);
  const rich = by(m => m.wealth); if (rich && rich.wealth > 20 && rich.wealth > a.wealth * 0.6) put(`rich:${rich.id}`, `У ${nameCase(rich, 'genitive')} в ларе ${measN(Math.round(rich.wealth))} зерна. ${fem(rich, 'Сам', 'Сама')} говорит, что еле сводит концы.`, rich.id);
  let pair = null, pv = 0.3; for (const m of ms) if (m.sex === 'm' && !m.spouse) for (const f of ms) if (f.sex === 'f' && !f.spouse && !kin(m, f)) { const v = Math.min(raiseTrust(m, f), raiseTrust(f, m)); if (v > pv) { pv = v; pair = [m, f]; } }
  if (pair) put(`pair:${pair[0].id}:${pair[1].id}`, `${pair[0].name} и ${pair[1].name} всё чаще ходят за водой в одно время.`, pair[1].id);
  const odd = ms.flatMap(m => Object.entries(m.bonds || {}).filter(([id, B]) => +id !== a.id && B[0] === 'rival' && B[2] > 0.45 && B[3] && S._a.get(+id)?.group === g.id).map(([id, B]) => ({ m, o: S._a.get(+id), B })))[0];
  if (odd) put(`odd:${odd.m.id}:${odd.o.id}`, `${odd.m.name} не может простить ${nameCase(odd.o, 'dative')}: ${lcFirst(odd.B[3])}.`, odd.m.id);
  const n = g.members.length, bread = g.treasury / n;
  if (bread < 2.5) put('bread:0', `В общем амбаре ${measN(Math.max(0, Math.round(g.treasury)))} на ${n} ${eatersW(n)}. Вслух об этом не говорят, говорят шёпотом.`); else if (bread > 12) put('bread:1', `Общего хлеба ${measN(Math.round(g.treasury))}. Все знают, никто не понимает, чего ждём.`);
  for (const B of S.groups) if (B !== g && B.home && !B.dead && (S.hostility[key(g.id, B.id)] || 0) > 0.3 && dist(B.home, g.home) < 450) { put(`foe-village:${B.id}`, `В «${B.name}» на нас точат зуб. Чужие у околицы ходили, дворы считали.`); break; }
  const old = by(m => m.age); if (old && old.age > 60) put(`old:${old.id}`, `${old.name} кашляет третью неделю и всем говорит, что это от пыли. ${fem(old, 'Ему', 'Ей')} уже ${yrs(Math.floor(old.age))}.`, old.id);
  const lodger = ms.find(m => m.lodger && m.house && !kin(m, a)); if (lodger) put(`lodger:${lodger.id}`, `${lodger.name} до сих пор живёт в чужой избе и считает брёвна у каждого двора.`, lodger.id);
  const proud = by(m => (m === L ? -1 : m.ambition || 0)); if (proud && (proud.ambition || 0) > 0.72) put(`proud:${proud.id}`, `${proud.name} примеряется к месту вождя. Пока молча, но спину уже держит.`, proud.id);
  return out;
}
// the young who are free to talk till dawn; a free hero is one of them
function evePair(S, a, g) {
  const ms = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 18 && m.age <= 34 && !m.spouse && !m.vow && !unfree(m) && !awayOf(S, m));
  if (!a.spouse && a.age >= 18 && a.age <= 45) {
    const m = g.members.map(id => S._a.get(id)).filter(m => raiseFree(S, a, m) && m.sex !== a.sex && !m.spouse && !m.vow && !kin(m, a) && Math.abs(m.age - a.age) <= 15).sort((p, q) => raiseTrust(q, a) - raiseTrust(p, a) || p.id - q.id)[0];
    if (m) return [a, m];
  }
  let best = null, bv = -1; for (const m of ms) if (m.sex === 'm' && m !== a) for (const f of ms) if (f.sex === 'f' && f !== a && !kin(m, f)) { const v = 1 + Math.min(raiseTrust(m, f), raiseTrust(f, m)); if (v > bv) { bv = v; best = [m, f]; } }
  return best && bv > 0.7 ? best : null;
}
const larderPoor = (S, a, g) => {
  const seen = new Set(), out = [];
  for (const m of g.members.map(id => S._a.get(id)).filter(m => raiseFree(S, a, m) && m.wealth < 1.5 && !(a.house && m.house === a.house)).sort((p, q) => p.wealth - q.wealth || p.id - q.id)) {
    const h = m.house || `p${m.id}`; if (seen.has(h) || (S.hero.raise?.loans || []).some(l => l.id === m.id)) continue; seen.add(h); out.push(m); if (out.length >= LEND_MAX) break;
  }
  return out;
};

/* --- the deeds --- */
function raiseActs(S, a, g, b) {
  const rest = raiseRest(S, b), out = [], away = awayOf(S, a), no = away ? `вы не дома: ${away}` : '';
  if (b.kind === 'bath') {
    for (const { m, why } of steamGuests(S, a, g)) out.push({ act: 'steam', to: m.id, label: `Истопить и позвать ${nameCase(m, 'accusative')}`, sub: `${why}. Полмеры на квас и веники`, no: no || (rest ? `дров и веников хватит на раз в неделю: ещё ${raiseDays(rest)}` : a.wealth < STEAM_COST + 1 ? 'квас не из чего варить' : '') });
  } else if (b.kind === 'well') out.push({ act: 'listen', label: 'Постоять и послушать, что говорят', sub: 'Женщины с вёдрами знают всё раньше вождя', no: no || (rest ? `всё переговорено, заходите через ${raiseDays(rest)}` : '') });
  else if (b.kind === 'swing') {
    const P = evePair(S, a, g);
    out.push({ act: 'eve', label: P && P[0] === a ? `Позвать ${nameCase(P[1], 'accusative')} покачаться вечером` : 'Созвать молодых на вечер', sub: P ? (P[0] === a ? 'И пирогов взять. 2 меры зерна' : `Пироги на всех — 2 меры зерна. ${P[0].name} и ${P[1].name} точно придут`) : '', no: no || (!P ? 'свободных молодых в деревне нет' : rest ? `только что гуляли: через ${raiseDays(rest)}` : a.wealth < EVE_COST + 2 ? 'на пироги нужно 2 меры и запас себе' : '') });
  } else if (b.kind === 'larder') {
    const P = larderPoor(S, a, g), v = P.length * LEND_EACH;
    out.push({ act: 'lend', label: P.length ? `Дать в долг тем, у кого пусто: ${P.map(m => nameCase(m, 'dative')).join(', ')}` : 'Дать в долг тем, у кого пусто', sub: P.length ? `По 2 меры, всего ${fmtM(v)}. Вернут после жатвы, а помнить будут дольше` : '', no: no || (!P.length ? 'пустых ларей у соседей нет' : rest ? `амбар открывали недавно: через ${raiseDays(rest)}` : a.wealth < v + 4 ? `нужно ${fmtM(v)} зерна и запас себе` : '') });
  }
  return out;
}
const RAISE_WELL_LINE = { dry: 'Воды в нём нет: засуха.' };
function raiseLine(S, a, g, b) {
  if (b.kind === 'well') { if (b.dry) return RAISE_WELL_LINE.dry; const n = livingHouses(g).filter(h => nearestBuild(g, 'well', h, LIFE_REACH) === b).length; return n ? `За водой сюда ${pl(n, 'ходит', 'ходят', 'ходят')} ${n} ${pl(n, 'двор', 'двора', 'дворов')}.` : 'Соседям ближе другой колодец.'; }
  if (b.kind === 'bath') return buildOf(g, 'bath') === b ? 'Раз в неделю здесь парится вся деревня.' : 'Раз в неделю её топят для ваших.';
  if (b.kind === 'swing') { const n = (S.kids || []).filter(k => k.g === g.id && S.tick - k.t >= 6 * 360).length; return n ? `Днём здесь ${n} ${pl(n, 'ребёнок', 'ребёнка', 'ребят')}, вечером — молодые.` : 'По вечерам здесь молодые.'; }
  const L = (S.hero.raise && S.hero.raise.loans) || []; return L.length ? `Вам должны: ${L.map(l => (S._a.get(l.id) || {}).name).filter(Boolean).join(', ')}.` : 'Мыши вашего зерна не едят.';
}
function raiseCard(S, a, g, b) { return { bid: b.id, k: b.kind, word: ucFirst(RAISE[b.kind].nom), x: b.x, y: b.y, state: b.state, line: raiseLine(S, a, g, b), acts: raiseActs(S, a, g, b) }; }

// what was open in the evening is closed at dawn: why
function raiseGone(S, g, o) { const m = o.to && S._a.get(o.to); if (!m) return o.to ? 'звать уже некого' : 'сейчас так не выйдет'; const w = awayOf(S, m); return w ? `${m.name} сегодня не дома: ${w}` : m.group !== g.id ? `${m.name} больше не живёт в вашей деревне` : `${m.name} сегодня не ${fem(m, 'пришёл', 'пришла')}: ${fem(m, 'занят', 'занята')}`; }
function raiseUse(S, a, g, o) {
  const b = raisedIn(g).find(x => x.id === o.bid && x.owner?.id === a.id); if (!b) return { ok: false, why: 'этой постройки больше нет' };
  const A = raiseActs(S, a, g, b), x = A.find(y => y.act === o.act && (y.to || 0) === (o.to || 0)) || (o.to && raiseFree(S, a, S._a.get(o.to)) ? A.find(y => y.act === o.act) : null); if (!x) return { ok: false, why: raiseGone(S, g, o) };
  if (x.no) return { ok: false, why: x.no };
  return raiseDo(S, a, g, b, o);
}
function raiseDo(S, a, g, b, o) {
  const R = raiseState(S), at = { ok: true, x: b.x, y: b.y, bid: b.id }; R.use[b.id] = S.tick;
  if (o.act === 'steam') {
    const m = S._a.get(o.to), t = raiseTrust(m, a), B = m.bonds && m.bonds[a.id], cross = t < -0.03 || !!(B && BOND_W[B[0]] < 0 && B[2] > 0.2), who = m.name;
    const say = L => L[Math.floor(dramaRoll(S, 'steam:say') * L.length)]; R.heard[`steam:${m.id}`] = S.tick;
    a.wealth -= STEAM_COST; b.guest = m.id; b.guestT = S.tick;
    if (cross) {
      if (dramaRoll(S, `steam:${m.id}`) < 0.65) {
        bump(m, a, 0.3); bump(a, m, 0.2); if (B && BOND_W[B[0]] < 0) B[2] *= 0.4;
        const ev = log(S, 'case', `${a.name} и ${who} мирятся в бане`, b.x, b.y, g.hue, { who: [a.id, m.id], gs: [g.id], why: sent([`${a.name} ${fem(a, 'истопил', 'истопила')} баню и ${fem(a, 'позвал', 'позвала')} ${nameCase(m, 'accusative')}`, 'в пару старая обида показалась глупой']) });
        bio(S, m, 'reconcile', `Мирится с ${nameCase(a, 'instrumental')} в бане`, ev.id);
        return { ...at, tone: 1, said: say([`${who} сперва молчит, потом просит поддать. Домой идёте вместе. Обида осталась на полке.`, `«Да я уж и не помню, за что», — говорит ${who} и хлещет вас веником чуть сильнее, чем надо. Мир.`, `Час молчали, потом разом засмеялись. ${who} ${fem(m, 'ушёл', 'ушла')} в вашей рубахе и обещает вернуть.`]) };
      }
      bump(m, a, 0.03);
      return { ...at, tone: 0, said: say([`${who} парится молча, говорит «спасибо» двери и уходит. Не сегодня.`, `${who} ${fem(m, 'пришёл', 'пришла')}, ${fem(m, 'помылся', 'помылась')} и ${fem(m, 'ушёл', 'ушла')}. Баня была хорошая, разговора не было.`]) };
    }
    bump(m, a, 0.13); bump(a, m, 0.08);
    return { ...at, tone: 1, said: m.id === g.leader ? say([`${who} без пояса и посоха — просто человек. Обещает ваше имя помнить.`, `${who} жалуется, как тяжело быть вождём. Вы поддаёте пару и киваете в нужных местах.`]) : say([`${who} выходит красн${fem(m, 'ый', 'ая')} и ${fem(m, 'довольный', 'довольная')}. Теперь вы не просто соседи.`, `${who} рассказывает про свою молодость. Половина — неправда, но какая!`, `Веник измочалили, квас выпили. ${who} говорит, что так не ${fem(m, 'парился', 'парилась')} с детства.`]) };
  }
  if (o.act === 'listen') {
    const T = wellTalk(S, a, g); if (!T.length) return { ...at, tone: 0, said: 'Говорят о погоде, о козе и снова о погоде. Значит, в деревне тихо.' };
    const t = T[Math.floor(dramaRoll(S, `well:talk`) * T.length)]; R.heard[t.key] = S.tick;
    return { ...at, tone: 1, who: t.who, said: t.text };
  }
  if (o.act === 'eve') {
    const [m, f] = evePair(S, a, g); a.wealth -= EVE_COST; b.eve = S.tick;
    if (m === a) { bump(f, a, 0.18); bump(a, f, 0.12); return { ...at, tone: 1, who: f.id, said: `${f.name} смеётся так, что слышно у реки. Пирог поделили пополам, домой не торопились.` }; }
    bump(m, f, 0.22); bump(f, m, 0.22); for (const p of [m, f]) bump(p, a, 0.06);
    return { ...at, tone: 1, who: f.id, said: `Разошлись под утро. ${m.name} и ${f.name} — последними, и не в разные стороны.` };
  }
  // the larder: each gives his word to return it after the harvest
  const P = larderPoor(S, a, g), due = S.tick + ((HARVEST_END + 8 - S.tick % 360) + 360) % 360 + (HARVEST_END + 8 - S.tick % 360 === 0 ? 360 : 0);
  for (const m of P) { a.wealth -= LEND_EACH; m.wealth += LEND_EACH; R.loans.push({ id: m.id, v: LEND_EACH, due }); bump(m, a, 0.15); }
  a.rep = clamp((a.rep || 0) + 0.03, -1, 1);
  return { ...at, tone: 1, said: `${P.length > 1 ? 'Уходят' : 'Уходит'} с мешками, не поднимая глаз: ${P.map(m => m.name).join(', ')}. После жатвы сочтётесь.` };
}

/* --- what goes on by itself --- */
function raiseLifeDay(S, R) {
  const H = S.hero, a = !H.dead && S._a.get(H.id), g = a && a.group && S._g.get(a.group);
  if (R.loans.length && R.loans.some(l => l.due <= S.tick)) loansDue(S, a, g, R);
  if (g && g.home) commonDay(S, a, g); // 58-town-works
  if (S.tick % 30 === 11) raiseMonth(S, a, g);
}
function loansDue(S, a, g, R) {
  const back = [], owe = [];
  R.loans = R.loans.filter(l => {
    if (l.due > S.tick) return true;
    const m = S._a.get(l.id); if (!m || !a) return false;
    if (m.wealth >= l.v + 1.5) { m.wealth -= l.v; a.wealth += l.v; back.push(m); }
    else { bond(S, m, a, 'debt', 'хлеб из вашего амбара в голодную весну'.replace('вашего амбара', `амбара ${nameCase(a, 'genitive')}`), 0.5); owe.push(m); }
    return false;
  });
  if (!a || !(back.length || owe.length)) return;
  const bn = back.map(m => m.name).join(', '), on = owe.map(m => m.name).join(', ');
  heroLife(S, 'built', `${a.name} ждёт зерно, данное в долг`, { who: [a.id, ...back, ...owe].map(m => m.id || m), gs: g ? [g.id] : undefined, x: a.x, y: a.y, you: back.length ? `Зерно вернули: ${bn}` : `${on}: возвращать нечем`, youWhy: owe.length ? `${back.length ? `${on} — ${owe.length > 1 ? 'не смогли' : 'нет'}. ` : ''}Такой долг помнят на сходе.` : 'Мешки те же, а здороваются теперь первыми.' });
}
function raiseMonth(S, a, g) {
  for (const o of S.groups) for (const b of o.builds || []) if (b.raised && b.state !== 'ruin') raiseHeir(S, a, o, b);
  for (const m of S.agents) if (m.steam) delete m.steam;
  if (!a || !g || !g.home) return;
  marketMonth(S, a, g); // 58-town-raise
  const mine = raisedIn(g).filter(b => b.owner?.id === a.id), has = k => mine.find(b => b.kind === k);
  const fold = g.members.map(id => S._a.get(id)).filter(m => m && (m === a || a.house && m.house === a.house));
  if (has('bath')) for (const m of fold) m.steam = 1;
  if (has('larder')) for (const m of fold) m.store = true; // 44-institutions: the mice and the damp take half as much
  const W = has('well'), all = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 16);
  if (W && !W.dry) for (const m of all) { const h = houseOf(g, m.house); if (h && m.sex === 'f' && nearestBuild(g, 'well', h, LIFE_REACH) === W) bump(m, a, 0.012); }
  const B = has('bath'); if (B && buildOf(g, 'bath') === B) for (const m of all) bump(m, a, 0.008);
  const Q = has('swing');
  if (Q) {
    for (const m of all) if ((S.kids || []).some(k => k.g === g.id && (k.mo === m.id || k.fa === m.id) && S.tick - k.t > 6 * 360)) bump(m, a, 0.01);
    const yg = all.filter(m => m.age >= 18 && m.age <= 30 && !m.spouse && !unfree(m)), m = yg.filter(p => p.sex === 'm'), f = yg.filter(p => p.sex === 'f');
    if (m.length && f.length) { const p = m[Math.floor(dramaRoll(S, 'swing:m') * m.length)], q = f[Math.floor(dramaRoll(S, 'swing:f') * f.length)]; if (!kin(p, q)) { bump(p, q, 0.07); bump(q, p, 0.07); } }
  }
}
// what the hero raised stays in the family: to him who goes on for the line, else to a wife or a child, else to all
function raiseHeir(S, a, g, b) {
  if (b.owner?.type !== 'family') return;
  const ow = S._a.get(b.owner.id); if (ow && ow.group === g.id) return;
  if (S.hero.dead && b.owner.id === S.hero.id) return; // the line has not chosen yet
  const near = m => m && m.group === g.id && m.age >= 16 && (m.spouse === b.owner.id || m.mother === b.owner.id || m.father === b.owner.id);
  const heir = near(a) ? a : g.members.map(id => S._a.get(id)).filter(near).sort((p, q) => q.age - p.age || p.id - q.id)[0];
  b.owner = heir ? { type: 'family', id: heir.id } : { type: 'community', id: g.id };
}
function raiseInherit(S, H0, H) { if (H0.raise) { H.raise = { ...H0.raise, use: {}, heard: {} }; const a = S._a.get(H.id); for (const g of S.groups) for (const b of g.builds || []) if (b.raised && b.owner?.id === H0.id && a && a.group === g.id) b.owner = { type: 'family', id: H.id }; } }

/* --- the watched day (from dayLife): it changes no world, only shows who comes --- */
const raiseSwing = (S, g, p) => { let best = null, bd = LIFE_REACH; for (const b of raisedIn(g, 'swing')) { const d = dist(b, p); if (d < bd) { bd = d; best = b; } } return best; };
function raiseVisits(S, g, people, homeOf, light) {
  const R = S.hero.raise, s0 = seasonOf(S.tick, S.climate), set = Math.floor(light.sunset * 60), day = S.tick, st = R && R.site && R.site.g === g.id ? R.site : null, kind = S.weather?.kind, wet = kind === 'rain' || kind === 'storm', winter = seasonOf(S.tick, S.climate) === 0;
  // the builders stand round the frame, each at a side of his own
  const round = (b, i, gap) => { const w = b.footprint.width / 2 + gap, d = b.footprint.depth / 2 + gap, t = i * 2.4 + 1.9, u = Math.cos(t), v = Math.sin(t), k = Math.min(w / Math.max(1e-6, Math.abs(u)), d / Math.max(1e-6, Math.abs(v))), c = Math.cos(b.angle), s = Math.sin(b.angle), q = { x: b.x + (u * c - v * s) * k, y: b.y + (u * s + v * c) * k }; return lifeLand(S, q) ? q : { x: b.x, y: b.y }; };
  if (st && !(day >= st.called && day < st.called + TOLOKA_DAYS)) { const T = st.team || []; for (const P of people) { const i = T.indexOf(P.a.id); if (i >= 0) addVisit(S, P.plan, 'raise', round(st, i, 1.9), Math.max(set - 60, P.plan.route && P.plan.finish ? P.plan.finish : 0) + 6 + i * 3, 110, 'home') || addVisit(S, P.plan, 'raise', round(st, i, 1.9), P.plan.route ? P.plan.finish + 4 : 12 * 60, 60, 'home'); } }
  // the market, the stones, the open granary: where the whole street is today
  for (const b of g.builds) if (b.show >= day) { let n = 0; for (const P of people) if (P.a.age >= 14 && n < 12 && lifeHash(P.a.id, day, 53) < 0.85) { const at = Math.max(12 * 60, P.plan.route && !P.plan.sea && P.plan.finish < set - 100 ? P.plan.finish + 5 : 0) + n * 3, k = b.kind === 'market' ? 'fair' : 'crowd'; if (addVisit(S, P.plan, k, round(b, n, b.kind === 'thing' ? -2 : 1.5), at, 120, 'home') || addVisit(S, P.plan, k, round(b, n, b.kind === 'thing' ? -2 : 1.5), set - 70, 60, 'home')) n++; } }
  for (const b of g.builds) { // the chief's works: who has business there today (58-town-works)
    const V = COMMON_X[b.kind] && COMMON_X[b.kind].visit; if (!V || b.show >= day || b.state === 'ruin' || b.state === 'burned' || !V.when(s0)) continue; let n = 0;
    for (const P of people) if (n < V.n && V.who(S, g, P.a, b) && lifeHash(P.a.id, day, 57) < 0.6) { const at = V.inside ? raiseFace(b, b.footprint.depth / 2 + 1.2) : round(b, n, 1.3); if (addVisit(S, P.plan, V.k, at, Math.max(set + V.at, P.plan.route && P.plan.finish ? P.plan.finish + 5 : 0) + n * 3, V.long, 'home')) n++; }
  }
  for (const b of raisedIn(g)) {
    if (b.kind === 'swing' && !wet && !winter) {
      let n = 0; for (const P of people) if (P.a.age >= 16 && P.a.age <= 30 && !P.a.spouse && n < 5 && (b.eve === day - 1 || lifeHash(P.a.id, day, 51) < 0.45)) if (addVisit(S, P.plan, 'swing', round(b, n, 1.4), Math.max(set - 20, P.plan.route && P.plan.finish ? P.plan.finish + 5 : 0) + n * 4, 90, 'home')) n++;
    }
    if (b.kind === 'bath' && (buildOf(g, 'bath') !== b && day % 7 === 0 || b.guestT === day - 1)) {
      const own = S._a.get(b.owner?.id), at = raiseFace(b, b.footprint.depth / 2 + 1.5);
      for (const P of people) if (P.a.id === b.guest && b.guestT === day - 1 || own && homeOf(P) && P.a.house === own.house) addVisit(S, P.plan, 'bath', at, set + 15 + (P.a.id % 5) * 4, 60, 'home');
    }
  }
}
