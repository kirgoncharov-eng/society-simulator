/* Ш3. A fact has witnesses. A report has a chain of tellers and may be wrong (57-rumor).
   Neither the first report nor its repetition is proof. Only an explicit confidence gives the fact.
   56-secrets owns the earlier, separate affair/theft evidence and its internal knows(ev, a). */
const factById = (S, id) => (S.secretsP || []).find(f => f.id === id);
const knowsFact = (S, who, id) => !!factById(S, id)?.knows.includes(who);
function secretOf(S, id) {
  return (S.secretsP || []).filter(f => f.knows.includes(id)).map(f => ({
    id: f.id, k: f.k, about: f.about, since: f.since, knows: f.knows.slice(), text: f.text,
    x: f.x, y: f.y, g: f.g, ev: f.ev, rumor: f.rumor
  }));
}
// For story authors only. The origin is an actual event, never text supplied by a player command.
function secretMake(S, spec) {
  const e = eventById(S, spec.ev), a = S._a.get(spec.about);
  if (!e || !a || typeof spec.k !== 'string' || !spec.k || typeof spec.text !== 'string' || !spec.text || !Array.isArray(spec.knows) || !spec.knows.length ||
      !spec.knows.every(id => S._a.has(id)) || (spec.versions && (!Array.isArray(spec.versions) || !spec.versions.every(v => typeof v === 'string' && v)))) return null;
  const facts = S.secretsP || (S.secretsP = []);
  const old = facts.find(f => f.ev === e.id && f.k === spec.k);
  if (old) return old.id;
  const f = { id: facts.length + 1, k: spec.k, about: a.id, since: S.tick, knows: [...new Set(spec.knows)],
    text: spec.text, x: e.x ?? a.x, y: e.y ?? a.y, g: a.group || null, ev: cite(S, e.id), trail: [] };
  f.initial = f.knows.length; facts.push(f);
  f.rumor = rumorStart(S, f, spec.versions || []);
  return f.id;
}
// A grain promise exchanged in private. What spreads is the original promise, even after partial payment.
function grainConfidence(S, o, a, b) {
  const text = a.name + ' ' + fem(a, 'обещал', 'обещала') + ' ' + nameCase(b, 'dative') + ' ' + fmtM(o.what.v) + ' зерна';
  o.secretId = secretMake(S, { k: 'grain', ev: o.ev, about: b.id, knows: [a.id, b.id], text,
    versions: [a.name + ' ' + fem(a, 'обещал', 'обещала') + ' семье ' + nameCase(b, 'genitive') + ' половину урожая',
      'за хлеб ' + nameCase(a, 'genitive') + ' весь двор ' + nameCase(b, 'genitive') + ' теперь в кабале'] });
}
// A personal visit must be possible. NPC gossip has the stricter, local rule in rumorMonth.
function confidenceCheck(S, from, to) {
  const a = S._a.get(from), b = S._a.get(to);
  if (!a || !b) return 'одного из собеседников уже нет';
  if (a === b) return 'нужен другой собеседник';
  const m = meetOf(S, a, b);
  return m.ok ? '' : m.why;
}
function silenceOath(S, by, id) {
  return (S.oaths || []).find(o => o.by === by && o.k === 'silence' && o.st === 'open' && o.what.secret === id);
}
function canSeal(S, by, to, id) {
  if (!knowsFact(S, by, id)) return 'вы не знаете этой тайны';
  if (!knowsFact(S, to, id)) return 'собеседник не знает этой тайны';
  if ((S.oaths || []).some(o => o.k === 'silence' && o.by === by && o.what.secret === id)) return 'вы уже давали слово молчать об этом';
  if ((S.oaths || []).filter(o => o.by === by && o.st === 'open').length >= OATH_MAX) return 'слишком много слов в силе';
  return confidenceCheck(S, by, to);
}
// Called only AFTER a new listener learned something. A broken promise never exposes its contents to the village.
function silenceBreach(S, f, from, to, ev) {
  const o = silenceOath(S, from, f.id);
  if (!o || o.to === to) return;
  o.disclosure = ev;
  oathEnd(S, o, 'broken', 'тайна перешла из уст в уста');
}
function reveal(S, secretId, to, how) {
  const f = factById(S, secretId), from = how?.from;
  if (!f || !f.knows.includes(from)) return { ok: false, why: 'рассказчик не знает этой тайны' };
  const why = confidenceCheck(S, from, to);
  if (why) return { ok: false, why };
  if (f.knows.includes(to)) return { ok: false, why: 'собеседник уже знает правду' };
  const a = S._a.get(from), b = S._a.get(to);
  const prev = f.trail.find(x => x.to === from)?.ev || f.ev;
  const ev = confidenceNote(S, a, b, 'доверяет тайну', prev);
  f.knows.push(to);
  f.trail.push({ from, to, t: S.tick, ev });
  silenceBreach(S, f, from, to, ev);
  return { ok: true, ev };
}
function confidenceNote(S, a, b, what, prev) {
  const g = S._g.get(b.group), p = g?.home || b;
  return note(S, 'secret', a.name + ' ' + what + ' ' + nameCase(b, 'dative'), p.x, p.y, g?.hue || 0,
    { secret: 'confidence', know: [a.id, b.id], who: [a.id, b.id], causes: [prev] }).id;
}
function confidenceCmd(S, o, rumor) {
  const a = S._a.get(o.by);
  if (!a || !deciding(S, a)) return { ok: false, why: 'говорить можно лишь за себя' };
  return rumor ? tell(S, a.id, o.to, o.id) : reveal(S, o.id, o.to, { from: a.id });
}
// Unlike secretOf (for scene predicates), this view never names other witnesses or a hidden source.
function heroSecrets(S) {
  const id = S.hero?.id;
  if (!S._a.has(id)) return [];
  return (S.secretsP || []).filter(f => f.knows.includes(id)).map(f => {
    const x = f.trail.find(t => t.to === id), o = silenceOath(S, id, f.id);
    return { id: f.id, k: f.k, text: f.text, about: f.about, x: f.x, y: f.y, g: f.g,
      since: x?.t ?? f.since, from: x?.from ?? null, fromName: x ? nameOf(S, x.from) : null,
      silence: o?.id ?? null, due: o?.due ?? null, rumor: f.rumor };
  });
}
function confidenceRefs(S, keep) {
  for (const f of S.secretsP) {
    keep.add(f.ev);
    for (const t of f.trail) keep.add(t.ev);
  }
  for (const r of S.rumors) for (const h of r.heard) keep.add(h.ev);
  for (const o of S.oaths || []) if (o.k === 'silence') {
    keep.add(o.ev);
    if (o.endEv) keep.add(o.endEv);
  }
}

// The first playable confidence. Only a real unobserved promise, with a third person at home.
// No forced vow on timeout. The villager at the door does not learn anything unless invited.
function confidenceWitness(S, a, b, f) {
  const g = S._g.get(a.group);
  if (!g?.home || !b || a.group !== b.group || awayOf(S, a) || awayOf(S, b)) return null;
  return g.members.map(id => S._a.get(id)).find(p => p && p !== a && p !== b &&
    p.age >= 16 && !awayOf(S, p) && !f.knows.includes(p.id));
}
sceneAdd({
  key: 'confidence.sack', private: true, who: 'neighbor', near: ['neighbor', 'visitor'],
  when(S, a) {
    if (!S.secretsP || S.scenes?.mem['confidence.sack']) return null;
    for (const o of S.oaths || []) {
      if (o.by !== a.id || !o.secretId || o.st !== 'open' || o.due - S.tick < 24 || S.tick - o.t > 7) continue;
      const f = factById(S, o.secretId), b = S._a.get(o.to);
      if (!f || f.knows.length !== 2 || rumorById(S, f.rumor).heard.length || canSeal(S, a.id, o.to, f.id)) continue;
      const visitor = confidenceWitness(S, a, b, f);
      if (visitor) return { oath: o.id, secret: f.id, ev: f.ev, neighbor: b.id, visitor: visitor.id, grain: fmtM(o.what.v) };
    }
    return null;
  },
  roles: { neighbor: (S, c) => c.neighbor, visitor: (S, c) => c.visitor },
  need(S, c, sc, a) {
    const o = oathById(S, c.oath);
    if (a.group !== sc.g || o?.by !== a.id || o.st !== 'open' || o.to !== c.neighbor) return 'разговор о зерне уже позади';
    if (canSeal(S, a.id, c.neighbor, c.secret) || awayOf(S, S._a.get(c.visitor)) ||
        factById(S, c.secret).knows.length !== 2 || rumorById(S, factById(S, c.secret).rumor).heard.length) return 'с глазу на глаз поговорить уже нельзя';
    return '';
  },
  title: 'Только не при людях',
  why: ['Вы обещали {neighbor.dat} {=grain} зерна. Сегодня {neighbor} у вашей двери с пустым мешком.',
    '«Пообещай, что месяц никому ни слова. Дома думают, я ещё могу их прокормить».',
    'Снаружи стучит {visitor}.'],
  opts: [
    { id: 'a', label: '«Месяц буду нем как рыба»', then: 'Дадите второе слово. Выдать тайну теперь значит нажить врага.',
      do: [['silence', 'neighbor', '=secret', 30], ['mem', 'confidence.sack', 1]],
      say: 'Вы дали слово молчать. За дверью перестали стучать.' },
    { id: 'b', label: 'Впустить {visitor.acc} и рассказать об уговоре', then: 'У разговора появится свидетель. {neighbor} запомнит, как вы обошлись с просьбой.',
      do: [['reveal', 'hero', 'visitor', '=secret'], ['trust', 'neighbor', 'hero', -0.12], ['mem', 'confidence.sack', 1]],
      say: '{visitor} теперь знает об уговоре. {neighbor} сворачивает мешок и уходит.' },
    { id: 'c', label: '«Речь шла о зерне. Больше ничего»', then: 'Новых обещаний не даёте. Гость за дверью ничего не узнает.',
      do: [['mem', 'confidence.sack', 1]], say: 'Разошлись без нового уговора.' }
  ], def: 'c'
});

// The cost of keeping quiet. A listener may ask about an accurate report too.
// Correcting it is a real disclosure. Defiance is a real refusal; silence never speaks for the player.
function rumorQuestion(S, c, a) {
  const f = factById(S, c.secret), b = S._a.get(c.listener);
  return b && f && b.group === a.group && !awayOf(S, a) && !awayOf(S, b) &&
    knowsFact(S, a.id, f.id) && !f.knows.includes(b.id) && !!silenceOath(S, a.id, f.id);
}
sceneAdd({
  key: 'confidence.price', private: true, who: 'listener', near: ['listener'],
  when(S, a) {
    if (!S.rumors || S.scenes?.mem['confidence.price']) return null;
    for (const o of S.oaths || []) {
      if (o.k !== 'silence' || o.st !== 'open' || o.by !== a.id || o.due - S.tick < 5) continue;
      const f = factById(S, o.what.secret);
      if (!f || f.k !== 'grain') continue;
      const r = rumorById(S, f.rumor);
      for (const h of r.heard) {
        if (h.hushed != null || S.tick - h.t > 30) continue;
        const c = { secret: f.id, listener: h.to, rumor: r.id, ev: h.ev, words: r.versions[h.version], truth: f.text };
        if (rumorQuestion(S, c, a)) return c;
      }
    }
    return null;
  },
  roles: { listener: (S, c) => c.listener },
  need: (S, c, sc, a) => a.group === sc.g && rumorQuestion(S, c, a) ? '' : 'разговор потерял смысл',
  title: 'Деревня уже всё посчитала',
  why: ['{listener} останавливает вас у дороги. «Говорят, {=words}. Так ли?»',
    'Вы знаете, как было на самом деле. И дали слово молчать.'],
  opts: [
    { id: 'a', label: 'Рассказать, как было', then: 'Правда выйдет наружу. Вы нарушите слово. Уговор был такой — {=truth}.',
      do: [['reveal', 'hero', 'listener', '=secret'], ['mem', 'confidence.price', 1]],
      say: 'Вы называете точную меру. {listener} кивает. А ведь вы обещали молчать.' },
    { id: 'b', label: '«Ещё раз услышу — буду знать, чей язык»', then: '{listener} перестанет разносить эту весть, но затаит обиду. Других это не остановит.',
      do: [['hush', 'listener', '=rumor'], ['trust', 'listener', 'hero', -0.08], ['mem', 'confidence.price', 1]],
      say: '{listener} уходит. В спину вам летит «Больше ты от меня ни слова не услышишь».' },
    { id: 'c', label: 'Промолчать', then: 'Слово останется в силе. Весть может пойти дальше.',
      do: [['mem', 'confidence.price', 1]], say: 'Вы проходите мимо. Своя версия у деревни уже есть.' }
  ], def: 'c'
});
