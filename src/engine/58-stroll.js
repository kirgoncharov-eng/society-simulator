/* ---------- «Выйти в деревню»: a word, a hand, a request and a quarrel on the spot ---------- */
// The hero walks among his people (49-stroll shows it) and deals with whoever he has come up to. Nothing waits for the
// dawn here: a word is a word. Every act takes minutes of this very day, so the day ends the walk, not a counter.
// - What a person says is what he has on his mind (58-voice): about hunger, a grave, the chief, a foe. The hero answers
//   to that, and the answer has its price: to agree about the chief pleases one and may reach the other.
// - Whether he gives, makes peace or takes offence follows from what he is and how he stands to the hero.
// - Those who stand near see it: help makes a name, a quarrel splits the onlookers by whom they hold with.
// The same person can not be won by talk alone: a second talk within two weeks changes nothing.
// Only the hero's own commands come here; the dice are the drama's (dramaRoll). A world without a hero is unchanged.
const STROLL_MIN = { talk: 10, reply: 15, help: 90, ask: 10, spat: 10, peace: 25 };
const STROLL_COOL = { talk: 12, help: 8, ask: 45, peace: 20 };
const STROLL_END = 1320;  // ten in the evening: everybody is indoors
const STROLL_KEEP = 60;   // he remembers his last walks with this many people
const STROLL_SEEN = 8;    // this many onlookers at most
const STROLL_HELP = { farm: 'Поработать вместе в поле', fish: 'Помочь с сетями', herd: 'Помочь со скотиной', hay: 'Помочь с сеном', wood: 'Порубить лес вместе',
  water: 'Помочь носить воду', gather: 'Пособирать вместе', build: 'Помочь на стройке', stone: 'Помочь с камнем', craft: 'Помочь в ремесле', trade: 'Помочь с товаром',
  guard: 'Постоять вместе в дозоре', pray: 'Помочь у святилища', lead: 'Пройти вместе по дворам', home: 'Помочь по двору' };

// the hero whom the player leads; on the very first day his choice to decide himself still waits for the dawn
const strollSelf = S => heroDeciding(S) || (S.hero && !S.hero.dead && (S.dayIntents || []).some(d => d.kind === 'decide' && d.status === 'draft' && d.args.on) ? S._a.get(S.hero.id) || null : null);
const strollOf = S => (S.hero.stroll && S.hero.stroll.day === S.tick ? S.hero.stroll : null);
const strollMet = (S, id) => (S.hero.stroll && S.hero.stroll.met[id]) || {};
const strollAgo = (S, id, k) => { const t = strollMet(S, id)[k]; return t === undefined ? Infinity : S.tick - t; };
// may he go out now
function strollCan(S) {
  const a = strollSelf(S); if (!a) return { ok: false, why: 'сначала войдите в жизнь героя' };
  const g = a.group && S._g.get(a.group), away = awayOf(S, a);
  if (tableOn(S)) return { ok: false, why: 'сейчас решается судьба зимы' };
  if (away) return { ok: false, why: `вы сами ${away}` };
  if (!g || g.dead || g.members.length < 2) return { ok: false, why: 'рядом никого нет' };
  const T = strollOf(S); if (T && T.min >= STROLL_END - 30) return { ok: false, why: 'сегодня все уже разошлись по домам' };
  return { ok: true, why: '', from: T ? T.min : 0, end: STROLL_END };
}
// can he speak with this person now
function strollWith(S, a, m) {
  if (!m || m === a || m.group !== a.group || m.age < 14) return 'с этим человеком сейчас не поговорить';
  const away = awayOf(S, m); return away ? `${m.name} ${away}` : '';
}
const strollFoe = (a, m) => { const b = bondOf(m, a); return !!(b && BOND_W[b[0]] < 0 && b[2] > 0.12) || (m.trust[a.id] || 0) < -0.15; };
const strollGrown = (a, m) => a.age >= 18 && m.age >= 18;

/* --- how he meets the hero --- */
function strollHail(S, a, m) {
  const fa = (x, y) => fem(a, x, y), fm = (x, y) => fem(m, x, y), pick = (l, k = 0) => voicePick(m, S, l, 40 + k), v = m.trust[a.id] || 0, b = bondOf(m, a), n = a.name;
  const M = strollMet(S, m.id), g = S._g.get(m.group), chief = g && g.leader === a.id;
  if (M.spat !== undefined && S.tick - M.spat < 60 && (M.peace === undefined || M.peace < M.spat)) return { tone: 'bad', text: pick([`Опять ты? Мне с тобой говорить не о чем.`, `Ещё не всё ${fa('высказал', 'высказала')}?`]) };
  if (m.spouse === a.id && !(b && BOND_W[b[0]] < 0)) return { tone: 'good', text: pick([`А вот и ты. Устал${fa('', 'а')}, поди?`, 'Побудь со мной, дела подождут.', `Я тебя издалека ${fm('узнал', 'узнала')}.`]) };
  if (a.mother === m.id || a.father === m.id) return { tone: 'good', text: pick(['Дитя моё, поди сюда, дай погляжу.', `${n}, не забываешь ${fm('отца', 'мать')} — и то радость.`]) };
  if (m.mother === a.id || m.father === a.id) return { tone: 'good', text: v < -0.1 ? `${fa('Отец', 'Мать')}. Ну, говори.` : pick([`${fa('Отец', 'Матушка')}! Ты ко мне?`, `Здравствуй, ${fa('отец', 'матушка')}.`]) };
  const past = pastOf(S, a, m)[0];
  if (past && (past.tone === 'cold' || past.tone === 'due' || past.k === 'help' || past.k === 'favor')) return { tone: past.tone === 'cold' ? 'bad' : past.tone === 'warm' ? 'good' : '', text: past.said };
  if (M.help !== undefined && S.tick - M.help < 90) return { tone: 'good', text: pick([`А, ${n}! Славно мы тогда потрудились.`, 'Вот кто работы не боится! Здравствуй.']) };
  if (b && b[0] === 'love' && strollGrown(a, m)) return { tone: 'good', text: pick([`${n}… Я как раз о тебе ${fm('думал', 'думала')}.`, 'Ой. Здравствуй. А я тут… работаю.']) };
  if (b && b[2] > 0.2 && BOND_W[b[0]] < 0) return { tone: 'bad', text: pick(['Чего тебе?', 'Иди своей дорогой.', `Говори, раз ${fa('пришёл', 'пришла')}. Только коротко.`]) };
  if (b && b[2] > 0.2 && b[0] !== 'love') return { tone: 'good', text: pick([`${n}! Тебе я всегда рад${fm('', 'а')}.`, `Здорово, ${n}! Постоим, поговорим?`]) };
  if (chief) return (m.res || 0) > 0.4 ? { tone: 'bad', text: pick(['Явилась власть. Ну, слушаю.', `Вождь пришёл. По делу или поглядеть, как мы живём?`]) } : { tone: v > 0.15 ? 'good' : '', text: pick(['Здравствуй, вождь. Хорошо, что сам ходишь по людям.', 'Доброго дня, вождь.', 'Вождь! А мы тут трудимся.']).replace('сам ходишь', `${fa('сам', 'сама')} ходишь`) };
  if (v > 0.3) return { tone: 'good', text: pick([`Здравствуй, ${n}!`, `А, ${n}! Как ты?`, `Доброго дня, ${n}. Рад${fm('', 'а')} видеть.`]) };
  if (v < -0.1) return { tone: 'bad', text: pick(['Чего надо?', `А, это ты.`, 'Некогда мне.']) };
  return { tone: '', text: pick(['День добрый.', `Здравствуй, ${n}.`, 'Здравствуй. Случилось что?', 'Мир тебе.']) };
}

/* --- what is on his mind --- */
// The matters of 58-voice, said to the hero's face: a matter about the hero himself is not told as if he were not there.
// used: how many times each matter has already been heard on this walk — nine people do not say one thing.
function strollMind(S, a, m, used) {
  const f = (x, y) => fem(m, x, y), g = S._g.get(m.group), chief = g && g.leader === a.id, out = [], own = [a.name, ...['genitive', 'dative', 'accusative', 'instrumental', 'prepositional'].map(k => nameCase(a, k))];
  for (const c of voiceConcerns(S, m)) {
    if (out.some(x => x.topic === c.topic)) continue;
    if (c.topic === 'leader' && chief) continue;
    if (c.topic === 'leader' && /интриги/.test(c.why) && (m.trust[a.id] || 0) < 0.2) continue; // he does not tell a stranger that he plots
    if (own.some(w => c.text.includes(w))) continue; // of the hero himself he does not speak to him by name; what lies between them opens the meeting (strollHail)
    out.push(c);
  }
  strollSmall(S, a, m, g, out);
  const b = bondOf(m, a);
  if (b && b[0] === 'love' && strollGrown(a, m) && m.spouse !== a.id) out.push({ score: 86, topic: 'fond', text: `Ничего у меня не случилось. Просто… хорошо, что ты ${fem(a, 'подошёл', 'подошла')}.`, why: 'вы ей нравитесь'.replace('ей', f('ему', 'ей')) });
  if (b && (b[0] === 'enemy' || b[0] === 'rival') && b[2] > 0.15) out.push({ score: 88, topic: 'you', text: `Нам с тобой на одной земле тесно. И ты знаешь почему${b[3] ? `: ${b[3]}` : ''}.`, ev: b[5], why: 'вражда с вами' });
  if (chief) { const w = resWhy(S, m); if (w.length && (m.res || 0) > 0.3) out.push({ score: 78, topic: 'you', text: strollFace(w[0][0]), ev: w[0][1], why: 'недоволен вами'.replace('недоволен', f('недоволен', 'недовольна')) }); }
  out.sort((x, y) => (y.score - 22 * ((used && used[y.topic]) || 0)) - (x.score - 22 * ((used && used[x.topic]) || 0)));
  return out;
}
// small talk, true all the same: whom he holds with and whom he does not, his children, the craft he is good at, the shore
// he has left. It comes when the weightier matter has already been heard from the others
function strollSmall(S, a, m, g, out) {
  const f = (x, y) => fem(m, x, y), add = (score, topic, l, why) => out.push({ score, topic, text: voicePick(m, S, l, 80 + topic.length), ev: null, why });
  const r = out.find(x => x.topic === 'roof'); if (r && m.shelter) r.text = voicePick(m, S, [r.text, 'В шалаше сырость, к утру зуб на зуб не попадает.', `Лежу ночью, слушаю ветер и думаю, где поставить избу.`, 'Стены бы. Обычные стены и дверь, чтоб закрывалась.', 'Шалаш — не дом. Детей в таком не заведёшь.'], 31);
  let top = null, low = null;
  for (const id of g ? g.members : []) { const o = S._a.get(id), t = o && m.trust[o.id]; if (!o || o === m || o === a || t === undefined || o.age < 16 || kin(o, m)) continue; if (t > 0.22 && (!top || t > top[1])) top = [o, t]; if (t < -0.06 && (!low || t < low[1])) low = [o, t]; }
  if (low) add(38, 'dislike', [`${low[0].name} мне не по душе. Сам${fem(low[0], '', 'а')} знает за что.`, `С ${nameCase(low[0], 'instrumental')} я бы в лес не ${f('пошёл', 'пошла')}.`, `Ты с ${nameCase(low[0], 'instrumental')} поосторожней.`], `не доверяет ${nameCase(low[0], 'dative')}`);
  if (top) add(33, 'praise', [`${top[0].name} — вот на ком можно держаться.`, `Если что случится, я к ${nameCase(top[0], 'dative')} пойду. Больше ни к кому.`, `Повезло нам с ${nameCase(top[0], 'instrumental')}. Дельный человек.`], `доверяет ${nameCase(top[0], 'dative')}`);
  const kids = (S.kids || []).filter(k => k.mo === m.id || k.fa === m.id); if (kids.length) add(35, 'kids', kids.length > 2 ? [`У меня ${kids.length} по лавкам. Тихо бывает, только когда спят.`, g && !g.home ? 'Каждый вечер пересчитываю: все ли тут.' : 'Каждый вечер пересчитываю: все ли дома.'] : ['Малой мой растёт — глаз да глаз.', 'Вчера сидели вечером, рассказывал ему про море.'.replace('рассказывал', f('рассказывал', 'рассказывала'))], 'растит детей');
  if (g && !g.home) { // still without a place of their own: what each of them expects of the new land, by what he is
    const w = out.find(x => x.topic === 'work'); if (w && (!m.job || m.job === 'home')) w.text = voicePick(m, S, ['Тюки мокрые, дети мёрзнут. Скорее бы найти место.', 'Сушу, что вымокло. Всё своё — в двух узлах.'], 33);
    const l = []; if (m.ambition > 0.6 && g.leader !== m.id) l.push(S._a.has(g.leader) ? `Ведёт нас пока ${S._a.get(g.leader).name}. Поглядим, надолго ли.` : 'Без вождя мы тут пропадём. Присматриваюсь, кто потянет. Может, и я.'); if (m.coop < 0.4) l.push('Кто будет лежать у костра, тому от меня ни крошки. Так всем и скажи.'); if (m.coop > 0.65) l.push('Держаться надо вместе. Поодиночке нас эта зима съест.');
    if (m.norm > 0.62) l.push('Делить надо поровну, пока все равны. Потом поздно будет.'); if (m.norm < 0.35) l.push('Кто больше тащит, тому и больше. Иначе зачем стараться?'); if (m.age > 42) l.push('Мне бы только увидеть, как тут первый хлеб встанет.'); if (m.age < 24) l.push('Страшно? Мне — нет. Ну, почти.');
    if (m.skill > 0.65) l.push('Дайте мне место и топор — будет крыша раньше, чем вы испугаетесь.'); if (m.preg) l.push('Мой первым родится на этой земле. Странно, да?'.replace('Мой', 'Дитя моё')); if (!l.length) l.push('Вот и приплыли. Лес, снег и мы. А назад уже некуда.', 'Тихо здесь. Слышишь? Ни собак, ни людей.');
    add(41, 'hope', l, 'первые дни на острове'); }
  const best = Object.entries(m.xp || {}).filter(([k, v]) => v > 0.45 && STROLL_CRAFT[k]).sort((p, q) => q[1] - p[1])[0]; if (best) add(31, 'craft', [STROLL_CRAFT[best[0]]], 'знает своё дело');
  const land = m.born !== 'child' && (S.homelands || []).find(h => h.id === m.homeland), O = land && ORIGINS[land.origin]; if (O && O.memory && O.memory.what) add(S.tick < 720 ? 37 : 28, 'shore', [`Всё вспоминаю ${O.memory.what}. Не отпускает.`, `Глаза закрою — и снова вижу ${O.memory.what}.`], 'помнит старый берег');
  if (!m.spouse && m.age >= 20 && m.age < 40) add(29, 'alone', [`${f('Один', 'Одна')} я пока. Вечером и слова сказать некому.`, 'Все по парам, а я всё сам по себе.'.replace('сам', f('сам', 'сама'))], f('холост', 'не замужем'));
}
const STROLL_CRAFT = { farm: 'Землю я на вкус отличу: где хлеб встанет, а где одна лебеда.', fish: 'Рыбу я чую. Смешно, да? А сети всегда полные.', herd: 'Скотина меня слушает лучше, чем люди.', wood: 'Дерево надо слушать: оно само скажет, куда падать.', build: 'Дай мне топор и три дня — будет тебе угол, в который ветер не войдёт.', stone: 'В каждом камне есть слабое место. Как и в людях.', craft: 'Сделанная вещь меня переживёт. Мне это нравится.', gather: 'В этом лесу я знаю каждую ягодную кочку.', guard: 'Слышу, как ветка хрустнет, за сто шагов.', trade: 'Цена вещи — в глазах того, кто её просит.' };
// a grudge said into the chief's own face
function strollFace(w) {
  const take = /(\d+)% общего урожая/.exec(w);
  if (take) return `Скажу в глаза: ${VOICE_PART(+take[1])} урожая ты себе берёшь. Терпим, да долго ли?`;
  if (/своего поля нет/.test(w)) return 'Скажу в глаза: своего поля у меня нет, батрачу на чужом. Разве за этим мы сюда плыли?';
  if (/дань/.test(w)) return 'Скажу в глаза: дань возим чужим, а сами считаем каждую меру. Ты вождь — тебе и отвечать.';
  if (/поровну/.test(w) && /по положению/.test(w)) return 'Скажу в глаза: делишь по положению, а надо бы поровну.';
  if (/по заслугам/.test(w)) return 'Скажу в глаза: делишь поровну, а кто работает, а кто лежит — не смотришь.';
  return 'Скажу в глаза: не по правде у нас. Терпим, да долго ли?';
}
// what the hero can answer to the matter just heard
function strollReplies(S, a, m, c) {
  const H = S.hero, g = S._g.get(m.group), L = g && S._a.get(g.leader), out = [], fm = (x, y) => fem(m, x, y);
  const add = (k, label, sub, ok = true, why = '') => out.push({ k, label, sub, ok, why });
  const T = c.topic, foe = strollFoeOf(S, m);
  if (T === 'hunger' || T === 'famine') { if (m.wealth < 2) add('grain', 'Дать меру зерна', 'Месяц еды взрослому', a.wealth >= 2, 'у самих почти пусто'); }
  else if (T === 'debt' && m.debt >= 0.5 && m.cred !== a.id && S._a.has(m.cred)) add('pay', 'Заплатить меру в счёт долга', '', a.wealth >= 2, 'у самих почти пусто');
  else if (T === 'cold') add('logs', 'Дать воз своих дров', 'Согреет всю деревню', (H.logs || 0) >= 1, 'своих брёвен нет');
  else if (T === 'grief') add('sit', 'Посидеть рядом', '');
  else if (T === 'leader' && L && L !== a && L !== m) { add('agree', `Согласиться: ${L.name} ${fem(L, 'неправ', 'неправа')}`, `Может дойти до ${nameCase(L, 'genitive')}`); add('defend', `Заступиться за ${nameCase(L, 'accusative')}`, `${m.name} ${fm('обидится', 'обидится')}`); }
  else if (T === 'you') { add('own', 'Признать: твоя правда', 'Обида утихнет, но не сразу'); add('hard', 'Осадить', 'Люди увидят, что вы не гнётесь'); }
  else if (T === 'enemy' && foe) { add('side', `Поддержать против ${nameCase(foe, 'genitive')}`, `${foe.name} может узнать`); add('calm', 'Уговорить помириться', ''); }
  else if (T === 'fond') { add('smile', 'Улыбнуться в ответ', ''); add('cool', 'Перевести разговор', ''); }
  else if (T === 'goal' || T === 'love' || T === 'child' || T === 'marry' || T === 'kids' || T === 'craft' || T === 'hope') add('glad', 'Порадоваться вместе', '');
  if (!['you', 'fond', 'leader', 'enemy'].includes(T) || !out.length) { add('hear', 'Выслушать до конца', ''); if (out.length < 3 && T !== 'grief') add('tell', 'Рассказать о своём', 'Вы тоже станете ближе'); }
  return out;
}
function strollFoeOf(S, m) {
  let best = null; for (const id in m.bonds || {}) { const b = m.bonds[id], o = S._a.get(+id); if (o && o.id !== (S.hero && S.hero.id) && (b[0] === 'enemy' || b[0] === 'rival') && (!best || b[2] > best[1])) best = [o, b[2]]; }
  return best && best[0];
}

/* --- what the hero may ask for --- */
function strollWish(S, a, m) {
  const H = S.hero, g = S._g.get(a.group), roof = g && g.home && !hasOwnRoof(S, g, heroFamily(S, g, a)[1]);
  if (a.wealth < 3) return { k: 'grain', label: 'Попросить меру зерна', bar: 0.12 };
  if (roof && (H.logs || 0) < roofCost(g)) return { k: 'logs', label: 'Попросить привезти воз леса на избу', bar: 0.06 };
  return { k: 'word', label: 'Попросить замолвить за вас слово', bar: 0.14 };
}
function strollWill(S, a, m) { // how willing he is, and the true reason when he is not
  const W = strollWish(S, a, m), v = m.trust[a.id] || 0, own = kin(a, m) ? 0.3 : 0, sc = v + bondW(m, a) * 0.5 + own + (m.coop - 0.5) * 0.4 - (S._g.get(a.group).leader === a.id ? (m.res || 0) * 0.3 : 0);
  const no = W.k === 'grain' && m.wealth < 2.5 ? `${fem(m, 'самому', 'самой')} мало` : W.k === 'logs' && m.energy < 0.3 ? `${fem(m, 'устал', 'устала')} до смерти` : W.k === 'word' && !strollHear(S, a, m).length ? 'некому его слушать'.replace('его', fem(m, 'его', 'её')) : '';
  return { W, sc, no, bad: v < -0.05 ? 'не доверяет вам' : m.coop < 0.4 ? 'не привык помогать даром'.replace('привык', fem(m, 'привык', 'привыкла')) : 'мало вас знает' };
}
// those who would listen to his word about the hero
const strollHear = (S, a, m) => S._g.get(m.group).members.map(id => S._a.get(id)).filter(o => o && o !== a && o !== m && o.age >= 16 && (kin(o, m) || (o.trust[m.id] || 0) > 0.12) && (o.trust[a.id] || 0) < 0.6)
  .sort((p, q) => (q.trust[m.id] || 0) - (p.trust[m.id] || 0) || p.id - q.id).slice(0, 3);

/* --- the view: one person the hero has come up to --- */
function strollView(S, id, used) {
  const a = strollSelf(S), m = S._a.get(id); if (!a || !m || strollWith(S, a, m)) return null;
  const foe = strollFoe(a, m), acts = [], add = (op, label, sub, ok = true, why = '') => acts.push({ op, label, sub, ok, why });
  const P = strollWill(S, a, m), asked = strollAgo(S, m.id, 'ask'), helped = strollAgo(S, m.id, 'help'), made = strollAgo(S, m.id, 'peace');
  add('talk', 'Поговорить', 'Спросить, что на душе');
  if (foe) add('peace', 'Помириться', m.coop > 0.55 ? 'Человек отходчивый' : 'Человек упрямый', made >= STROLL_COOL.peace, 'недавно уже пробовали');
  else add('help', !S._g.get(m.group).home && (!m.job || m.job === 'home') ? 'Помочь с тюками' : STROLL_HELP[m.job] || STROLL_HELP.home, 'Полтора часа. Все увидят', helped >= STROLL_COOL.help && a.energy >= 0.2, a.energy < 0.2 ? 'сил не осталось' : 'недавно помогали');
  const likely = P.no || P.sc < P.W.bar - 0.1 ? 'Скорее откажет' : P.sc > P.W.bar + 0.1 ? 'Скорее согласится' : 'Может согласиться, может нет';
  add('ask', P.W.label, `${likely}${P.no ? `: ${P.no}` : ''}`, asked >= STROLL_COOL.ask, 'недавно уже просили');
  add('spat', 'Поссориться', strollMet(S, m.id).spat === S.tick ? '' : 'Высказать всё в лицо', strollMet(S, m.id).spat !== S.tick, 'на сегодня хватит');
  return { id: m.id, name: m.name, age: Math.floor(m.age), foe, hail: strollHail(S, a, m), mind: strollMind(S, a, m, used)[0] || null, acts };
}
// how many matters press here, and who has the hardest: whom the hero may want to come up to
function strollCalls(S) {
  const a = strollSelf(S), g = a && S._g.get(a.group), out = []; if (!g) return out; const used = {};
  const all = g.members.map(id => S._a.get(id)).filter(m => m && !strollWith(S, a, m) && strollMet(S, m.id).talk !== S.tick);
  const rows = all.map(m => { const c = strollMind(S, a, m, used)[0]; if (c) used[c.topic] = (used[c.topic] || 0) + 0.5; return { m, c }; }).filter(x => x.c && x.c.score > 44);
  rows.sort((p, q) => q.c.score - p.c.score || p.m.id - q.m.id);
  for (const { m, c } of rows) { if (out.filter(x => x.topic === c.topic).length) continue; out.push({ id: m.id, topic: c.topic, why: c.why }); if (out.length === 3) break; }
  return out;
}

/* --- the deed --- */
// o: { by, to, op, minute, topic?, k?, near: [ids of those who stand by] }; done at once, on the open day
function strollCmd(S, o) {
  const can = strollCan(S), no = why => ({ ok: false, why }); if (!can.ok) return no(can.why);
  const a = strollSelf(S), m = o && S._a.get(o.to); if (!o || a.id !== o.by) return no('ходит сам герой');
  const w = strollWith(S, a, m); if (w) return no(w);
  if (!Object.hasOwn(STROLL_MIN, o.op) || !Number.isSafeInteger(o.minute) || o.minute < can.from || o.minute >= STROLL_END) return no('момент уже прошёл');
  const g = S._g.get(a.group), seen = [...new Set(Array.isArray(o.near) ? o.near : [])].map(id => S._a.get(id)).filter(x => x && x !== a && x !== m && x.group === g.id && x.age >= 14).slice(0, STROLL_SEEN);
  const V = strollView(S, m.id), act = V.acts.find(x => x.op === o.op); if (act && !act.ok) return no(act.why); if (!act && o.op !== 'reply') return no(o.op === 'peace' ? 'вы и так не в ссоре' : 'сперва помиритесь');
  const before = new Map(S.agents.map(x => [x.id, x.trust[a.id] || 0])), H = S.hero;
  const r = STROLL_DO[o.op](S, { a, m, g, seen, o }); if (!r.ok) return r;
  const T = H.stroll && H.stroll.day === S.tick ? H.stroll : (H.stroll = { day: S.tick, min: 0, met: (H.stroll && H.stroll.met) || {} });
  T.min = Math.min(STROLL_END, o.minute + (r.minutes ?? STROLL_MIN[o.op]));
  if (o.op !== 'reply') { const M = T.met[m.id] || (T.met[m.id] = {}); M[o.op] = S.tick; }
  { const ids = Object.keys(T.met), last = id => Math.max(...Object.values(T.met[id])); if (ids.length > STROLL_KEEP) for (const id of ids.sort((x, y) => last(x) - last(y) || x - y).slice(0, ids.length - STROLL_KEEP)) delete T.met[id]; }
  // who is closer to the hero now and who is further: counted from the world, not from what was meant
  r.moves = S.agents.map(x => ({ id: x.id, d: (x.trust[a.id] || 0) - (before.get(x.id) || 0) })).filter(x => Math.abs(x.d) > 0.012).map(x => ({ id: x.id, d: Math.round(x.d * 100) / 100 }));
  r.min = T.min; r.minutes = T.min - o.minute; return r;
}
// a kindness counts less with one who already trusts him, and a word too many counts nothing
const strollWarm = (m, a, d) => bump(m, a, d * (1 - 0.7 * Math.max(0, m.trust[a.id] || 0)));
const STROLL_DO = {
  talk(S, { a, m, o }) {
    const used = {}; if (o.topic) for (const t of String(o.topic).split(',')) used[t] = (used[t] || 0) + 1; // what the hero has heard from others today
    const c = strollMind(S, a, m, used)[0]; if (!c) return { ok: false, why: `${m.name} молчит` };
    const fresh = strollAgo(S, m.id, 'talk') >= STROLL_COOL.talk; if (fresh) { strollWarm(m, a, 0.03); bump(a, m, 0.02); }
    return { ok: true, say: c.text, topic: c.topic, ev: c.ev || null, why: c.why, opts: strollReplies(S, a, m, c), stale: !fresh };
  },
  reply(S, { a, m, g, seen, o }) {
    const c = strollMind(S, a, m).find(x => x.topic === o.topic), x = c && strollReplies(S, a, m, c).find(y => y.k === o.k);
    if (strollMet(S, m.id).talk !== S.tick) return { ok: false, why: 'разговора ещё не было' };
    if (!x) return { ok: false, why: 'разговор уже о другом' }; if (!x.ok) return { ok: false, why: x.why };
    const M = strollMet(S, m.id); if (M.said === S.tick) return { ok: false, why: 'вы уже ответили' };
    const again = M.said !== undefined && S.tick - M.said < STROLL_COOL.talk; M.said = S.tick; // words wear out, bread does not
    const r = STROLL_SAY[o.k](S, { a, m, g, seen, c, k: again ? 0 : 1 }); return { ok: true, ...r };
  },
  help(S, { a, m, g, seen }) {
    a.energy = Math.max(0.05, a.energy - 0.06); strollWarm(m, a, 0.1); bump(a, m, 0.05); for (const x of seen) strollWarm(x, a, 0.025);
    if (m.job === 'wood') g.wood = (g.wood || 0) + 0.2; else if (['farm', 'fish', 'herd', 'gather', 'home'].includes(m.job)) m.wealth += 0.05;
    return { ok: true, say: strollLine(S, a, m, 'help'), said: `Вы проработали вместе полтора часа.${seen.length ? ` Это видели: ${strollNames(seen)}.` : ''}` };
  },
  ask(S, { a, m, g }) {
    const P = strollWill(S, a, m), W = P.W, yes = !P.no && P.sc + (dramaRoll(S, `stroll:ask:${m.id}`) - 0.5) * 0.2 > W.bar;
    if (!yes) { const why = P.no || P.bad; bump(a, m, -0.03); return { ok: true, no: true, say: strollLine(S, a, m, P.no ? 'poor' : 'refuse'), said: `${m.name} ${fem(m, 'отказал', 'отказала')}: ${why}.` }; }
    if (W.k === 'grain') { m.wealth -= 1; a.wealth += 1; bump(a, m, 0.12); return { ok: true, say: strollLine(S, a, m, 'giveGrain'), said: `${m.name} ${fem(m, 'дал', 'дала')} вам меру зерна.` }; }
    if (W.k === 'logs') { S.hero.logs = (S.hero.logs || 0) + 1; m.energy = Math.max(0.05, m.energy - 0.06); bump(a, m, 0.1); return { ok: true, say: strollLine(S, a, m, 'giveLogs'), said: `${m.name} ${fem(m, 'привёз', 'привезла')} вам воз леса.` }; }
    const who = strollHear(S, a, m); for (const x of who) strollWarm(x, a, 0.06); bump(a, m, 0.06);
    return { ok: true, say: strollLine(S, a, m, 'giveWord'), said: `${m.name} ${fem(m, 'замолвил', 'замолвила')} за вас слово. ${who.length > 1 ? 'Послушали' : fem(who[0], 'Послушал', 'Послушала')}: ${strollNames(who)}.` };
  },
  spat(S, { a, m, g, seen }) {
    const L = S._a.get(g.leader), bold = m.coop < 0.45 || m.ambition > 0.6, was = bondOf(m, a), good = was && BOND_W[was[0]] > 0;
    bump(m, a, kin(a, m) ? -0.14 : -0.22); bump(a, m, -0.15); if (good) was[2] *= 0.6;
    const pro = [], con = []; for (const x of seen) {
      if ((x.trust[m.id] || 0) < -0.05 || m === L && (x.res || 0) > 0.35) { pro.push(x); strollWarm(x, a, 0.08); }
      else if (kin(x, m) || (x.trust[m.id] || 0) > 0.12) { con.push(x); bump(x, a, -0.07); } }
    let ev = null;
    if ((m.trust[a.id] || 0) < -0.3 && !(was && BOND_W[was[0]] < 0)) {
      ev = note(S, 'arc', `${a.name} ссорится с ${nameCase(m, 'instrumental')} на глазах у деревни`, a.x, a.y, g.hue, { who: [a.id, m.id], gs: [g.id], why: `${m.name} и прежде не ${fem(m, 'доверял', 'доверяла')} ${nameCase(a, 'dative')}` }).id;
      bond(S, m, a, 'rival', `${a.name} ${fem(a, 'срамил', 'срамила')} ${fem(m, 'его', 'её')} при людях`, 0.35, false, ev);
    }
    if (bold) a.energy = Math.max(0.05, a.energy - 0.03);
    return { ok: true, bad: true, say: strollLine(S, a, m, bold ? 'spatBold' : 'spatMeek'), said: [seen.length ? '' : 'Никто этого не слышал.', pro.length ? `За вас: ${strollNames(pro)}.` : '', con.length ? `${fem(m, 'За него', 'За неё')}: ${strollNames(con)}.` : '', seen.length && !pro.length && !con.length ? 'Люди переглянулись и промолчали.' : '', ev ? `${m.name} вам этого не простит.` : ''].filter(Boolean).join(' ') };
  },
  peace(S, { a, m, g, seen }) {
    const b = bondOf(m, a), y = bondOf(a, m), hurt = b && BOND_W[b[0]] < 0 ? b[2] : 0, p = clamp(0.25 + m.coop * 0.6 + (a.rep || 0) * 0.25 - hurt * 0.4 + (kin(a, m) ? 0.2 : 0), 0.08, 0.92);
    if (dramaRoll(S, `stroll:peace:${m.id}`) >= p) { bump(m, a, 0.02); return { ok: true, no: true, say: strollLine(S, a, m, 'peaceNo'), said: `${m.name} пока не ${fem(m, 'готов', 'готова')} мириться.` }; }
    if (b && BOND_W[b[0]] < 0) { b[2] *= 0.35; if (b[2] < 0.15) delete m.bonds[a.id]; } if (y && BOND_W[y[0]] < 0) { y[2] *= 0.35; if (y[2] < 0.15) delete a.bonds[m.id]; }
    m.trust[a.id] = Math.max((m.trust[a.id] || 0) + 0.2, 0.02); a.trust[m.id] = Math.max((a.trust[m.id] || 0) + 0.2, 0.02); for (const x of seen) if (kin(x, m)) strollWarm(x, a, 0.05);
    note(S, 'arc', `${a.name} и ${m.name} мирятся`, a.x, a.y, g.hue, { who: [a.id, m.id], gs: [g.id], why: `${a.name} ${fem(a, 'пришёл первым', 'пришла первой')}` });
    return { ok: true, say: strollLine(S, a, m, 'peaceYes'), said: `Вы помирились с ${nameCase(m, 'instrumental')}.` };
  }
};
const strollNames = l => l.slice(0, 4).map(x => x.name).join(', ') + (l.length > 4 ? ` и ещё ${l.length - 4}` : '');
// the hero's answer to what he has been told. k = 0: he has said as much a few days ago, words alone add nothing
const STROLL_SAY = {
  hear(S, { a, m, k }) { strollWarm(m, a, 0.05 * k); return { say: strollLine(S, a, m, k ? 'heard' : 'again'), said: k ? '' : 'Вы об этом уже говорили на днях.' }; },
  tell(S, { a, m, k }) { strollWarm(m, a, 0.03 * k); bump(a, m, 0.05 * k); return { say: strollLine(S, a, m, k ? 'told' : 'again'), said: k ? '' : 'Вы об этом уже говорили на днях.' }; },
  glad(S, { a, m, k }) { strollWarm(m, a, 0.07 * k); return { say: strollLine(S, a, m, k ? 'glad' : 'again'), said: '' }; },
  sit(S, { a, m, k }) { strollWarm(m, a, 0.12 * k); return { minutes: 40, say: strollLine(S, a, m, 'sit'), said: 'Вы посидели молча.' }; },
  grain(S, { a, m, g }) {
    a.wealth -= 1; m.wealth += 1; strollWarm(m, a, 0.2); a.rep = clamp((a.rep || 0) + 0.01, -1, 1);
    const ev = note(S, 'arc', `${a.name} делится зерном с ${nameCase(m, 'instrumental')}`, a.x, a.y, g.hue, { who: [a.id, m.id], gs: [g.id], why: `у ${nameCase(m, 'genitive')} кончался хлеб` }).id;
    const b = bondOf(m, a); if (!b || b[0] === 'debt') bond(S, m, a, 'debt', `${a.name} ${fem(a, 'поделился', 'поделилась')} хлебом`, 0.3, false, ev);
    return { say: strollLine(S, a, m, 'grain'), said: `Мера зерна ушла к ${nameCase(m, 'dative')}.` };
  },
  pay(S, { a, m }) {
    const cr = S._a.get(m.cred), v = Math.min(1, m.debt); a.wealth -= v; cr.wealth += v; m.debt -= v; if (m.debt < 0.05) { m.debt = 0; m.cred = null; m.bond = false; } strollWarm(m, a, 0.18);
    return { say: strollLine(S, a, m, 'grain'), said: m.debt ? `Долг стал меньше на ${fmtM(v)}.` : `${m.name} больше никому не ${fem(m, 'должен', 'должна')}.` };
  },
  logs(S, { a, m, g, seen }) { S.hero.logs -= 1; g.wood = (g.wood || 0) + 1; strollWarm(m, a, 0.12); for (const x of seen) strollWarm(x, a, 0.03); return { say: strollLine(S, a, m, 'logs'), said: 'Воз ваших дров ушёл в общую поленницу.' }; },
  agree(S, { a, m, g, seen, k }) {
    const L = S._a.get(g.leader), heard = seen.some(x => x === L || kin(x, L) || x.patron === L.id) || dramaRoll(S, `stroll:leak:${m.id}`) < 0.25; strollWarm(m, a, 0.1 * k); bump(a, L, -0.04); if (heard) bump(L, a, -0.12);
    return { say: strollLine(S, a, m, 'agree'), said: heard ? `${L.name} об этом уже ${fem(L, 'узнал', 'узнала')}.` : 'Никто лишний не слышал.' };
  },
  defend(S, { a, m, g, seen }) {
    const L = S._a.get(g.leader), heard = seen.some(x => x === L || kin(x, L) || x.patron === L.id) || dramaRoll(S, `stroll:leak:${m.id}`) < 0.25; bump(m, a, -0.09); m.res = clamp((m.res || 0) - 0.04, 0, 1); if (heard) strollWarm(L, a, 0.12);
    return { say: strollLine(S, a, m, 'defend'), said: heard ? `${nameCase(L, 'dative')} передали, что вы ${fem(a, 'заступились', 'заступились')}.` : `${L.name} об этом не узнает.` };
  },
  own(S, { a, m, k }) { m.res = clamp((m.res || 0) - 0.1 * k, 0, 1); const b = bondOf(m, a); if (b && BOND_W[b[0]] < 0) b[2] *= 0.9; strollWarm(m, a, 0.1 * k); return { say: strollLine(S, a, m, 'own'), said: k ? '' : 'Одними словами обиду второй раз не снять.' }; },
  hard(S, { a, m, seen }) { bump(m, a, -0.12); for (const x of seen) if (x.ambition > 0.5 || (x.trust[m.id] || 0) < 0) strollWarm(x, a, 0.04); else if (kin(x, m) || (x.trust[m.id] || 0) > 0.12) bump(x, a, -0.04); return { bad: true, say: strollLine(S, a, m, m.coop < 0.45 ? 'spatBold' : 'spatMeek'), said: seen.length ? '' : 'Никто этого не слышал.' }; },
  side(S, { a, m, seen, k }) {
    const o = strollFoeOf(S, m), heard = seen.some(x => x === o || kin(x, o)) || dramaRoll(S, `stroll:leak:${m.id}`) < 0.3; strollWarm(m, a, 0.12 * k); if (heard) bump(o, a, -0.12);
    return { say: strollLine(S, a, m, 'agree'), said: heard ? `${o.name} об этом уже ${fem(o, 'узнал', 'узнала')}.` : 'Никто лишний не слышал.' };
  },
  calm(S, { a, m }) {
    const o = strollFoeOf(S, m), x = m.bonds[o.id], y = bondOf(o, m), ok = dramaRoll(S, `stroll:calm:${m.id}`) < clamp(0.1 + m.coop * 0.5 + (m.trust[a.id] || 0) * 0.5 - x[2] * 0.2, 0.05, 0.85);
    if (!ok) { bump(m, a, -0.03); return { no: true, say: strollLine(S, a, m, 'calmNo'), said: `${m.name} мириться с ${nameCase(o, 'instrumental')} не хочет.` }; }
    x[2] *= 0.55; if (y && BOND_W[y[0]] < 0) y[2] *= 0.55; bump(m, o, 0.1); bump(o, m, 0.1); strollWarm(m, a, 0.04); strollWarm(o, a, 0.06);
    return { say: strollLine(S, a, m, 'calmYes'), said: `${m.name} и ${o.name} сделали шаг к миру.` };
  },
  smile(S, { a, m, k }) { strollWarm(m, a, 0.1 * k); bump(a, m, 0.08 * k); return { say: strollLine(S, a, m, 'smile'), said: '' }; },
  cool(S, { a, m }) { bump(m, a, -0.05); return { say: strollLine(S, a, m, 'cool'), said: '' }; }
};
// his words after the deed; two wordings and more for each, by the person and the month
function strollLine(S, a, m, k) {
  const f = (x, y) => fem(m, x, y), h = (x, y) => fem(a, x, y), n = a.name;
  const L = {
    help: [`Вдвоём и работа спорится. Спасибо, ${n}.`, `Без тебя бы до темна ${f('провозился', 'провозилась')}.`, `Руки у тебя на месте. Приходи ещё.`],
    poor: [`Дал${f('', 'а')} бы, да не из чего. Не держи зла.`, 'Не могу, самим бы дотянуть.'], refuse: ['С чего бы это? Мы не так близки.', 'Попроси кого другого.', `Не ${f('готов', 'готова')} я на такое ради тебя.`],
    giveGrain: ['Бери. Сегодня ты в беде, завтра я.', 'На, отсыпь. Потом сочтёмся.'], giveLogs: ['Привезу. Крыша — первое дело.', 'Ладно, запрягай. Помогу.'], giveWord: ['Скажу своим, что ты человек верный.', 'Замолвлю. Меня послушают.'],
    spatBold: ['Ещё слово — и пожалеешь!', `Да кто ты ${h('такой', 'такая')}, чтобы меня учить?!`, 'Пошёл прочь с глаз моих!'.replace('Пошёл', h('Пошёл', 'Пошла'))], spatMeek: ['За что ты так со мной?..', `Не ${f('ждал', 'ждала')} я от тебя такого.`, 'Люди же смотрят…'],
    peaceNo: ['Рано. Не остыло ещё.', 'Слова — ветер. Делом покажи.'], peaceYes: ['Ладно. Кто старое помянет… Давай руку.', `Я и ${f('сам', 'сама')} не ${f('рад', 'рада')} был${f('', 'а')} этой ссоре. Мир.`],
    heard: [`Спасибо, что ${h('выслушал', 'выслушала')}. Полегчало.`, 'Вот выговоришься — и дышать легче.', `Ты умеешь слушать, ${n}. Это редкость.`], told: ['Вот оно как у тебя. Не знал я.'.replace('знал', f('знал', 'знала')), 'Выходит, и тебе несладко.', 'Приятно, когда человек говорит прямо.'],
    again: ['Да мы ж об этом говорили на днях.', `Ты уже ${h('спрашивал', 'спрашивала')}. Всё по-старому.`], glad: ['Да уж, хоть что-то хорошее!', `Спасибо на добром слове, ${n}!`], sit: [`Хорошо, что ты ${h('пришёл', 'пришла')}. Одному тут тихо очень.`.replace('Одному', f('Одному', 'Одной'))],
    grain: [`Век не забуду, ${n}.`, 'Дай тебе бог доброго урожая.'.replace('бог', 'небо'), 'Вот спасибо. А я уж не знал, к кому идти.'.replace('знал', f('знал', 'знала'))], logs: ['Сегодня в избе тепло будет. Спасибо!', 'Вот это по-соседски.'],
    agree: ['Вот! Хоть один человек видит.', 'Значит, не я один так думаю.'.replace('один', f('один', 'одна'))], defend: ['И ты туда же. Ну-ну.', 'Хорошо тебе говорить, у тебя-то всё ладно.'],
    own: ['Хм. Не думал, что ты это скажешь.'.replace('думал', f('думал', 'думала')), `Ну… раз ${h('сам признал', 'сама признала')}. Поглядим.`], calmNo: ['Мириться? Никогда.', `Пусть ${strollFoeOf(S, m) ? strollFoeOf(S, m).name : 'он'} первым идёт.`.replace('первым', strollFoeOf(S, m) && strollFoeOf(S, m).sex === 'f' ? 'первой' : 'первым')],
    calmYes: [`Может, ты и ${h('прав', 'права')}. Устал${f('', 'а')} я от этой злобы.`, 'Ладно. Поговорю.'], smile: ['Ну вот, теперь весь день улыбаться буду.', `Заходи почаще, ${n}.`], cool: ['А… Да. Пойду я, дел много.', 'Ну да. Погода и правда хорошая.']
  }[k];
  return voicePick(m, S, L, 60 + k.length);
}
