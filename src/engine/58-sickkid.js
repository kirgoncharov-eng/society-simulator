/* ---------- Хворь ребёнка (к «можно играть», шаг 3: рычаг против детских смертей) ----------
   The world takes a child by one roll a month against the risks of its age, dirty water, thirst, hunger, plague and the
   road (families, 52-people). Measured on 8 islands × 20 years: nine deaths in ten are the risk of age alone (the first
   year, the small years), which nothing the hero did could touch; the player only read of the death afterwards.
   For a child of the deciding hero the same roll now comes in two steps, and the world without a hero never takes them:
   - the roll falls twice as often, but it means «the child falls ill», not «the child dies» (KID_ILL_X);
   - the hero is asked: call the village's wise woman (a price in grain), let the mother sit with the child (days without
     work), or trust to fate. The card names the causes of this month, the same the world weighed, and the odds;
   - after KID_ILL_DAYS the illness ends: trusting to fate the child dies one time in two (KID_FATE), so the hero who does
     nothing loses children as often as the world does; with the wise woman 3 in 10, with the mother by it 4 in 10.
   Everything chance here is hash01: the world's own generator draws exactly as before. */
const KID_ILL_X = 2, KID_FATE = 0.5, KID_HEAL_Q = 0.3, KID_SIT_Q = 0.4, KID_HEAL_PRICE = 2, KID_SIT_DAYS = 10, KID_ILL_DAYS = 7;
ASK_OPT.push('heal', 'sit', 'fate');
ASK_DAYS.kid = 3;
// a full mix (murmur's finaliser): one illness's fate must not lean on the next one's
const kidHash = n => { n |= 0; n ^= n >>> 16; n = Math.imul(n, 0x7feb352d); n ^= n >>> 15; n = Math.imul(n, 0x846ca68b); n ^= n >>> 16; return (n >>> 0) / 4294967296; };
const KID_NOHELP = 'помощи не звали';
const KID_Q = { heal: KID_HEAL_Q, sit: KID_SIT_Q, fate: KID_FATE };
const kidOfHero = (S, k) => !!(S.hero && S.hero.decide && !S.hero.dead && (k.mo === S.hero.id || k.fa === S.hero.id));
const kidAge = (S, k) => (S.tick - k.t) / 360;
// the causes of this month, in the words of heroLifeKid, the greatest first: the same terms families weighs
function kidCauses(S, k, g, carer, hungry) {
  const age = kidAge(S, k), b = age < 1 ? 0.013 : age < 5 ? 0.0035 : 0.0006;
  return [[b, age < 1 ? 'первый год для младенца самый опасный' : age < 5 ? 'малые дети болеют часто' : 'детская болезнь'],
    [b * 1.2 * ((g && g.dirty) || 0), 'вода в деревне грязная'], [g && g.thirst ? 0.03 : 0, 'в деревне нет воды'],
    [hungry ? (age < 5 ? 0.012 : 0.005) : 0, 'в доме не хватает хлеба'], [carer ? 0 : 0.006, 'за ребёнком некому смотреть'],
    [g && g.sick ? 0.04 : 0, 'в деревне мор'], [g && g.home ? 0 : 0.0015, 'семья в пути, без своей деревни']]
    .filter(x => x[0] > 0.0004).sort((p, q) => q[0] - p[0]).map(x => x[1]);
}
const kidWord = (S, k) => { const own = k.mo0 === undefined, f = k.sex === 'f'; return f ? (own ? 'дочь' : 'приёмная дочь') : (own ? 'сын' : 'приёмный сын'); };
const kidAgeWord = (S, k) => { const age = kidAge(S, k); return age < 1 ? 'младенец' : yrs(Math.floor(age)); };
// the wise woman of the village: its oldest woman past forty, not the child's mother
function kidHealer(S, k, g) {
  if (!g || !g.home) return null;
  let best = null; for (const id of g.members) { const m = S._a.get(id); if (m && m.sex === 'f' && m.age >= 40 && m.id !== k.mo && (!best || m.age > best.age || (m.age === best.age && m.id < best.id))) best = m; }
  return best;
}
// families' roll for a child of the hero: true only if the child dies now (never: he falls ill, or is ill already)
function kidRoll(S, k, g, carer, hungry, r, pd) {
  if (k.ill) return false; // the illness decides, not this month's roll
  if (r >= pd * KID_ILL_X) return false;
  if (kidAge(S, k) > 15 - 30 / 360) return r < pd; // grown up before the illness would end: the world's own roll
  const H = S.hero, a = S._a.get(H.id); if (!a) return r < pd;
  const n = H.illN = (H.illN || 0) + 1, why = kidCauses(S, k, g, carer, hungry), word = kidWord(S, k), mo = S._a.get(k.mo);
  k.ill = { n, t: S.tick, hungry: hungry || undefined, why };
  const heal = kidHealer(S, k, g), sitter = mo && mo.group === a.group ? mo : null;
  const opts = [];
  if (heal && a.wealth >= KID_HEAL_PRICE) opts.push(['heal', `Позвать знахарку ${nameCase(heal, 'accusative')}: ${fmtM(KID_HEAL_PRICE)} из вашего запаса`, `Со знахаркой выживают семеро детей из десяти.`]);
  if (sitter) opts.push(['sit', `${sitter.id === a.id ? 'Сидеть' : `${fem(sitter, 'Мужу', 'Жене')} ${nameCase(sitter, 'dative')} сидеть`} с ребёнком ${KID_SIT_DAYS} дней, не выходя на работу`, `Когда ${fem(sitter, 'отец', 'мать')} рядом, выживают шестеро из десяти. ${KID_SIT_DAYS} дней ${sitter.id === a.id ? 'вы не работаете' : `${sitter.name} не работает`}.`]);
  opts.push(['fate', 'Положиться на судьбу', 'Без помощи выживает один ребёнок из двух.']);
  ask(S, 'kid', { title: `Хворает ваш${k.sex === 'f' ? 'а' : ''} ${word}${kidNm(k)}, ${kidAgeWord(S, k)}`, ill: n, def: 'fate', healer: heal ? heal.id : undefined, sitter: sitter ? sitter.id : undefined,
    why: [...why.slice(0, 3), heal && a.wealth < KID_HEAL_PRICE ? `на знахарку нужно ${fmtM(KID_HEAL_PRICE)}, у вас ${fmtM(Math.max(0, a.wealth))}` : !heal ? 'знахарки в деревне нет' : ''].filter(Boolean), opts });
  return false;
}
function kidResolve(S, a, x, opt, late, said) {
  const k = (S.kids || []).find(c => c.ill && c.ill.n === x.ill);
  if (!k) return said('Поздно: ребёнка уже нет', false);
  const I = k.ill; I.end = S.tick + KID_ILL_DAYS; I.opt = 'fate';
  if (opt === 'heal') {
    const h = S._a.get(x.healer);
    if (!h || a.wealth < KID_HEAL_PRICE) return said(!h ? 'Знахарки уже нет: остаётся судьба' : `На знахарку нужно ${fmtM(KID_HEAL_PRICE)}`, false);
    a.wealth -= KID_HEAL_PRICE; h.wealth += KID_HEAL_PRICE; I.opt = 'heal'; I.by = h.id;
    h.trust[a.id] = clamp((h.trust[a.id] || 0) + 0.1, -1, 1);
    return said(`Знахарка ${h.name} сидит у больного: ${fmtM(KID_HEAL_PRICE)} из вашего запаса`);
  }
  if (opt === 'sit') {
    const m = S._a.get(x.sitter);
    if (!m) return said('Матери нет рядом: остаётся судьба', false);
    m.rite = { x: k.x, y: k.y, until: S.tick + KID_SIT_DAYS }; I.opt = 'sit'; I.by = m.id;
    return said(`${m.id === a.id ? 'Вы сидите' : `${m.name} сидит`} с ребёнком ${KID_SIT_DAYS} дней и не ${m.id === a.id ? 'ходите' : 'ходит'} на работу`);
  }
  return said(late ? 'Время вышло: ребёнок на руках у судьбы' : 'Ребёнок на руках у судьбы');
}
// the illness ends: the child dies or gets up
function kidIllDay(S) {
  if (!S.kids || !S.kids.some(k => k.ill)) return;
  for (const k of S.kids.slice()) {
    const I = k.ill; if (!I) continue;
    if (!I.end) { if (S.tick - I.t > ASK_DAYS.kid + 1 && !askOpen(S, 'kid', x => x.ill === I.n)) { I.opt = 'fate'; I.end = S.tick; } else continue; }
    if (S.tick < I.end) continue;
    const q = KID_Q[I.opt] ?? KID_FATE, dies = kidHash(Math.abs(k.t) * 131 + (k.mo || 0) * 7 + I.t * 3 + 1) < q;
    S.stats.kidIll = S.stats.kidIll || { ill: 0, died: 0, heal: 0, sit: 0, fate: 0 };
    S.stats.kidIll.ill++; S.stats.kidIll[I.opt]++; if (dies) S.stats.kidIll.died++;
    const mo = S._a.get(k.mo), fa = S._a.get(k.fa), g = S._g.get(k.g), H = S.hero, me = H && [mo, fa].find(p => p && p.id === H.id);
    const by = I.by && S._a.get(I.by), help = I.opt === 'heal' ? `знахарка ${by ? by.name : ''} не отходила от больного`.replace('  ', ' ') : I.opt === 'sit' ? `${by && me && by.id === me.id ? 'вы сидели' : `${by ? fem(by, 'отец', 'мать') : 'мать'}${by ? ` ${by.name}` : ''} ${by ? fem(by, 'сидел', 'сидела') : 'сидела'}`} с ребёнком` : KID_NOHELP;
    if (dies) { S.kids.splice(S.kids.indexOf(k), 1); kidDeath(S, k, mo, fa, kidAge(S, k), g, !!I.hungry, help); continue; }
    delete k.ill;
    if (me) heroLife(S, 'kid', `${kidWord(S, k)[0].toUpperCase()}${kidWord(S, k).slice(1)} ${nameCase(me, 'genitive')}${kidNm(k)} поправляется`, { who: [mo && mo.id, fa && fa.id].filter(Boolean), gs: g ? [g.id] : undefined, x: k.x, y: k.y, why: sent([help, `отчего ${k.sex === 'f' ? 'болела' : 'болел'}: ${I.why.slice(0, 2).join(', ')}`]), kid: k.sex, you: `${k.sex === 'f' ? 'Ваша' : 'Ваш'} ${kidWord(S, k)}${kidNm(k)} поправляется` });
  }
}
// a child dies (families' roll, or the end of an illness): the same marks the world always left
function kidDeath(S, k, mo, fa, age, g, hungry, help) {
  S.stats.childDeaths = (S.stats.childDeaths || 0) + 1;
  const tx = `Умирает ${k.sex === 'f' ? 'дочь' : 'сын'}${kidNm(k)}${age < 1 ? ' во младенчестве' : `, ${Math.floor(age)} ${pl(Math.floor(age), 'год', 'года', 'лет')}`}${g && g.sick ? ', от мора' : hungry ? ', от голода' : ''}`;
  if (mo) bio(S, mo, 'childDied', tx); if (fa) bio(S, fa, 'childDied', tx);
  if (S.hero) { heroLifeKid(S, k, mo, fa, age, g, hungry, help); wordKid(S, k, mo, fa, g, hungry); nearKid(S, k, mo, fa, age); }
}
