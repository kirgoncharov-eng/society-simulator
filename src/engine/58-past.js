/* ---------- КМ11.2 Знакомства помнят: встреча начинается с прошлого ---------- */
// When the hero comes to a man (КМ11.1, 58-meet), the man does not meet him as a stranger: he opens with what lies
// between them. What is still open comes first — a word given to the gathering, a deal that runs to the harvest, a
// favour owed; then the last visit; then the last thing the hero saw them both in. The same list stands in the person
// card as «Что было между вами». Only what the hero knows (his own deeds, his deals, the events he saw or was told) is
// said; nothing here throws the dice or touches the world (tools/past-check.mjs).
const PAST_N = 4;
const PAST_EV_YEARS = 12;        // a shared event older than this is not brought up at a meeting
const MET_KEEP = 40;             // the hero remembers his last visit to this many people
// the last visit, in his words to the hero (masc., fem. of the hero) and in the hero's own list
const PAST_ASKED = { court: ['сватался ко мне', 'сваталась ко мне'], guardian: ['просил меня взять твоих детей под опеку', 'просила меня взять твоих детей под опеку'],
  favor: ['приходил помочь', 'приходила помочь'], vouch: ['просил меня поручиться за тебя', 'просила меня поручиться за тебя'],
  ryad: ['приходил рядиться', 'приходила рядиться'], confess: ['приходил исповедаться', 'приходила исповедаться'] };
const PAST_FACT = { court: 'сватовство', guardian: 'просьба об опеке', favor: 'помощь', vouch: 'просьба поручиться', ryad: 'ряд', confess: 'исповедь' };
const seasonAgo = (S, t0) => {
  const t = Math.max(0, t0 || 0);
  if (S.tick - t < 30) return 'на днях';
  const y = Math.floor(t / 360), s = ['зимой', 'весной', 'летом', 'осенью'][seasonOf(t, S.climate)], dy = Math.floor(S.tick / 360) - y;
  return dy === 0 ? `${s} этого года` : dy === 1 ? `${s} прошлого года` : `${s} ${y}-го года`;
};

// what lies between the hero a and the man m, most pressing first
function pastOf(S, a, m) {
  const H = S.hero, out = [], fa = (x, y) => fem(a, x, y), fm = (x, y) => fem(m, x, y);
  // a word given to the gathering, m among those it moved
  for (const p of H.promises || []) {
    if (!(p.backers || []).includes(m.id)) continue;
    const K = PROMISES[p.k]; if (!K) continue;
    if (p.st === 'broken') out.push({ t: p.end || p.t, k: 'promise', tone: 'cold', ev: p.ev, fact: `Вы обещали «${K.word}» — и не сдержали; ${m.name} за вас тогда ${fm('встал', 'встала')}`,
      said: `Ты ${fa('обещал', 'обещала')} ${K.word} — и не ${fa('сдержал', 'сдержала')}. Я помню.` });
    else if (p.st === 'kept') out.push({ t: p.chief || p.t, k: 'promise', tone: 'due', ev: p.ev, fact: `Вы обещали «${K.word}» — теперь это условие вашей власти`,
      said: `Ты ${fa('обещал', 'обещала')} ${K.word}. Пока держишь слово — я с тобой.` });
    else out.push({ t: p.t, k: 'promise', tone: 'due', ev: p.ev, fact: `Вы обещали сходу «${K.word}»; ${m.name} за вас`,
      said: `Ты ${fa('обещал', 'обещала')} ${K.word}. Я потому за тебя и ${fm('стою', 'стою')}.` });
  }
  // a deal between them that still runs
  for (const d of S.deals || []) {
    if (d.state !== 'open' || !isRyad(d) || d.kind === 'shore') continue;
    const J = ryadHolder(S, d), Q = ryadAsker(S, d);
    if (!J || !Q) continue;
    const mine = Q === a && J === m, theirs = J === a && Q === m;
    if (!mine && !theirs) continue;
    const fw = fieldWord(S, d), till = `до ${Math.floor(d.until / 360)}-го года`;
    const said = d.kind === 'pledge' ? (mine ? `Твоё ${fw === 'поле' ? 'поле' : 'подворье'} у меня в закладе: выкуп — ${fmtM(d.price)} ${till}. Жду.` : `Моё ${fw === 'поле' ? 'поле' : 'подворье'} у тебя в закладе — выкуплю ${till}.`)
      : d.kind === 'share' ? (mine ? 'Ты пашешь моё поле исполу: половина твоей доли — мне, к жатве.' : 'Пашу твоё поле исполу: твоя половина будет к жатве.')
      : (mine ? `Ты у меня на постое: ${fmtM(d.rent)} зерна в год, к жатве.` : 'Живу у тебя на постое — плату к жатве принесу.');
    out.push({ t: d.t || d.since || S.tick, k: 'ryad', tone: 'due', ev: d.ev, fact: `Ряд: ${ryadWhat(S, d)}`, said });
  }
  // he owes the hero work for help in his field (С1.2)
  const B = H.helpBack;
  if (B && B.who === m.id && (B.state === 'owed' || B.state === 'pledged'))
    out.push({ t: B.day, k: 'help', tone: 'warm', fact: `Вы помогли ${nameCase(m, 'dative')} на ${fm('его', 'её')} деле — ${fm('он', 'она')} обещает вернуть работой`,
      said: `За мной должок: ты мне ${fa('помог', 'помогла')}. Приду, как выдастся свободный день.` });
  // he is obliged to the hero for a favour (КМ10.1)
  if (typeof favorDone === 'function' && favorDone(S, m))
    out.push({ t: H.favors[m.id], k: 'favor', tone: 'warm', fact: `Вы помогли ${fm('его', 'её')} семье — ${fm('он', 'она')} вам ${fm('обязан', 'обязана')}`,
      said: `Я помню, как ты нам ${fa('помог', 'помогла')}, когда было туго.` });
  // he vouched for the hero before the gathering
  for (const v of H.vouch || []) if (v.id === m.id)
    out.push({ t: v.t, k: 'vouch', tone: 'warm', fact: `${m.name} ${fm('ручается', 'ручается')} за вас перед сходом`,
      said: `Я за тебя ${fm('поручился', 'поручилась')} перед сходом — не подведи.` });
  // разбор 2: a fight for power between them outweighs any visit: who stood against whom at the gathering
  for (const id in H.ev || {}) {
    const ev = eventById(S, +id) || (H.mem && H.mem[id]);
    if (!ev || ev.type !== 'coup' || !ev.who || ev.who.length < 2 || S.tick - ev.t > PAST_EV_YEARS * 360) continue;
    const [ch, L] = ev.who, lost = /проигрывает/.test(ev.text || '');
    if (!((ch === a.id && L === m.id) || (ch === m.id && L === a.id)) || out.some(o => o.k === 'coup' && o.t >= ev.t)) continue;
    for (let i = out.length - 1; i >= 0; i--) if (out[i].k === 'coup') out.splice(i, 1);
    const fact = ch === a.id ? (lost ? `Вы выходили против ${nameCase(m, 'genitive')} на сходе — и проиграли` : `Вы свергли ${nameCase(m, 'accusative')} на сходе и взяли власть`)
      : (lost ? `${m.name} ${fm('выходил', 'выходила')} против вас на сходе — и ${fm('проиграл', 'проиграла')}` : `${m.name} ${fm('сверг', 'свергла')} вас на сходе`);
    const said = ch === a.id ? (lost ? `Ты ${fa('выходил', 'выходила')} против меня на сходе. Я этого не ${fm('забыл', 'забыла')}.` : `Ты ${fa('отнял', 'отняла')} у меня власть. Я этого не ${fm('забыл', 'забыла')}.`)
      : (lost ? `Сход тогда был не за меня. Что было, то было.` : `Сход тогда встал за меня. Власть теперь моя.`);
    out.push({ t: ev.t, k: 'coup', tone: 'cold', ev: +id, fact, said });
  }
  // the last visit (this module): what the hero came for and how it ended
  const met = H.met && H.met[m.id];
  if (met && !(met.k === 'favor' && out.some(o => o.k === 'favor'))) {
    const w = (PAST_ASKED[met.k] || ['приходил', 'приходила'])[a.sex === 'f' ? 1 : 0];
    out.push({ t: met.t, k: 'met', tone: met.ok ? 'warm' : 'plain', fact: `Последний визит: ${PAST_FACT[met.k] || 'разговор'}${met.no ? `; отказ${met.why ? ` — ${met.why}` : ''}` : '; разошлись по-доброму'}`,
      said: `Ты ${w} ${seasonAgo(S, met.t)}${met.no ? ` — я тогда ${fm('отказал', 'отказала')}${met.why ? `: ${met.why}` : ''}` : ''}.` });
  }
  // the last thing the hero knows them both in
  const known = [];
  for (const id in H.ev || {}) {
    const ev = eventById(S, +id) || (H.mem && H.mem[id]);
    if (!ev || !ev.who || !ev.who.includes(m.id) || !ev.who.includes(a.id) || S.tick - ev.t > PAST_EV_YEARS * 360) continue;
    known.push([+id, ev]);
  }
  known.sort((x, y) => y[1].t - x[1].t || y[0] - x[0]);
  for (const [id, ev] of known.slice(0, 2)) {
    if (out.some(o => o.ev === id)) continue;
    // a word between the two of them: he speaks of it to the hero, not of the hero («туин даёт слово Венэлу»)
    const w = (S.oaths || []).find(o => o.ev === id && (o.by === a.id && o.to === m.id || o.by === m.id && o.to === a.id)), mine = w && w.by === a.id, f = mine ? fa : fm, end = !w ? '' : w.st === 'kept' ? ` и ${f('сдержал', 'сдержала')} его` : w.st === 'broken' ? `, но не ${f('сдержал', 'сдержала')}` : '';
    const said = w ? `${mine ? `Ты ${f('дал', 'дала')} мне` : `Я ${f('дал', 'дала')} тебе`} слово ${seasonAgo(S, w.t)}${end}.` : `Помню, ${seasonAgo(S, ev.t)}: ${ev.who.some(q => { const y = personOf(S, q); return y && ev.text.startsWith(y.name.slice(0, -1)); }) ? ev.text : lowerFirst(ev.text)}.`;
    out.push({ t: ev.t, k: 'ev', tone: 'plain', ev: id, fact: ev.text, said });
  }
  const rank = { cold: 0, due: 1, warm: 2, plain: 3 }, kr = { coup: 0, promise: 1, ryad: 2, help: 3, favor: 4, vouch: 5, met: 6, ev: 7 };
  out.sort((x, y) => rank[x.tone] - rank[y.tone] || kr[x.k] - kr[y.k] || y.t - x.t);
  return out.slice(0, PAST_N);
}
const lowerFirst = s => s && s.length > 1 && s[1] === s[1].toLowerCase() ? s[0].toLowerCase() + s.slice(1) : s;
// a visit happened (58-meet): the hero remembers it; the man answers on the record
function metRemember(S, kind, a, m, r) {
  const H = S.hero, M = H.met || (H.met = {});
  delete M[m.id];
  const no = r.wed === false || r.agreed === false;
  M[m.id] = { t: S.tick, k: kind, ok: !no, no, why: no ? r.why || '' : '' };
  const ids = Object.keys(M); if (ids.length > MET_KEEP) for (const id of ids.sort((x, y) => M[x].t - M[y].t).slice(0, ids.length - MET_KEEP)) delete M[id];
}
// for the person card: what lies between you, and how he would open a meeting today
function pastView(S, id) {
  const H = S.hero, a = H && !H.dead && S._a.get(H.id), m = S._a.get(id);
  if (!a || !m || a === m) return null;
  const P = pastOf(S, a, m);
  return { said: P.length ? P[0].said : '', list: P.map(p => ({ k: p.k, tone: p.tone, fact: p.fact, when: seasonAgo(S, p.t), ev: p.ev || null })) };
}
