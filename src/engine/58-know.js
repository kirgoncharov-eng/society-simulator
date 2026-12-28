/* ---------- КМ1.3: what the hero knows, and the register of rights ---------- */
// The world is whole (S); the player sees it through one person. S.hero exists only after a command (SIM.setHero), so a
// world without commands is the world as it was; every hook is behind S.hero or S.rights.
// The hero knows an event: one he took part in (self), one of his own community (home), one he saw nearby (saw), news
// of another community that reached him later (heard), a secret someone told him (told), his own deals (deal).
// Each entry keeps the day he learned it and how. Nothing is ever read from the world that he could not know:
// a secret is known only once its knowers include him, a quiet small deed elsewhere is never known.
const KNOW_SIGHT = 160;          // how far a person sees what happens (world units; a cell is 20)
const KNOW_WALK = 60;            // news walks so far a day between communities
const KNOW_HOW = { kin: 'рассказали в семье', self: 'сам участвовал', home: 'случилось в своей общине', saw: 'видел своими глазами', heard: 'дошли вести', told: 'рассказали', deal: 'его договор' };
function setHero(S, id, inherit) {
  const a = S._a.get(id);
  if (!a) return { ok: false, why: 'нет такого человека' };
  const H0 = S.hero;
  S.hero = { id, since: S.tick, last: S.evId || 0, ev: {}, far: [] };
  // КМ4: a child of the hero carries on what concerns the family
  if (inherit && H0 && (inherit === 'heir' || a.mother === H0.id || a.father === H0.id || (a.parents && a.parents.includes(H0.id)))) heroInherit(S, H0, S.hero);
  return { ok: true };
}
const knowsEv = (S, id) => !!(S.hero && S.hero.ev[id]);
// what concerns him himself (his deeds, his deals, a secret he was told) he keeps in his own memory; the rest fades with
// the chronicle. His memory is a copy: it never keeps an event in the world's archive, because the archive feeds the
// world's own decisions (precedents, legends), and a hero who only looks must not change the world.
const KNOW_KEEP = new Set(['self', 'told', 'deal', 'kin']);
// (a secret he was told is a page of its own, and takes its place in the budget of stops: 58-chronicler paceTell)
function heroLearn(S, H, id, t, how) {
  if (H.ev[id]) return;
  H.ev[id] = [t, how];
  if (KNOW_KEEP.has(how)) { const ev = eventById(S, id); if (how === 'told' && ev && ev.secret && H.decide) paceTell(S, id, false); if (ev) (H.mem || (H.mem = {}))[id] = { t: ev.t, type: ev.type, text: ev.text, why: ev.why || '', ...(ev.secret === 'confidence' && { private: true }) }; }
}
// a secret of his own doing: he is guilty of it, or it is his own word or evening told to nobody else. It is no news to him,
// and the page does not stop to say «вам рассказали»
const ownSecret = (ev, a) => (ev.guilty || []).includes(a.id) || ev.secret === 'confidence' && (ev.author === a.id || (ev.who || [])[0] === a.id);
// the end of every day: what the hero came to know today
function heroDay(S) {
  const H = S.hero, a = S._a.get(H.id);
  if (!a) { if (!H.dead) H.dead = S.tick; return; }
  const g = a.group && S._g.get(a.group);
  for (let id = H.last + 1; id <= (S.evId || 0); id++) {
    const ev = eventById(S, id); if (!ev) continue;
    if (ev.secret) { if (ev.know && ev.know.includes(a.id)) heroLearn(S, H, id, S.tick, ownSecret(ev, a) ? 'self' : 'told'); continue; }
    const how = heroSees(S, a, ev);
    if (H.decide && paceClaims(S, a, ev)) paceTell(S, id, /^(battle|ransom|exile)$/.test(ev.type));
    if (how) heroLearn(S, H, id, S.tick, how);
    else if (!ev.quiet && ev.x !== undefined) {
      // news of another community walks to him; a quiet small deed never does
      const from = g && g.home ? g.home : a;
      H.far.push([id, S.tick + 2 + Math.ceil(Math.hypot(ev.x - from.x, ev.y - from.y) / KNOW_WALK)]);
    }
  }
  H.last = S.evId || 0;
  // secrets he was told since: the gossip of the world added him to the knowers
  for (const id of S.secrets || []) { const ev = S.evArch && S.evArch[id]; if (ev && !H.ev[id] && ev.know.includes(a.id)) heroLearn(S, H, id, S.tick, 'told'); }
  // news that has walked far enough; news of an event the chronicle has already dropped never comes
  if (H.far.length) {
    const keep = [];
    for (const f of H.far) {
      if (f[1] > S.tick) { keep.push(f); continue; }
      if (eventById(S, f[0])) heroLearn(S, H, f[0], S.tick, 'heard');
    }
    H.far = keep;
  }
  findDay(S); // КМ11.3: a place is known once the hero has been there
  builtDay(S); // КМ11.4: what he ruled, and the villages as he saw them this year
  hgrDay(S); // «Голодная зима» (58-hungry): the bowl of the day, and who comes to the chief
  mutDay(S); // «Против вас» (58-mut): the rival's evenings and the day of the gathering
  elderDay(S); // «Старший на острове» (58-elder): walks to other chiefs, the rival's moves, the gathering
  unionDay(S); // КМ12.1: the treaty's shares, the store, who leaves
}
// ИВ1 «Вы в летописи»: the family moments the chronicle does not keep — a child born, a child dead, a husband, a wife
// or a grown child dead — written as a page of the hero's own memory, never into the world's archive (a hero who only
// looks must not change the world). «text» is about him, «you» is for him: the card the player reads the same day says «ваш
// сын», the page an heir turns over years later says whose. The ids are negative, so they never meet the world's event ids; the page reads
// them through the same memory as the events he took part in. Every hook is behind S.hero and draws no random number.
const LIFE_DIED = { sick: 'болезнь', death: 'старость', burnout: 'истощение и голод', war: 'бой', plague: 'мор', drown: 'река: утонул при переправе', lostAtSea: 'море: ушёл на лодке и не вернулся', killed: 'убийство', beast: 'зверь', frost: 'мороз: не вышел из метели' };
const LIFE_SOFT = new Set(['sea', 'grown', 'built', 'word', 'farewell', 'near', 'call', 'elder']); // told by a line, never by a stop (the page: 49-life LIFE_LINE)
function heroLife(S, type, text, o) {
  const H = S.hero; if (!H || H.dead) return;
  const id = H.lifeId = (H.lifeId || 0) - 1; if (!LIFE_SOFT.has(type) || o.back) paceTell(S, id, type === 'death'); // a line over the map stops nothing, and is not counted as if it had
  H.ev[id] = [S.tick, 'self'];
  const m = (H.mem || (H.mem = {}))[id] = Object.assign({ t: S.tick, type, text, why: '' }, o);
  for (const k in m) if (m[k] === undefined) delete m[k]; // a save keeps the same page
}
const lifeKids = (S, id) => (S.kids || []).filter(k => k.mo === id || k.fa === id).length + S.agents.filter(a => a.mother === id || a.father === id).length;
// a child is born to the hero (he or she is the mother or the father)
function heroLifeBirth(S, mo, fa, sex, k) {
  const H = S.hero, me = H && (mo.id === H.id ? mo : fa && fa.id === H.id ? fa : null); if (!me) return;
  const g = mo.group && S._g.get(mo.group), n = lifeKids(S, me.id); kidNamesDay(S);
  heroLife(S, 'birth', `У ${nameCase(me, 'genitive')} рождается ${sex === 'f' ? 'дочь' : 'сын'}${kidNm(k)}`, { who: [mo.id, fa && fa.id].filter(Boolean), gs: g ? [g.id] : undefined, x: mo.x, y: mo.y,
    why: sent([`мать — ${mo.name}${fa ? `, отец — ${fa.name}` : ''}`, g ? `${sex === 'f' ? 'родилась' : 'родился'} в «${g.name}»` : '', `детей у вас теперь ${n}`]), kid: sex, you: `У вас ${sex === 'f' ? 'родилась дочь' : 'родился сын'}`, born: k ? [k.t, k.mo] : undefined,
    youWhy: `${me === mo ? (fa ? `Отец, ${fa.name}, рассказывает об этом уже третьему соседу.` : 'Соседки принесли хлеб и советы.') : `${mo.name} спит, ребёнок кричит на всю деревню.`} ${n < 2 ? 'Это ваш первый ребёнок.' : `Детей у вас теперь ${['', '', 'двое', 'трое', 'четверо', 'пятеро', 'шестеро', 'семеро'][n] || n}.`}` });
}
// a child of the hero (or one he took in) dies before growing up; the reasons are the ones the world weighed that day
function heroLifeKid(S, k, mo, fa, age, g, hungry, help) {
  const H = S.hero, me = H && [mo, fa].find(p => p && p.id === H.id); if (!me) return;
  const own = k.mo0 === undefined, word = k.sex === 'f' ? (own ? 'дочь' : 'приёмная дочь') : (own ? 'сын' : 'приёмный сын');
  const why = [g && g.sick ? 'в деревне мор' : '', hungry ? 'в доме не хватило хлеба: кормить было нечем' : '', g && g.thirst ? 'в деревне нет воды' : '', g && (g.dirty || 0) > 0.3 ? 'вода в деревне грязная' : '',
    g && !g.home ? 'семья без своей деревни, в пути' : '', age < 1 ? 'первый год для младенца самый опасный' : age < 5 ? 'малые дети болеют часто' : '', help ? (help === KID_NOHELP ? help : `${help}, но не помогло`) : ''].filter(Boolean);
  heroLife(S, 'death', `Умирает ${kidNm(k) ? `${kidNm(k).trim()}, ` : ''}${word} ${nameCase(me, 'genitive')}${age < 1 ? ', младенцем' : `, ${yrs(Math.floor(age))}`}`, { who: [mo && mo.id, fa && fa.id].filter(Boolean), gs: g ? [g.id] : undefined, x: k.x, y: k.y,
    why: sent(why.length ? why : ['детская болезнь']), kid: k.sex, hungry: hungry || undefined,
    you: `${k.sex === 'f' ? 'Умерла ваша' : 'Умер ваш'} ${word}${kidNm(k)}${age < 1 ? `. ${k.sex === 'f' ? 'Ей' : 'Ему'} не было и года` : `, ${yrs(Math.floor(age))}`}` });
}
// the hero's husband, wife or grown child dies (called before the world forgets the dead)
function heroLifeDeath(S, a, why) {
  const H = S.hero; if (!H || H.dead || a.id === H.id) return;
  const me = S._a.get(H.id); if (!me) return;
  const spouse = me.spouse === a.id, child = a.mother === H.id || a.father === H.id; if (!spouse && !child) return byeDeath(S, me, a, why); // 58-farewell: a friend, a parent, a sworn brother
  const word = spouse ? (a.sex === 'f' ? 'жена' : 'муж') : (a.sex === 'f' ? 'дочь' : 'сын'), g = a.group && S._g.get(a.group);
  const cause = (LIFE_DIED[why] || 'болезнь').replace('утонул', fem(a, 'утонул', 'утонула')).replace('ушёл', fem(a, 'ушёл', 'ушла')).replace('не вернулся', fem(a, 'не вернулся', 'не вернулась'));
  heroLife(S, 'death', `Умирает ${a.name}, ${word} ${nameCase(me, 'genitive')}`, { who: [a.id], gs: g ? [g.id] : undefined, x: a.x, y: a.y, rel: spouse ? 'spouse' : 'child', you: `${fem(a, 'Умер ваш', 'Умерла ваша')} ${word} ${a.name}`,
    why: sent([`причина — ${cause}`, `${fem(a, 'ему', 'ей')} было ${yrs(Math.floor(a.age || 0))}`, !spouse && g && g.id !== me.group ? `${fem(a, 'жил', 'жила')} в «${g.name}»` : '']) });
}
function heroSees(S, a, ev) {
  if (ev.deal) { const d = dealById(S, ev.deal); if (d && dealParty(S, d, a.id)) return 'deal'; }
  if (ev.who && ev.who.includes(a.id)) return 'self';
  if (a.group && ev.gs && ev.gs.includes(a.group)) return 'home';
  if (ev.x !== undefined && Math.hypot(ev.x - a.x, ev.y - a.y) < KNOW_SIGHT) return 'saw';
  return null;
}
// for the page and the tools: what the hero knows, in words, newest first; ids are left out on purpose,
// so two worlds can be compared by what is known, not by how events were numbered
function heroKnowledge(S, n = 200) {
  const H = S.hero; if (!H) return [];
  const out = [];
  for (const id in H.ev) { const ev = eventById(S, +id) || (H.mem && H.mem[id]); if (!ev) continue; const k = H.ev[id]; out.push({ id: +id, learned: k[0], how: k[1], howWord: KNOW_HOW[k[1]], t: ev.t, type: ev.type, text: ev.text, why: ev.why || '' }); }
  out.sort((x, y) => y.learned - x.learned || y.t - x.t || (x.text < y.text ? -1 : 1));
  return out.slice(0, n);
}
/* ---------- the register of rights: who has a right to what, and the chronicle event it rests on ---------- */
// S.rights = [{ id, who, what, of, amount, since, basis, end, endEv }]. Its basis is never dropped while the right
// stands, even when everyone who saw it has died and the feed has long moved on (see archiveGC).
const RIGHT_WORD = { rent: 'плата зерном за вклад в мельницу', grind: 'право молоть на мельнице соседей',
  redeem: 'право выкупить заложенное', hold: 'держит в закладе', share: 'поле исполу', shore: 'право спускать лодки у чужого берега', lodge: 'постой', water: 'право брать воду из ключа Прежних', ward: 'взять детей под опеку' }; // КМ4: ward // КМ2, КМ3
function grantRight(S, who, what, of, basis, extra) {
  const R = S.rights || (S.rights = []);
  S.rightId = (S.rightId || 0) + 1;
  const r = Object.assign({ id: S.rightId, who, what, of, since: S.tick, basis: cite(S, basis) }, extra || {});
  R.push(r);
  return r;
}
const rightById = (S, id) => (S.rights || []).find(r => r.id === id) || null;
function endRight(S, r, endEv) { if (!r || r.end !== undefined) return; r.end = S.tick; if (endEv) r.endEv = cite(S, endEv); }
function passRight(S, r, heir) { if (!r) return; (r.was || (r.was = [])).push([r.who, S.tick]); r.who = heir; }
// a person's rights; with { group } a village's (КМ1.6: the right to grind at a neighbour's mill)
function rightsOf(S, id, all) {
  const gid = id && typeof id === 'object' ? id.group : null;
  return (S.rights || []).filter(r => (gid != null ? r.group === gid : r.who === id) && (all || r.end === undefined)).map(r => {
    const g = S._g.get(r.of), b = eventById(S, r.basis);
    return { ...r, word: RIGHT_WORD[r.what] || r.what, ofName: g ? g.name : null, basisText: b ? b.text : null, basisT: b ? b.t : null };
  });
}
