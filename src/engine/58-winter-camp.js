/* ---------- «Зима против вождя»: the scheme of «Одна зима» inside the campaign (docs/ONE_WINTER.md) ---------- */
// The hero of the campaign who wants the chief's place no longer waits for a number to grow: in winter he may begin the
// same eight weeks as in the short game (58-winter), with his own neighbours, his own grain and his own chief.
// - winterCan says whether it may be begun now, and if not, what is missing; the page and «Моё дело» show the same.
// - What he did before the winter counts: those who already stand with him begin it on his side (two to four), and half
//   of his own store is the grain of the scheme.
// - The kind of winter comes from the state of the village, not from a turn of the list; never the same one twice running.
// - The end stays: a win is a coup, and what was promised in winter becomes words with a term (S.oaths, kind «spring»);
//   a loss by a voice may be turned into a village of his own; with fewer than three voices a hard chief drives him out.
// Nothing here runs without the player's own beginning, so every other world stays byte for byte as it was.
const WNC_VOICES = [6, 11], WNC_DAYS = 57, WNC_EARLY = 100, WNC_LAST = 10, WNC_FRIENDS = [2, 4], WNC_GRAIN = 21, WNC_DUE = 90, WNC_FREE = 4, WNC_COOL = 1440, WNC_ONCE = 200, WNC_NUM = { 3: 'трое', 4: 'четверо', 5: 'пятеро', 6: 'шестеро' };
const WNC_LENT = 180; // what was borrowed in winter is given back by the harvest
const WNC_RIVER = 2880; // for eight years the night by the river is not forgotten
// days of winter left (0 when it is not winter); days until the next one begins
function wncLeft(S) { let d = 0; while (d < 200 && seasonOf(S.tick + d, S.climate) === 0) d++; return d; }
function wncWait(S) { const ok = t => { let d = 0; while (d <= WNC_EARLY && seasonOf(t + d, S.climate) === 0) d++; return d >= WNC_DAYS && d <= WNC_EARLY; }; let n = 0; while (n < 400 && !ok(S.tick + n)) n++; return n; }
// days till the page may come unasked: three months after the last decision; but the winter's work can be begun for some forty
// days of a year only, and when the wait would eat them all, in the last ten of them a month is enough
function wncGap(S, wait) {
  const w = S.hero.stopW ?? -1e9, gap = Math.max(0, w + STOP_GAP - S.tick); if (!gap) return 0;
  let end = wait; while (end < wait + WNC_EARLY && wncWait({ tick: S.tick + end, climate: S.climate }) === 0) end++;
  if (gap < end) return gap; const g = Math.max(0, end - WNC_LAST, w + STOP_GAP / 3 - S.tick); return g < end ? g : gap;
}
// the eve of the first winter of a life: chance and the table keep still (a boast at the harvest feast, a fresh track), so that
// the pause is not spent on them just before the great thing
function wncEve(S) {
  if (S.tick - (S.hero.since || 0) > 420 || (S.hero.winters || []).length) return false;
  const w = wncWait(S); if (!w || w > 75) return false; const c = winterCan(S); return !!(c && c.fit && c.call);
}
// who has a voice: every grown-up; in a big village the eleven of most weight (and the two families, who are always there)
function wnVoices(S, g, me, L) {
  const ms = g.members.map(id => wnA(S, id)).filter(m => m && m !== me && m !== L && wnGrown(m)), out = ms.slice();
  if (ms.length > WNC_VOICES[1]) {
    const own = m => (m.spouse === me.id || m.spouse === L.id ? 1 : 0);
    out.sort((p, q) => own(q) - own(p) || q.status - p.status || p.id - q.id); out.length = WNC_VOICES[1];
  }
  return out.sort((p, q) => p.id - q.id);
}
// will the bread of the village — the common store and every yard's own — last till the warm days? Counted by mouths and days,
// as «Голодная зима» counts it (58-hungry), not by a number that sounds small: with twenty measures a head, which used to be
// called hunger here, one eats for a year and a half
function wncBread(S, g) {
  const day = S.tick % 360, warm = hgrWarm(S, S.tick) % 360, left = day < warm ? warm - day : 360 - day + warm;
  const have = Math.max(0, g.treasury) + g.members.reduce((s, id) => { const m = wnA(S, id); return s + (m ? Math.max(0, m.wealth) : 0); }, 0);
  return { have, need: hgrEaters(S, g).reduce((s, e) => s + e.need, 0) * left, left };
}
// the winters this village may have now, the most telling first, each with its reason
function wncKinds(S, g, L) {
  const out = [], B = wncBread(S, g), he = fem(L, 'он', 'она');
  if (g.sick || L.age >= 46) out.push(['sick', g.sick ? `В деревне мор, и ${L.name} ${fem(L, 'слёг', 'слегла')} одн${fem(L, 'им', 'ой')} из первых.` : `${nameCase(L, 'dative')} ${yrs(Math.floor(L.age))}. С первым снегом ${he} ${fem(L, 'слёг', 'слегла')} и пока не ${fem(L, 'встал', 'встала')}.`]);
  if (B.have < B.need) out.push(['hungry', 'Хлеба в деревне мало, до весны на всех не хватит.']);
  if (L.coop < 0.34) out.push(['fist', `${L.name} не из тех, кто уговаривает.`]);
  if (g.legit >= 0.88) out.push(['loved', `${nameCase(L, 'accusative')} в деревне любят.`]);
  if ((hash32(`снег|${S.seed}|${Math.floor((S.tick + 30) / 360)}`) >>> 0) % 3 === 0) out.push(['snow', 'Снег лёг рано и сразу по пояс.']);
  out.push(['plain', '']);
  if (out.length === 1) out.push(['snow', 'Снег лёг рано и сразу по пояс.']);
  return out;
}
// what there is between them already: the first that is true
function wncOwn(S, a, L) {
  const R = S.hero.river, mine = (a.bonds && a.bonds[L.id] || [])[0], his = (L.bonds && L.bonds[a.id] || [])[0];
  if (R && R.by === a.id && R.id === L.id && S.tick - R.t < WNC_RIVER) return 'river';
  if (byeCause(S, a, L)) return 'gone'; // 58-farewell: somebody dear has left the village because of him
  if ([mine, his].some(b => b === 'enemy' || b === 'rival')) return 'foe';
  return mine === 'debt' ? 'owe' : his === 'debt' ? 'debt' : [mine, his].some(b => b === 'friend' || b === 'sworn') ? 'friend' : '';
}
// Why he stands up against the chief: only what is so. First what is between the two of them, then what is wrong in the
// village, and where nothing is, his own will. The same cause does not serve twice against the same chief. x: the facts
const WNC_CUT = ['', 'одну', 'две', 'три', 'четыре', 'пять', 'шесть'], WNC_SHARE = 0.18, WNC_SORE = 0.55, WNC_LOST = 1080, WNC_LONG = 360;
function wncReal(S, a, g, L, T) {
  const own0 = wncOwn(S, a, L), x = {}, out = [], us = g.since || 0; if (own0 && own0 !== 'friend') out.push(own0);
  if (own0 === 'foe') { const f = duskFoe(a, L); if (f) { x.mine = f.mine; x.he = f.he; x.you = f.you; x.long = S.tick - f.t >= WNC_LONG ? 1 : 0; } }
  if (g.tyr && g.tyr.L === L.id && S.tick - g.tyr.t < 3600) out.push('tyr');
  const sore = g.members.map(id => wnA(S, id)).filter(m => m && m !== a && m !== L && wnGrown(m) && !kin(m, L) && (m.res || 0) > WNC_SORE).sort((p, q) => q.res - p.res || p.id - q.id);
  if (g.lostT && S.tick - g.lostT < WNC_LOST && us < g.lostT) out.push('lost');
  if (g.lord && S._g.get(g.lord)) { out.push('lord'); x.lord = S._g.get(g.lord).name; }
  // the everyday troubles are nearly everywhere: which of the true ones is named first differs from life to life
  const day = []; { const B = wncBread(S, g); if (B.have < B.need) day.push('lean'); }
  if (sore.length >= 2) { const n = sore.length - 3, N = sore.map(m => m.name); day.push('sore'); x.names = n < 0 ? `${N[0]} и ${N[1]}` : n === 0 ? `${N[0]}, ${N[1]} и ${N[2]}` : `${N[0]}, ${N[1]}, ${N[2]} и ${n === 1 ? 'кое-кто ещё' : n < 5 ? `ещё ${['', '', 'двое', 'трое', 'четверо'][n]}` : 'многие ещё'}`; }
  if (g.take > WNC_SHARE) { day.push('share'); x.cut = WNC_CUT[clamp(Math.round(g.take * 10), 2, 6)]; }
  const h = day.length ? (hash32(`повод|${S.seed}|${a.id}|${T.length}`) >>> 0) % day.length : 0; out.push(...day.slice(h), ...day.slice(0, h));
  if (own0 === 'friend') out.push(own0);
  if (T.some(w => w.L === L.id && w.how !== 'win')) x.again = 1; if ((a.trust[L.id] || 0) < -0.05 || (a.res || 0) > 0.35) x.cold = 1;
  return { own0, x, key: out.find(k => !T.some(w => w.L === L.id && w.why === k)) || 'own' };
}
// In his own village the wants are dealt by what the people are, not by lot: the hungry asks for bread, the one who owes
// the chief wants to be quit of him, the wronged wants justice against the very one he quarrels with. So the player who
// knows his neighbours guesses right before he asks. How many of each there are stays as dealt, and so does the balance.
const WNC_FULL = 8, wncFull = m => m.wealth >= WNC_FULL;
function wncWants(S, W, free) {
  const P = W.P, had = free.map(m => P[m.id].w), left = free.slice(), owes = m => m.debt > 0 && m.cred === W.L ? 1 : 0, has = (m, ...k) => q => q !== m && !kin(q, m) && k.includes(((m.bonds || {})[q.id] || [])[0]);
  const kids = m => (S.kids || []).some(c => c.mo === m.id || c.fa === m.id) ? 1 : 0, foe = m => free.find(has(m, 'enemy')) || free.find(has(m, 'rival')), justX = P[(free.find(m => P[m.id].w === 'just') || {}).id]?.wx;
  const score = { debt: m => owes(m) * 100 - m.wealth, bread: m => -m.wealth - owes(m) * 50, just: m => (foe(m) ? 1 : 0), raid: m => m.ambition - m.coop, peace: m => kids(m) - m.ambition, seat: m => m.status + m.ambition, land: () => 0 };
  for (const m of free) delete P[m.id].wx;
  const order = free.some(owes) ? ['debt', 'bread', 'just', 'raid', 'peace', 'seat', 'land'] : ['bread', 'debt', 'just', 'raid', 'peace', 'seat', 'land'];
  for (const w of order) for (let n = had.filter(x => x === w).length; n > 0 && left.length; n--) {
    left.sort((p, q) => score[w](q) - score[w](p) || p.id - q.id); const m = left.shift(), p = P[m.id]; p.w = w;
    if (w === 'just') { const x = foe(m) || free.find(q => q.id === justX && q !== m) || free.find(q => q !== m && !kin(q, m)) || free.find(q => q !== m); if (x) p.wx = x.id; else p.w = 'bread'; }
  }
  // who complains of hunger over six hidden sacks goes on complaining: that is his secret
  for (const m of free) if (wncFull(m) && !(P[m.id].sec && P[m.id].sec.k === 'hoard')) P[m.id].full = 1;
}
// may the hero begin the winter against the chief? null: it is not his matter at all
function winterCan(S) {
  const a = heroDeciding(S), g = a && a.group && S._g.get(a.group), L = g && g.home && !g.dead && wnA(S, g.leader);
  if (!L || L === a || tableOn(S)) return null;
  const vs = wnVoices(S, g, a, L), n = vs.length, big = g.members.map(id => wnA(S, id)).filter(m => m && m !== a && m !== L && wnGrown(m)).length;
  const x = { ok: false, fit: n >= WNC_VOICES[0], g: g.id, gname: g.name, L: L.id, Lname: L.name, Lsex: L.sex, of: n, need: Math.floor(n / 2) + 1, big: big > n ? big : 0, wait: wncWait(S), gap: 0, why: '' }; x.gap = wncGap(S, x.wait); if (!x.gap && !paceMay(S, 'turn')) x.gap = 3; // gap: days till the page may come unasked
  if (!x.fit) { x.why = `В деревне слишком мало голосов: ${n}. Большой сход собирают там, где их хотя бы ${WNC_VOICES[0]}.`; return x; }
  const free = vs.filter(m => m.spouse !== a.id && m.spouse !== L.id && !kin(m, L) && m.patron !== L.id);
  if (free.length < WNC_FREE) { x.fit = false; x.why = `Почти вся деревня — родня или дружина ${nameCase(L, 'genitive')}. Склонять на свою сторону некого.`; return x; }
  const P = heroPower(S), sup = new Set((P && P.sup) || []), T = S.hero.winters || [], last = T[T.length - 1];
  x.friends = vs.filter(m => sup.has(m.id)).length; x.warm = clamp(x.friends, ...WNC_FRIENDS); x.warmMax = WNC_FRIENDS[1];
  const own = vs.find(m => m.spouse === a.id); x.own = own ? own.sex : ''; x.start = Math.min(x.warm, free.length) + (own ? 1 : 0); // the wife or the husband stands with him whatever happens
  x.grain = clamp(Math.floor(a.wealth / 2), 0, WNC_GRAIN);
  const K = wncKinds(S, g, L), k = K.find(q => !last || q[0] !== last.kind) || K[0];
  x.kind = { key: k[0], ...WN_KIND[k[0]] }; x.because = k[1];
  const Y = wncReal(S, a, g, L, T), own0 = Y.own0; x.wkey = Y.key;
  // may the page come unasked: he has reached for the place himself, or the chief has truly given him cause. A friend of the chief,
  // or one who has nothing against him, is not called to throw him down; the way in stays in «Моё дело» and on the chief's card
  x.call = powerWill(S) || ['foe', 'gone', 'river'].includes(own0);
  const ret = vs.find(m => m.patron === L.id), W0 = { me: a.id, L: L.id, sex: a.sex, Lsex: L.sex };
  x.told = wnT(S, wnWhy(x.wkey)(L, ret, Y.x), L, W0);
  x.again = last && last.L === L.id && last.how !== 'win' ? 1 : 0; // he has tried it before: the chief is on his guard from the first day
  x.win = 'Вы станете вождём. Кому что обещали, тем придётся отдать до лета.';
  x.lose = `${L.name} вам этого не забудет. Если за вас встанут хотя бы ${WNC_NUM[wncSplit(x.need)] || wncSplit(x.need)}, вы сможете увести их и поставить свою деревню. Если меньше троих, вас могут выгнать.`;
  const vow = (S.oaths || []).find(o => o.st === 'open' && o.k === 'bride' && o.by === a.id && o.what.w === 'quiet'), sp = vow && S._a.get(vow.to);
  x.vow = sp ? `Вы обещали ${nameCase(sp, 'dative')} не бороться за место вождя. Начнёте — нарушите слово.` : '';
  const cool = Math.max(0, (g.coupCool || 0) - S.tick - WNC_COOL); // a coup by numbers alone waits five years; a winter's work may be begun a year after one
  if (a.age < 18) x.why = 'Вам ещё нет восемнадцати: на сходе вас не станут слушать.';
  else if (L.spouse === a.id) x.why = `${L.name} — ${fem(L, 'ваш муж', 'ваша жена')}. Против своей семьи деревню не поднимают.`;
  else if (kin(a, L)) x.why = `${L.name} — ваша родня. Против родни деревню не поднимают.`;
  else if (cool > x.wait) x.why = `Деревня недавно сменила вождя и не пойдёт за новым ещё ${cool >= 60 ? `${Math.round(cool / 30)} ${pl(Math.round(cool / 30), 'месяц', 'месяца', 'месяцев')}` : `${cool} ${pl(cool, 'день', 'дня', 'дней')}`}.`;
  else if (last && S.tick - last.t < WNC_ONCE) x.why = 'Этой зимой вы уже пробовали. Второй раз за одну зиму людей не поднять.';
  else if (x.wait) {
    const at = x.wait >= 45 ? `${Math.round(x.wait / 30)} ${pl(Math.round(x.wait / 30), 'месяц', 'месяца', 'месяцев')}` : `${x.wait} ${pl(x.wait, 'день', 'дня', 'дней')}`, left = wncLeft(S);
    x.why = !left ? `Вождя меняют на большом сходе, а бороться за место начинают зимой. До зимы ${at}.` : left < WNC_DAYS ? `В эту зиму уже не успеть: до схода нужно восемь недель. Следующая через ${at}.` : `До весны ещё далеко. Начать можно через ${at}.`;
  }
  else if ((S.hero.asks || []).some(q => !q.side)) x.why = 'Сначала ответьте на то, что уже ждёт вашего слова.'; // what can wait aside waits till the end (wncHold)
  else x.ok = true;
  return x;
}
function winterBegin(S) {
  const c = winterCan(S); if (!c || !c.ok) return { ok: false, why: (c && c.why) || 'сейчас это не начать' };
  const T = S.hero.winters || (S.hero.winters = []), a = wnA(S, S.hero.id), deal = (hash32(`зима|${S.seed}|${c.g}`) >>> 0) % 600 + T.length;
  const H = S.hero, held = { t: S.tick, key: H.task ? H.task.key : null, asks: (H.asks || []).slice() };
  const r = winterStart(S, { camp: 1, g: c.g, hero: a.id, deal, kind: c.kind.key, warm: c.warm, grain: c.grain, why: c.wkey, told: c.told, sus: c.again ? 2 : 0 });
  if (!r.ok) return r;
  paceNote(S); // a great chapter begins: the other stops of the month make room for it
  if (held.asks.length) H.held = held; H.asks = [];
  T.push({ t: S.tick, L: c.L, kind: c.kind.key, why: c.wkey, how: '' });
  // his other words wait for the spring: he has no hands for them, and nobody presses a neighbour in the deep snow
  for (const o of S.oaths || []) if (o.st === 'open' && o.by === a.id && o.due != null && o.due < S.tick + WNC_DAYS + 20) o.due = S.tick + WNC_DAYS + 20;
  return r;
}
// the questions that waited aside when the winter began come back when it is over, with the days they had left: a neighbour's
// request must not be lost, nor answered by the rule behind the player's back. What was about the season's work or about
// the old chief goes with them
function wncBack(S, how) {
  const H = S.hero, K = H && H.held; if (!H) return;
  if (K) {
    delete H.held;
    const dt = S.tick - K.t, turn = seasonTurn(S, S.tick), work = new Set(['case', 'court', 'hands', 'boss']), same = (how === 'loss' || how === 'quit') && H.task && H.task.key === K.key;
    for (const x of K.asks) {
      if (work.has(x.k) && !same) continue;
      if (x.k === 'retainer' && (S._g.get(x.g) || {}).leader !== x.L) continue;
      x.until = work.has(x.k) ? Math.min(x.until + dt, turn) : x.until + dt;
      if (x.council != null) { x.council = Math.max(x.council, turn); x.until = Math.max(x.until, x.council + ASK_DAYS.season); }
      if (x.until <= S.tick) continue;
      (H.asks || (H.asks = [])).push(x); if (x.k === 'scene' && S.scenes) S.scenes.last = S.tick; // it is new to the player today: the next one keeps its distance from this day
    }
  }
  if (!H.task && !askOpen(S, 'season')) delete H.seasonAsked; // a season that turned meanwhile asks its question now
}
// he thinks better of it: those he opened up to remember, and a chief who has guessed remembers too
function winterQuit(S) {
  const W = wnW(S); if (!W || !W.camp || W.ph === 'end') return { ok: false, why: 'отступать не от чего' };
  return wnEnd(S, W, { how: 'quit' });
}
// how many must stand up for the loser to leave with them: one short of a victory; with fewer than three he may be driven out
const wncSplit = need => Math.max(3, need - 1);
// he took the chief's offer: what was offered is given, as far as it is the chief's to give
function wncAmends(S, W, a, L) {
  const g = S._g.get(W.g), k = W.why; if (!g || g.leader !== L.id) return;
  if (k === 'share') g.take = Math.max(0.1, g.take * 0.6);
  else if (k === 'foe') { for (const [p, q] of [[a, L], [L, a]]) { const b = bondOf(p, q); if (b && BOND_W[b[0]] < 0) delete p.bonds[q.id]; } }
  else if (k === 'sore') for (const id of g.members) { const m = wnA(S, id); if (m && (m.res || 0) > WNC_SORE) m.res -= 0.15; }
}
/* --- after the gathering, only in the campaign --- */
function wncEnd(S, W, how, yes, after, ev) {
  const a = wnA(S, W.me), L = wnA(S, W.L), g = S._g.get(W.g), T = S.hero && S.hero.winters, x = {}; if (T && T.length) T[T.length - 1].how = how;
  if (!a || !g) return x;
  // what was borrowed in the hungry weeks is a word like any other, whoever is the chief in spring
  x.loans = []; for (const id of wnVoters(S, W)) if (W.P[id].lent === 1) { W.P[id].lent = 2; if (oathGive(S, { k: 'grain', by: a.id, to: id, what: { v: WN_LEND }, due: S.tick + WNC_LENT })) x.loans.push(`${wnA(S, id).name}: вернуть ${fmtM(WN_LEND)} зерна до урожая`); }
  secretKeep(S, W, a); // «Тайны зимы»: what he has found out comes back in the year after (58-scenes-secret)
  if (a.patron === W.L) a.patron = null; // nobody stays in the retinue of the one he stood against
  if (how === 'win') {
    for (const p of W.prom) if (!p.out && !p.kept && wnA(S, p.id)) { p.kept = 1; oathGive(S, { k: 'spring', by: a.id, to: p.id, what: { w: p.w, g: g.id }, due: S.tick + WNC_DUE }); }
  } else if (how === 'quit') {
    let n = 0; for (const id of wnVoters(S, W)) { const p = W.P[id]; if (!p.lock && p.v > 0) { bump(wnA(S, id), a, -0.12); n++; } }
    after.push(n ? `Вы говорите своим, что ничего не будет. Они кивают. ${n === 1 ? 'Больше к вам не зайдут' : 'Во второй раз поверить будет труднее'}.` : 'Никто ничего не заметил. Может, и хорошо.');
    if (L && W.sus >= WN_WARY) { bond(S, L, a, 'rival', `${fem(a, 'собирал', 'собирала')} против меня людей`, 0.5); bump(L, a, -0.25); after.push(`${L.name} всё ${fem(L, 'понял', 'поняла')} и теперь здоровается первым. От этого не по себе.`.replace('первым', fem(L, 'первым', 'первой'))); }
  } else if (how === 'loss' && L) {
    powerLost(S, a, g, L, ev, `Место вождя «${g.name}» осталось за ${nameCase(L, 'instrumental')}, но надежда на власть не ушла`);
    const go = yes.filter(m => m.group === g.id);
    if (go.length >= wncSplit(W.tally.need) && g.members.length >= 8) { x.split = go.map(m => m.id); x.names = go.map(m => m.name); }
    else if (go.length < 3 && L.coop < 0.5 && !W.saved) { powerExile(S, a, g, L, ev); x.exiled = 1; after.push(`Утром у вашей двери стоят люди вождя. ${L.name} даёт вам время до полудня: собрать вещи и уйти из деревни.`); }
  }
  return x;
}
// the loser takes those who stood up for him and founds a village
function winterSplit(S) {
  const W = wnW(S), a = W && wnA(S, W.me), g = W && S._g.get(W.g), L = W && wnA(S, W.L);
  if (!W || W.ph !== 'end' || !W.end.split || W.end.gone || !a || !g || a.group !== g.id) return { ok: false, why: 'уводить некого' };
  const go = W.end.split.map(id => wnA(S, id)).filter(m => m && m.group === g.id && m !== L);
  if (go.length < 3) return { ok: false, why: 'они передумали' };
  W.end.gone = 1;
  return { ok: true, ...splitOff(S, a, g, L, go, [`${fem(a, 'проиграл', 'проиграла')} большой сход, но за ${fem(a, 'него', 'неё')} встали ${go.length}`, 'с ним уходят те, кто голосовал против вождя'.replace('ним', fem(a, 'ним', 'ней'))]) };
}
/* --- what was promised in winter: a word with a term, kept by the new chief's deeds --- */
const SPRING = {
  seat: { text: 'сделать {A} своей правой рукой', act: 'Посадить рядом с собой', tip: 'Станет вашим дружинником. Место одно, второй раз его не отдать' },
  land: { text: 'отдать {D} полосу у ручья', act: 'Отдать полосу', tip: 'Полосу придётся забрать у другого двора, и там вам этого не простят' },
  peace: { text: 'не водить деревню в набег', tip: 'Держится само: не собирайте набег до срока' },
  raid: { text: 'повести деревню на соседей', tip: 'Соберите набег как вождь' }
};
const springRaid = (S, o) => ((S.hero && S.hero.orders) || []).find(q => q.k === 'raid' && q.t > o.t && q.g === o.what.g);
// from whom the strip is taken: the richest yard that is neither his own nor the one that gets it
function springOwner(S, o) {
  const g = S._g.get(o.what.g), a = wnA(S, o.by), b = wnA(S, o.to); if (!g || !a || !b) return null;
  return g.members.map(id => wnA(S, id)).filter(m => m && m !== a && m !== b && wnGrown(m) && !kin(m, a) && !kin(m, b)).sort((p, q) => q.wealth - p.wealth || p.id - q.id)[0] || null;
}
const springTip = (S, o) => { const x = o.what.w === 'land' && springOwner(S, o); return x ? `Полосу придётся забрать у ${nameCase(x, 'genitive')}, и вам этого не простят` : SPRING[o.what.w].tip; };
// why the word can not be kept now, or '' (the question at the term offers only what can be done)
function springBar(S, o, a) {
  const g = S._g.get(o.what.g);
  if (!g || g.dead || g.leader !== a.id) return 'вы больше не вождь, и отдать это не в вашей власти';
  if (o.what.w !== 'seat') return '';
  const x = (S.oaths || []).find(q => q !== o && q.k === 'spring' && q.what.w === 'seat' && q.by === a.id && q.what.g === g.id && q.st === 'kept'), m = x && wnA(S, x.to);
  return m && m.group === g.id ? `это место уже занято: рядом с вами ${m.name}` : '';
}
function springKeep(S, o, a, b) {
  const g = S._g.get(o.what.g), bar = springBar(S, o, a);
  if (bar) return { ok: false, why: bar };
  if (o.what.w === 'seat') {
    b.patron = a.id; b.lastPatron = a.id; b.retG = g.id; b.status += 1; bump(b, a, 0.1);
    bio(S, b, 'retainer', `Садится по правую руку ${nameCase(a, 'genitive')}, нового вождя «${g.name}»`);
    oathEnd(S, o, 'kept', `${b.name} теперь правая рука вождя`); return { ok: true };
  }
  if (o.what.w === 'land') {
    const x = springOwner(S, o), v = x ? Math.min(4, Math.round(x.wealth * 0.2 * 10) / 10) : 0;
    if (x) { x.wealth -= v; b.wealth += v; bump(x, a, -0.25); bond(S, x, a, 'rival', `${fem(a, 'отнял', 'отняла')} у меня полосу у ручья`, 0.45); }
    oathEnd(S, o, 'kept', x ? `полосу забрали у ${nameCase(x, 'genitive')}` : 'полоса была ничья'); return { ok: true, from: x ? x.id : 0 };
  }
  return { ok: false, why: SPRING[o.what.w].tip.toLowerCase() };
}
OATH_KINDS.spring = { word: 'обещание зимы', group: 'power', ready: true, cmd: false, inh: 'none',
  text: (S, o) => { const b = personOf(S, o.to) || { name: '?' }; return `${SPRING[o.what.w].text.replace('{A}', nameCase(b, 'accusative')).replace('{D}', nameCase(b, 'dative'))} до ${dateTo(o.due, S.climate)}`; },
  done(S, o) {
    const g = S._g.get(o.what.g), r = springRaid(S, o);
    if (!g || g.dead || g.leader !== o.by) { oathEnd(S, o, 'void', 'обещал как вождь, а вождь теперь другой'); return ''; }
    if (o.what.w === 'raid') return r ? 'набег собран, как и было обещано' : '';
    if (o.what.w === 'peace') { if (r) { oathEnd(S, o, 'broken', 'деревня всё-таки пошла в набег'); return ''; } return S.tick >= o.due ? 'весна прошла без набега' : ''; }
    return '';
  } };
