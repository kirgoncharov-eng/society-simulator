/* ---------- Б6: captives and the pit — taken in a raid, ransomed by their kin, or kept as thralls ---------- */
// An early medieval raid took people as well as grain and cattle (Hall 2007 on Viking-age slaving; Wyatt 2009, «Slaves
// and Warriors in Medieval Britain and Ireland»). The winners lead away a few of the young; they are kept in a pit or a
// locked pen until their kin pay a ransom. Those not ransomed within a year become thralls of the captors' village: they
// work, have no say and cannot rule; a thrall may be freed by a kindly master or after long years, or run away home.
Object.assign(BUILD_KINDS, {
  pit: { fp: [4, 4], wood: 0, stone: 0, need: 0, life: 40, word: 'яма для пленных', owners: ['community'], place: ['center'] }
});
const RANSOM = 5, THRALL_FREE = 10;
function capStats(S) { return S.stats.captives || (S.stats.captives = { taken: 0, ransomed: 0, ransomPaid: 0, thralls: 0, freed: 0, escaped: 0, pits: 0 }); }
const unfree = a => !!(a && (a.captive || a.thrall));
// after a won battle (from battle): the raiders lead away one or two of the young
function takeCaptives(S, A, B, rout, ev) {
  if (A.monastery || rnd(S) > (rout ? 0.5 : 0.2)) return;
  const pool = B.members.map(id => S._a.get(id)).filter(m => m && m.id !== B.leader && m.age >= 12 && m.age < 35 && !m.war && !m.vow && !unfree(m) && Math.hypot(m.x - B.home.x, m.y - B.home.y) < 200);
  const k = Math.min(pool.length, rout ? 2 : 1); if (!k) return;
  const C = capStats(S), took = [];
  const smith = smithFirst(S, pool); if (smith) took.push(smith); // Б4б: the smith is taken first
  for (let i = took.length; i < k; i++) { const m = pool.splice(Math.floor(rnd(S) * pool.length), 1)[0]; took.push(m); }
  if (!(A.builds || []).some(b => b.kind === 'pit' && b.state !== 'ruin')) { const p = placeBy(S, A, 'pit'); if (p) { addBuilding(S, A, p); C.pits++; } } // Ф4: the pit is dug where the ground is free
  const cev = log(S, 'battle', `Воины «${A.name}» уводят в плен ${took.map(m => nameCase(m, 'accusative')).join(' и ')} из «${B.name}»`, B.home.x, B.home.y, A.hue, { why: sent(['пленных держат в яме, пока родня не выкупит', 'кого не выкупят за год, тот станет рабом']), who: took.map(m => m.id), gs: [A.id, B.id], causes: ev ? [ev] : undefined }).id;
  for (const m of took) {
    join(S, m, A, A.leader); m.captive = { from: B.id, fromName: B.name, by: A.id, t: S.tick, ev: cev }; C.taken++;
    bio(S, m, 'battle', `Уведён${fem(m, '', 'а')} в плен в «${A.name}»`, cev);
  }
  const k2 = key(A.id, B.id); S.hostility[k2] = clamp((S.hostility[k2] || 0) + 0.15, 0, 2);
}
// the month of a village that holds captives and thralls: ransom, escape, thraldom, freedom
function captivesMonth(S, g) {
  if (!g.home || g.dead) return;
  const C = capStats(S), L = S._a.get(g.leader), yearly = S.tick % 360 < 30;
  for (const id of g.members.slice()) {
    const a = S._a.get(id); if (!a) continue;
    if (a.captive) {
      const cp = a.captive, B = S._g.get(cp.from), home = B && !B.dead && B.home ? B : null;
      a.status = Math.min(a.status, 0.2);
      // the kin pay the ransom: grain from the village's store
      const kin = home && home.members.some(x => { const k = S._a.get(x); return k && (k.id === a.father || k.id === a.mother || k.id === a.spouse || k.father === a.id || k.mother === a.id); });
      if (home && home.treasury >= RANSOM * 2 && rnd(S) < (kin ? 0.2 : 0.06)) {
        home.treasury -= RANSOM; g.treasury += RANSOM * 0.5; if (L) L.wealth += RANSOM * 0.5; C.ransomed++; C.ransomPaid += RANSOM;
        delete a.captive; join(S, a, home, home.leader);
        const k = key(g.id, home.id); if (S.hostility[k]) S.hostility[k] *= 0.85;
        const ev = note(S, 'law', `«${home.name}» выкупает из плена ${nameCase(a, 'accusative')}`, g.home.x, g.home.y, home.hue, { why: sent([`за ${RANSOM} ${pl(RANSOM, 'меру', 'меры', 'мер')} зерна`, kin ? 'родня собрала выкуп' : 'деревня выкупает своих', 'вражда немного остывает']), who: [a.id], gs: [g.id, home.id], causes: cp.ev ? [cp.ev] : undefined });
        bio(S, a, 'move', `Выкуплен${fem(a, '', 'а')} из плена и возвращается в «${home.name}»`, ev.id);
        continue;
      }
      if (home && rnd(S) < 0.01) { C.escaped++; delete a.captive; join(S, a, home, home.leader); bio(S, a, 'move', `Бежит из плена домой в «${home.name}»`); note(S, 'law', `${a.name} бежит из плена в «${g.name}» домой`, a.x, a.y, home.hue, { who: [a.id], gs: [g.id, home.id] }); continue; }
      // a year without ransom: a thrall
      if (S.tick - cp.t >= 360) {
        a.thrall = { by: g.id, from: cp.from, fromName: cp.fromName, t: S.tick }; delete a.captive; C.thralls++;
        const ev = note(S, 'law', `${a.name} из «${cp.fromName}» остаётся в «${g.name}» рабом`, g.home.x, g.home.y, g.hue, { why: sent(['за год никто не выкупил', 'теперь работает на чужих и голоса не имеет']), who: [a.id], gs: [g.id], causes: cp.ev ? [cp.ev] : undefined });
        bio(S, a, 'law', `Никто не выкупил: ${fem(a, 'становится рабом', 'становится рабыней')} в «${g.name}»`, ev.id);
      }
      continue;
    }
    if (!a.thrall) continue;
    a.status = Math.min(a.status, 0.3);
    if (!yearly) continue;
    const th = a.thrall, B = S._g.get(th.from), home = B && !B.dead && B.home ? B : null;
    // freed: by a kindly ruler, or after long years in the village
    if ((L && L.coop > 0.6 && rnd(S) < 0.1) || S.tick - th.t > 360 * THRALL_FREE) {
      delete a.thrall; C.freed++;
      const ev = note(S, 'law', `${L ? `${L.name} ${fem(L, 'отпускает', 'отпускает')}` : `«${g.name}» отпускает`} на волю ${nameCase(a, 'accusative')}`, a.x, a.y, g.hue, { why: S.tick - th.t > 360 * THRALL_FREE ? `${a.name} прожил${fem(a, '', 'а')} в «${g.name}» ${THRALL_FREE} лет и стал${fem(a, '', 'а')} своим` : `${L ? L.name : 'вождь'} ${fem(L || a, 'добр', 'добра')} к людям`, who: [a.id], gs: [g.id] });
      bio(S, a, 'law', `Отпущен${fem(a, '', 'а')} на волю в «${g.name}»`, ev.id); continue;
    }
    // a thrall without a family here may run home
    if (home && !a.spouse && Math.hypot(home.home.x - g.home.x, home.home.y - g.home.y) < 500 && rnd(S) < 0.05) {
      C.escaped++; delete a.thrall; join(S, a, home, home.leader); bio(S, a, 'move', `Бежит из рабства домой в «${home.name}»`);
      note(S, 'law', `${a.name} бежит из рабства в «${g.name}» домой в «${home.name}»`, a.x, a.y, home.hue, { who: [a.id], gs: [g.id, home.id] });
    }
  }
}
// for the observer
function captivesView(S, g) {
  if (!g) return null;
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean);
  return { pit: (g.builds || []).some(b => b.kind === 'pit' && b.state !== 'ruin'), captives: mem.filter(a => a.captive).map(a => ({ id: a.id, name: a.name, from: a.captive.fromName, since: a.captive.t })), thralls: mem.filter(a => a.thrall).map(a => ({ id: a.id, name: a.name, from: a.thrall.fromName, since: a.thrall.t })) };
}
