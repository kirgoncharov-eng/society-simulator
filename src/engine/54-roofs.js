/* ---------- Ж2: what a house is roofed with ---------- */
// An early medieval roof is laid with what is at hand and what the family can afford. Straw comes from the village's own
// fields; a dugout and a yard with no straw are covered with turf. Riven shingles (дранка) and sawn boards (тёс) need
// straight timber from mature forest the village may fell, or a stock of it, and the labour to split and hew it, so they
// are for the well-off: shingles for a yard half again as rich as the middle one, boards for the ruler, the hall and the
// very rich (Hamerow 2002; Zimmermann 1998 on roof materials of early medieval long houses; Rybakov on Novgorod yards).
// A thatch is re-laid about once a generation: the roof is laid anew when the house is mended, rebuilt or put back up
// after a fire, and then the family's wealth and the forest decide again — a richer family covers its house with boards,
// a village that has felled its forest goes back to straw, a house burnt in a raid is covered quickly with straw or turf.
// The roof is a record of the house and of the village's means; it changes nothing else in the world.
const ROOF = Object.freeze({ turf: 'дёрн', thatch: 'солома', shingle: 'дранка', plank: 'тёс' });
const ROOF_RANK = { turf: 0, thatch: 1, shingle: 2, plank: 3 };
const ROOF_LOG = 6;
const ROOF_TIMBER_REACH = 170; // how far the village goes for roof timber, the same reach as for building timber
function roofStats(S) { return S.stats.roof || (S.stats.roof = { laid: 0, relaid: 0, up: 0, down: 0, fire: 0, noTimber: 0 }); }
// straight timber within reach that the village may fell, or a stock of it in the village
function roofTimber(S, g) { return (g.wood || 0) >= 8 || (!!g.home && matureNear(S, g, ROOF_TIMBER_REACH) > 0); }
// what this family would cover its house with now, and why
function roofFor(S, g, h, ms, mid, hurry) {
  const straw = g.fields.length > 0;
  const soft = straw ? 'thatch' : 'turf';
  if (h.kind === 'hut') return { roof: 'turf', why: 'hut' };
  if (h.earth) return { roof: soft, why: straw ? 'earth' : 'noStraw' };
  if (hurry) return { roof: soft, why: 'fire' };
  const wr = ms.length ? hhWealth(ms) / Math.max(1, mid) : 1;
  const ruler = ms.some(m => m.id === g.leader) || h.kind === 'hall';
  const want = ruler || wr >= 3 ? 'plank' : wr >= 1.3 ? 'shingle' : soft;
  if (want === soft) return { roof: soft, why: straw ? 'means' : 'noStraw' };
  if (!roofTimber(S, g)) return { roof: soft, why: 'noTimber' };
  return { roof: want, why: ruler ? 'ruler' : 'wealth' };
}
// lay the roof: when (t), with what, why, and on which occasion (start, build, rebuild, mend, repair)
function layRoof(S, g, h, ms, mid, at, hurry) {
  const R = roofStats(S), was = h.roof, { roof, why } = roofFor(S, g, h, ms, mid, hurry);
  h.roof = roof; h.roofT = S.tick;
  const rec = [S.tick, roof, at, why], L = h.roofs || (h.roofs = []);
  L.push(rec); if (L.length > ROOF_LOG) L.splice(0, L.length - ROOF_LOG);
  if (!was) R.laid++; else R.relaid++;
  if (was && ROOF_RANK[roof] > ROOF_RANK[was]) R.up++;
  if (was && ROOF_RANK[roof] < ROOF_RANK[was]) R.down++;
  if (why === 'fire') R.fire++;
  if (why === 'noTimber') R.noTimber++;
}
// the family that lives in the house, for a roof laid outside the monthly look over the yards
function roofFamily(S, g, h) {
  const fam = familiesOf(S, g), mid = midWealth(fam);
  for (const [, ms] of fam) if (h.owner && ms.some(m => m.id === h.owner)) return { ms, mid };
  return { ms: [], mid };
}
// for the observer: the roof now and how it was laid before
const ROOF_WHY = {
  hut: 'землянку кроют дёрном', earth: 'мазанку кроют соломой', noStraw: 'своих полей нет, соломы взять негде',
  fire: 'после пожара кроют наспех', means: 'на дранку и тёс достатка нет', noTimber: 'строевого леса рядом не осталось',
  ruler: 'двор правителя кроют тёсом', wealth: 'двор богат, кроют деревом'
};
const ROOF_AT = { start: 'крыша', build: 'новый дом', rebuild: 'новый дом на старом дворе', mend: 'перекрыли крышу', repair: 'дом подняли из руин' };
function roofView(h) {
  if (!h || !h.roof) return null;
  return {
    kind: h.roof, word: ROOF[h.roof], since: h.roofT,
    history: (h.roofs || []).map(([t, roof, at, why]) => ({ t, kind: roof, word: ROOF[roof], at, atWord: ROOF_AT[at] || '', why, whyWord: ROOF_WHY[why] || '' }))
  };
}
