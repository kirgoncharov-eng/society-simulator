/* ---------- КМ11.1 К человеку надо дойти: просить, свататься, рядиться — при встрече ---------- */
// Until now the hero asked anyone anything from anywhere: a word reached a man on a caravan or in a war band at once.
// Now a request to a person is a visit, made on the day the order goes out (the dawn queue, 59-day-intents):
// - a man away for days — with a war band, a caravan, out scouting, on a pilgrimage, moving house, in flight — is not
//   at home: the request does not happen, and the hero hears where he is;
// - the hero himself away cannot visit anyone;
// - in his own village the hero finds him in the evening, at home (by day a man is where his work is);
// - one who lives in another village is a walk away: the hero goes there, if there is a way by land, and comes back
//   tired (the longer the way, the more tired).
// The requests that are visits: courting, a ряд (pledge, share, shore, lodging), a favour, asking to vouch, naming a
// guardian, a confession. Nothing here throws the dice; a world without a playing hero is unchanged
// (tools/meet-check.mjs).
const MEET_CMD = { reveal: 'to', tell: 'to', court: 'to', guardian: 'to', favor: 'to', vouch: 'to', ryad: 'to', confess: 'to', oath: 'to', oathkeep: 'to' };
const MEET_TIRE = 0.12; // the energy a walk across the island takes (by the share of the island's width)

// where a man is when he is away for more than a day, in words; '' when he is about
function awayOf(S, o) {
  if (!o) return '';
  if (o.war) {
    const w = S.wars.find(x => x.id === o.war), T = w && S._g.get(w.phase === 'march' ? w.def : w.att);
    return `в походе${T ? ` на «${T.name}»` : ''}`;
  }
  if (o.car) { const d = S._g.get(o.car.phase === 'go' ? o.car.to : o.car.from); return `с караваном${d ? ` ${o.car.phase === 'go' ? 'в' : 'из'} «${d.name}»` : ''}`; }
  if (o.scout) return 'в разведке новых земель'; // reads with «X нет дома: …» and «вы сами …» alike
  if (o.visit) { const d = S._g.get(o.visit.g); return o.visit.back ? 'в дороге домой' : `в гостях${d ? ` в «${d.name}»` : ''}`; } // 58-elder
  if (o.sea) return 'за морем'; // 58-sea
  if (o.pilgrim) return 'на богомолье';
  if (o.relocation) return 'в пути на новое место';
  if (o.escape) return 'в бегах';
  return '';
}
// can the hero a meet o today; where and how far
function meetOf(S, a, o) {
  if (!o || !S._a.has(o.id)) return { ok: false, why: 'этого человека уже нет' };
  const me = awayOf(S, a); if (me) return { ok: false, self: true, why: `вы сами ${me}` };
  const away = awayOf(S, o); if (away) return { ok: false, away, why: `${o.name} нет дома: ${away}` };
  const go = o.group && S._g.get(o.group);
  if (go && a.group === go.id) return { ok: true, here: true };
  const to = go && go.home ? go.home : { x: o.x, y: o.y };
  if (!reach(S, a.x, a.y, to.x, to.y)) return { ok: false, why: `к ${go && go.home ? `«${go.name}»` : nameCase(o, 'dative')} нет сухого пути` };
  const d = Math.hypot(to.x - a.x, to.y - a.y);
  return { ok: true, here: false, g: go ? go.id : null, d, km: Math.round(d * METRES_PER_UNIT / 100) / 10 };
}
// at dawn, before a request to a person goes out: null when it may go, a refusal, or the walk it takes
function meetGate(S, kind, o) {
  const k = MEET_CMD[kind], H = S.hero;
  if (!k || !H || H.dead) return null;
  const by = o.by != null ? o.by : o.from;
  if (by !== H.id || !S._a.has(o[k])) return null;
  const a = S._a.get(by), t = S._a.get(o[k]), m = meetOf(S, a, t), St = S.stats.meet || (S.stats.meet = { here: 0, walk: 0, away: 0, self: 0, noway: 0 });
  if (!m.ok) { St[m.away ? 'away' : m.self ? 'self' : 'noway']++; return { ok: false, why: m.why, away: m.away || null }; }
  if (m.here) St.here++;
  return { ok: true, walk: m.here ? 0 : m.d, a, t };
}
// the dawn queue runs a hero command through here: no visit, no request; a walk that came to something tires
// (a request refused for its own reason — not the right man, not the right time — is not a walk the hero made)
function meetRun(S, kind, o) {
  const gate = meetGate(S, kind, o);
  if (gate && !gate.ok) return gate;
  const past = gate && pastOf(S, gate.a, gate.t)[0]; // КМ11.2: he opens with what lies between you, before today's word
  const r = HERO_CMD[kind].run(S, o);
  if (gate && r.ok) {
    if (gate.walk) {
      S.stats.meet.walk++;
      gate.a.energy = Math.max(0.05, gate.a.energy - MEET_TIRE * Math.min(1, gate.walk / 1000) - 0.02);
      const go = S._g.get(gate.t.group), to = go && go.home ? go.home : gate.t;
      findAt(S, gate.a, gate.a.x, gate.a.y, to.x, to.y, 'walk'); // КМ11.3: what lies on the way
    }
    if (past) { r.past = past.said; r.pastK = past.k; }
    metRemember(S, kind, gate.a, gate.t, r);
  }
  return r;
}
// the person card: where to find him today
function visitView(S, id) {
  const H = S.hero, a = H && !H.dead && S._a.get(H.id), o = S._a.get(id);
  if (!a || !o || a === o) return null;
  const m = meetOf(S, a, o), go = o.group && S._g.get(o.group);
  return { ok: m.ok, why: m.why || '', away: m.away || null, self: !!m.self, here: !!m.here, camp: !!(go && !go.home), gname: go ? go.name : null, km: m.km || 0, job: o.job || null };
}
