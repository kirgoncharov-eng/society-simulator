/* ---------- КМ10.4 Претендент виден заранее: who digs under the chief, whose yards he goes round, what they resent ---------- */
// The world's coups come from the monthly reckoning (61-monthly): the most forceful free member (pretenderOf) rises
// when more of the village leans to him (supportOf) than the threshold (coupNeed) allows, and the dice agree. All of
// that but the dice can be read on any day, so the page shows the hero the same pretender the world would raise:
// - who he is and why he wants the place (his ambition, his rivalry with the chief, his whispering);
// - whose yards he goes round: those who would stand with him, each with the reasons from the terms of leanOf;
// - how close he is: his backers against the share he needs, and whether the discontented might go off with him;
// - for the hero who is chief, what he may still do: the share he takes, the hungry and roofless among the backers,
//   those who only just lean to the pretender, the retinue.
// No coup comes on a timer and nothing here changes the world: no S.rng, no state (tools/rival-check.mjs checks it).
const RIVAL_NEAR = 0.7, RIVAL_THIN = 0.25;

// why m leans to the pretender ch rather than to the chief L: the terms of leanOf, named for the chief's eyes
function rivalParts(S, L, ch, m, you) {
  const r = [], add = (v, why) => { if (v) r.push([v, why]); };
  const Ld = you ? 'вам' : nameCase(L, 'dative'), Lg = you ? 'ваш' : nameCase(L, 'genitive');
  const tc = m.trust[ch.id] || 0, tl = m.trust[L.id] || 0;
  add(tc, `${tc > 0 ? 'верит' : 'не верит'} ${nameCase(ch, 'dative')}`);
  add(-tl, `${tl > 0 ? 'верит' : 'не верит'} ${Ld}`);
  const rs = 0.6 * m.res - 0.3; add(rs, rs > 0 ? fem(m, 'недоволен порядками', 'недовольна порядками') : fem(m, 'порядками доволен', 'порядками довольна'));
  if (kin(m, ch) || m.patron === ch.id) add(0.5, kin(m, ch) ? `родня ${nameCase(ch, 'genitive')}` : `человек ${nameCase(ch, 'genitive')}`);
  if (kin(m, L)) add(-0.5, you ? 'ваша родня' : `родня ${Lg}`);
  add(linPull(S, m, ch), `из рода ${nameCase(ch, 'genitive')}`);
  add(-linPull(S, m, L), you ? 'из вашего рода' : `из рода ${Lg}`);
  const bc = bondW(m, ch), xc = bondOf(m, ch); if (bc) add(bc, `${bc > 0 ? `к ${nameCase(ch, 'dative')}` : `на ${nameCase(ch, 'accusative')}`}: ${xc[3] || BOND_RU[xc[0]]}`);
  const bl = bondW(m, L), xl = bondOf(m, L); if (bl) add(-bl, `${bl > 0 ? (you ? 'к вам' : `к ${Ld}`) : (you ? 'на вас' : `на ${nameCase(L, 'accusative')}`)}: ${xl[3] || BOND_RU[xl[0]]}`);
  return r;
}

// the pretender of the hero's village as the world sees him today; null when there is no village or no chief
function heroRival(S) {
  const a = heroDeciding(S); if (!a) return null;
  const g = a.group && S._g.get(a.group);
  if (!g || !g.home || g.dead) return null;
  const L = S._a.get(g.leader); if (!L) return null;
  const you = L === a, n = g.members.length;
  const cur = g.members.map(id => S._a.get(id)).filter(m => m !== L);
  const ch = n >= 4 ? pretenderOf(S, cur) : null;
  if (!ch || ch.ambition <= 0.4) return { you, L: L.id, Lname: L.name, quiet: true, why: n < 4 ? 'деревня мала, чтобы делить власть' : 'никто не метит на место главы' };
  const sup = supportOf(S, L, ch, cur), of = Math.max(1, cur.length - 1), frac = sup.length / of;
  const { guard, bread, need } = coupNeed(S, g, L, ch, cur), rets = cur.filter(m => m.patron === L.id).length, needN = Math.floor(Math.min(1, need) * of) + 1;
  const level = frac > need ? 'ready' : frac > RIVAL_NEAR * need ? 'near' : 'far';
  // the discontented may go off with him even when the coup is out of reach (the schism of 61-monthly)
  const split = frac > 0.2 && sup.length >= 3 && n >= 8 && sup.reduce((s, m) => s + m.res, 0) / sup.length > 0.32;
  const yards = sup.map(m => {
    const parts = rivalParts(S, L, ch, m, you), lean = leanOf(S, L, ch, m);
    return { id: m.id, name: m.name, lean: Math.round(lean * 100) / 100, why: parts.filter(([v]) => v > 0).sort((p, q) => q[0] - p[0]).slice(0, 2).map(([, w]) => w), thin: lean < RIVAL_THIN, hungry: m.wealth < 0, cold: !!g.home && !m.shel };
  }).sort((p, q) => q.lean - p.lean || p.id - q.id);
  const B = bondOf(L, ch), rival = !!B && B[0] === 'rival';
  // (his ambition and whispering are in the grievances already: the motive says only what they do not)
  const motive = [];
  if (rival) motive.push('открыто метит на место главы');
  if (goalOf(ch, 'power')) motive.push(`${fem(ch, 'задумал', 'задумала')} взять власть`);
  const M = you && mutOn(S) ? S.hero.mut : null; // «Против вас»: he has begun, and the voices are counted there (58-mut)
  const out = { you, meet: M && M.R === ch.id ? Math.max(0, M.at - S.tick) : null, L: L.id, Lname: L.name, ch: ch.id, name: ch.name, level, n: sup.length, of, needN, frac, need: Math.min(1, need),
    rets, guard: guard > 0, bread, split, motive, yards, grievances: grievances(S, g, L, ch, sup, n), cool: Math.max(0, (g.coupCool || 0) - S.tick) };
  // after a coup or a great gathering the village rises for nobody for some years: whoever has the backers can only wait, or lead them away
  out.wait = out.cool ? yrs(Math.ceil(out.cool / 360)) : '';
  if (!you) { out.lean = Math.round(leanOf(S, L, ch, a) * 100) / 100; return out; }
  // what the hero who is chief may still do, each from a term the world counts
  const can = [];
  if (g.take > 0.18) can.push({ k: 'share', text: `убавить свою долю: вы берёте ${P0(g.take)} общего урожая, и это первое, на что ропщут` });
  const hungry = yards.filter(y => y.hungry).length, cold = yards.filter(y => y.cold).length;
  if (hungry) can.push({ k: 'bread', text: `${hungry} из тех, к кому ${fem(ch, 'он ходит', 'она ходит')}, ${one(hungry) ? 'голодает' : 'голодают'}: хлеб из общего запаса вернёт их скорее слов` });
  if (cold) can.push({ k: 'roof', text: `${cold} ${one(cold) ? 'живёт' : 'живут'} без крыши: изба для них — и обида уходит` });
  const thin = yards.filter(y => y.thin);
  if (thin.length) can.push({ k: 'win', ids: thin.map(y => y.id), text: `${thin.map(y => y.name).join(', ')} — ${one(thin.length) ? 'склоняется' : 'склоняются'} к ${nameCase(ch, 'dative')} едва-едва: доброе дело, пир или честный суд вернут ${one(thin.length) ? 'его' : 'их'}` });
  if (level !== 'far' && !out.cool) can.push({ k: 'guard', text: rets ? `в вашей дружине ${rets}: каждый в ней — за вас и поднимает порог` : 'дружины у вас нет: каждый, кто служит вам, поднимает порог переворота' });
  out.can = can;
  return out;
}
