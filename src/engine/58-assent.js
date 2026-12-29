// КМ9.4: power by the village's rule (for every chief). What a chief may do alone depends on how the village is ruled.
// Where there is a veche (g.gov === 'assembly') a big building, a raid, buying peace and an alliance go to the gathering:
// every free grown-up says yes or no for reasons of his own (kin over there, fear of losses, a blood feud, hunger, an
// empty granary, trust in the chief), the majority decides, and a refusal goes into the chronicle with its reasons.
// A strong chief or a lord decides alone, but those firmly against hold it against him (trust and resentment, which
// feed the coups of 61-monthly). The votes use no S.rng.

// the buildings that are the gathering's business: not a house, a field, a well or a boat
const ASSENT_BIG = new Set(['granary', 'workshop', 'shrine', 'palisade', 'bridge', 'pier', 'mill', 'tavern', 'inn', 'tower', 'rampart', 'hillfort', 'castle', 'temple', 'chapel', 'cloister', 'priesthouse', 'hostel', 'bath', 'thing', 'smithy']);
const ASSENT_WALLS = new Set(['palisade', 'tower', 'rampart', 'hillfort', 'castle']);
const ASSENT_HOLY = new Set(['shrine', 'temple', 'chapel', 'cloister', 'priesthouse', 'hostel']);
const ASSENT_COOL = { build: 360, raid: 180, pay: 0, ally: 360 }; // after a refusal the same thing is not put again so soon
const ASSENT_KEEP = 6;                                           // the village remembers its last gatherings
const ASSENT_GRUDGE = 0.03, ASSENT_HARD = -0.25;               // what each one firmly against a strong chief's will holds against him

const assentVoters = (S, g) => g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16 && !unfree(m));
const assentKin = (S, m, B) => !!B && B.members.some(id => { const o = S._a.get(id); return o && kin(m, o); });
const feudOn = (m, B) => !!B && !!m.feud && !m.feud.done && m.feud.g === B.id;

// one voter: the score (yes above 0) and the reasons that moved him, strongest first
function assentVote(S, g, m, kind, o) {
  const L = o.by || S._a.get(g.leader), r = []; // o.by: a villager's word, not the chief's (58-propose)
  const add = (v, why) => { if (v) r.push([v, why]); };
  if (L && m !== L) add((o.by ? 0.5 : 0.3) * ((m.trust && m.trust[L.id]) || 0), `${(m.trust && m.trust[L.id] || 0) > 0 ? 'верят' : 'не верят'} ${o.by ? 'вам' : 'вождю'}`);
  const B = o.B;
  if (kind === 'raid') {
    add(-0.12, 'война — это смерти');
    add(0.4 * ((S.hostility[key(g.id, B.id)] || 0) - 0.7), (S.hostility[key(g.id, B.id)] || 0) > 0.7 ? `обида на «${B.name}»` : `с «${B.name}» нечего делить`);
    add(0.9 * (m.ambition - 0.45), m.ambition > 0.45 ? 'ищут добычи и славы' : 'не любят войны');
    if (m.sex === 'm' && m.age < 30) add(0.35, 'молодые рвутся в бой');
    if (m.sex === 'f' && !o.hungry) add(-0.15, 'матери боятся за сыновей');
    if (o.hungry) add(0.4, `голод: у «${B.name}» есть хлеб`);
    if (feudOn(m, B)) add(0.7, `кровная месть «${B.name}»`);
    if (m.age > 55) add(-0.35, 'старики против крови');
    if (assentKin(S, m, B)) add(-0.6, `родня в «${B.name}»`);
    if (o.odds < 0.65) add(-2 * (0.65 - o.odds), 'боятся потерь: силы почти равны');
  } else if (kind === 'pay') { // buy peace from A, who comes with an army
    const A = o.A;
    add(0.25 + 0.5 * (m.coop - 0.5), 'мир дороже хлеба');
    add(-0.8 * (m.ambition - 0.5), m.ambition > 0.5 ? 'стыдно платить' : 'не хотят драться');
    if (o.oddsR > 0.6) add(0.3, `против войска «${A.name}» не выстоять`);
    if (feudOn(m, A)) add(-0.7, `платить убийцам из «${A.name}»?`);
    if (g.treasury < g.members.length * 4) add(-0.3, 'отдать последний хлеб');
    if (assentKin(S, m, A)) add(0.2, `родня в «${A.name}»`);
  } else if (kind === 'ally') {
    add(0.3 + 0.4 * (m.coop - 0.5), 'с соседом лучше дружить');
    if (feudOn(m, B)) add(-0.6, `кровная месть «${B.name}»`);
    if (B.faith && g.faith && B.faith !== g.faith) add(-0.2, `у «${B.name}» чужая вера`);
    if (assentKin(S, m, B)) add(0.3, `родня в «${B.name}»`);
  } else { // build
    const k = o.k, n = g.members.length;
    add(-0.12, 'стройка — тяжкий труд');
    if (g.treasury < n * 1.5) add(-0.45, 'амбар пуст — не до стройки');
    if (g.wantH !== undefined && livingHouses(g).length < g.wantH && k !== 'palisade') add(-0.3, 'сперва избы: живут по чужим углам');
    if (k === 'granary') add(0.4, 'зерно сбережём');
    else if (ASSENT_WALLS.has(k)) add((g.threat || 0) > 0.3 ? 0.9 * (g.threat || 0) + 0.1 : -0.15, (g.threat || 0) > 0.3 ? 'враг рядом' : 'врага не видно — зачем стены');
    else if (k === 'workshop' || k === 'smithy') add(m.job === 'craft' || ((m.xp && m.xp.craft) || 0) > 0.3 ? 0.4 : 0.08, m.job === 'craft' ? 'мастерам нужна мастерская' : 'нужны орудия');
    else if (ASSENT_HOLY.has(k)) add(m.age > 45 || m.job === 'pray' ? 0.35 : 0.05, m.age > 45 ? 'старшие хотят святилище' : 'боги подождут');
    else if (k === 'mill') add(m.job === 'farm' ? 0.4 : 0.12, 'муку молоть легче');
    else if (k === 'tavern' || k === 'inn') add(m.age < 35 ? 0.2 : -0.1, m.age < 35 ? 'молодым есть где сойтись' : 'корчма — пьянство');
    else if (k === 'bath') add(0.18, 'баня всем в радость');
    else if (k === 'thing') add(g.gov === 'assembly' ? 0.4 : 0.1, 'место схода нужно всем');
    else commonVote(S, g, m, k, add); // 58-town-raise
  }
  if (o.more) o.more(m, add);
  const s = r.reduce((t, [v]) => t + v, 0);
  return { s, why: r.filter(([v]) => (s > 0) === (v > 0)).sort((p, q) => Math.abs(q[0]) - Math.abs(p[0])).map(([, w]) => w) };
}
// the gathering: who is for and against and why (the chief who puts it is for it)
function assentCount(S, g, kind, o) {
  const L = o.by || S._a.get(g.leader), yes = [], no = [], forW = {}, agW = {}, said = {};
  const hard = [];
  for (const m of assentVoters(S, g)) {
    if (m === L) { yes.push(m); continue; }
    const v = assentVote(S, g, m, kind, o), W = v.s > 0 ? forW : agW;
    (v.s > 0 ? yes : no).push(m);
    if (v.s < ASSENT_HARD) hard.push(m);
    if (v.why[0]) { W[v.why[0]] = (W[v.why[0]] || 0) + 1; said[m.id] = v.why[0]; }
  }
  const top = W => Object.entries(W).sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1)).slice(0, 3);
  return { yes, no, hard, said, n: yes.length + no.length, forW: top(forW), agW: top(agW) };
}
const assentWhy = W => W.map(([w, c]) => `${w} (${c})`).join('; ');
const ASSENT_ACC = { workshop: 'мастерскую', mill: 'мельницу', tavern: 'корчму', tower: 'дозорную вышку', chapel: 'часовню у дороги', bath: 'баню', smithy: 'кузню' };
const assentWhat = (kind, o) => kind === 'raid' ? `поход на «${o.B.name}»` : kind === 'pay' ? `откуп от «${o.A.name}»` : kind === 'ally' ? `союз с «${o.B.name}»` : (BUILD_KINDS[o.k] && BUILD_KINDS[o.k].word) || o.k;
const assentKey = (kind, o) => kind === 'build' ? `build:${o.k}` : kind === 'pay' ? `pay:${o.A.id}` : `${kind}:${o.B.id}`;

// may the chief of g do it? true or false; the gathering, the chronicle line and the grudges are done here
function assent(S, g, kind, o) {
  const L = S._a.get(g.leader); if (!L || !g.home) return true;
  const key = assentKey(kind, o), V = g.veto || (g.veto = {});
  if (V[key] && V[key].until > S.tick) return false;
  const c = assentCount(S, g, kind, o), pass = c.yes.length > c.no.length, what = assentWhat(kind, o);
  const St = S.stats.assent || (S.stats.assent = {}), sk = `${kind}_${g.gov === 'assembly' ? 'veche' : 'chief'}`;
  St[sk] = St[sk] || { n: 0, no: 0, against: 0 }; St[sk].n++;
  const rec = { t: S.tick, kind, what, yes: c.yes.length, no: c.no.length, gov: g.gov === 'assembly' ? 'veche' : 'chief', forW: c.forW, agW: c.agW };
  if (g.gov === 'assembly') {
    rec.pass = pass ? 1 : 0;
    if (!pass) {
      St[sk].no++;
      const why = [`против ${c.no.length} из ${c.n}: ${assentWhy(c.agW)}`, c.forW.length ? `за: ${assentWhy(c.forW)}` : ''];
      rec.ev = log(S, 'gov', `Вече «${g.name}» ${kind === 'raid' ? `не пускает ${nameCase(L, 'accusative')} в поход на «${o.B.name}»` : kind === 'pay' ? `не хочет платить «${o.A.name}» за мир` : kind === 'ally' ? `отвергает союз с «${o.B.name}»` : `не даёт ставить ${ASSENT_ACC[o.k] || what}`}`,
        g.home.x, g.home.y, g.hue, { why: sent(why.filter(Boolean)), who: [L.id, ...c.no.slice(0, 4).map(m => m.id)], gs: [g.id, (o.B || o.A || {}).id].filter(x => x != null) }).id;
      if (ASSENT_COOL[kind]) V[key] = { until: S.tick + ASSENT_COOL[kind], why: `против ${c.no.length} из ${c.n}: ${c.agW.map(([w]) => w).slice(0, 2).join(', ')}`, ev: rec.ev };
    }
  } else {
    rec.pass = 1;
    // a strong chief does it anyway; the ones against remember
    if (!pass) {
      St[sk].against++; rec.over = 1;
      for (const m of c.hard) { m.res = Math.min(1, (m.res || 0) + ASSENT_GRUDGE); bump(m, L, -ASSENT_GRUDGE); }
      rec.hard = c.hard.length;
    }
  }
  (g.votes || (g.votes = [])).push(rec); if (g.votes.length > ASSENT_KEEP) g.votes.shift();
  o.vote = rec;
  return rec.pass === 1;
}
// beginSite: a big building in a village with a veche is begun only if the gathering agrees
function assentBuild(S, g, site) {
  if (!site || !ASSENT_BIG.has(site.kind) || site.repair || site.agreed || !g.members) return true; // agreed: the gathering has said yes already (58-propose)
  return assent(S, g, 'build', { k: site.kind });
}
// the rights of the chief of g, in words (the hero's tab)
function chiefRights(S, g, you) {
  const L = S._a.get(g.leader), V = g.veto || {}, out = { gov: g.gov === 'assembly' ? 'veche' : 'chief', lines: [], votes: (g.votes || []).slice().reverse(), veto: [] };
  if (g.gov === 'assembly') out.lines.push('большую стройку, набег, откуп и союз утверждает вече: решает большинство взрослых', 'отказ вече — на полгода или год: о том же снова не спрашивают', 'долю вождя вече держит малой');
  else out.lines.push(you ? 'вы решаете сами: стройку, набег, откуп и союз' : `${L ? L.name : 'вождь'} решает сам: стройку, набег, откуп и союз`, `кто решительно против, копит обиду на ${you ? 'вас' : 'вождя'} — из обиженных собираются перевороты`);
  for (const k in V) if (V[k].until > S.tick) out.veto.push({ key: k, until: V[k].until, why: V[k].why });
  out.customs = courtCustoms(S, g); // КМ9.5
  if (g.gov === 'assembly') out.lines.push('споры о меже, потраве, долге и очереди судит вече'); else out.lines.push(`споры о меже, потраве, долге и очереди судит ${you ? 'глава — вы' : 'вождь'}; обычай решает за судью, но и судью он не щадит`);
  return out;
}
// both villages agree to an alliance (a hero chief's own word goes through roleEnd)
function allyAssent(S, A, B) {
  const LA = S._a.get(A.leader), LB = S._a.get(B.leader);
  return (deciding(S, LA) || assent(S, A, 'ally', { B })) && (deciding(S, LB) || assent(S, B, 'ally', { B: A }));
}
