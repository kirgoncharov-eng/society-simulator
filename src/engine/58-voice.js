/* ---------- Голос жителя: что человек скажет, если к нему подойти ---------- */
// Read-only: a person's words are drawn from the state of the world and change nothing in it. No S.rng: the choice of
// wording uses a hash of the person and the month, so the same person says the same thing within a month and a seed
// still gives the same world. What matters most to them comes first: war, plague, thirst, hunger, a blood feud, a
// fresh grave, a ряд broken against them, debt, their own plans, a grudge against the chief, love and enmity, the
// house they live in, signs in the sky, news from the old shore, memory of the landing, and last of all the day's work.
// Each line knows why it is said (a short cause) and, when there is one, the chronicle event behind it.
// The village speaks through its sayings (ЛМ7): when a saying fits the matter, the person ends with it.
const VOICE_SAYING = { hunger: 'granary', famine: 'granary', word: 'word', deal: 'word', war: 'bound', tribute: 'bound', plague: 'pit', sea: 'sea', old: 'stones', memory: 'stones' };
const VOICE_WORK = {
  farm: [['Зимой в поле делать нечего: чиню сбрую да точу серп.'], ['Земля оттаяла — пора пахать, пока не пересохла.', 'Сеять надо вовремя: день весной год кормит.'], ['Хлеб наливается. Лишь бы град не побил.', 'Полоть да полоть, а сорняк всё одно лезет.'], ['Жнём, пока погода держит.', 'Снопы в овин — тогда и вздохнуть можно.']],
  fish: [['Лёд у берега, сети сушатся. Жду весны.'], ['Рыба нынче глубоко ходит.'], ['С рассвета в море. К вечеру бы с уловом.'], ['Осенний шторм лодки не жалеет — гляжу на небо.']],
  herd: [['Скотину бы до весны дотянуть, сена в обрез.'], ['Телята пошли — глаз да глаз.'], ['Пасу на дальнем лугу: там трава гуще.'], ['Скоро резать часть стада — всех не прокормить.']],
  hay: [['Сено кончается, а до травы далеко.'], ['Трава поднимается.'], ['Коси коса, пока роса.'], ['Стога сметали — зимовать можно.']],
  wood: [['Лес рубить — не языком молоть.', 'Без дров зиму не пережить.']],
  water: [['Воду ношу с утра до ночи. Колодец бы ближе.']],
  gather: [['Ягоды, коренья, птица в силках — лес кормит, если знать места.']],
  build: [['Брёвна сами в сруб не лягут.']],
  stone: [['Камень тяжёл, да стоит века.']],
  craft: [['Руки заняты — голова спокойна.']],
  trade: [['Где купец прошёл, там и дорога.', 'Сегодня мена хорошая была.']],
  guard: [['Стою на страже. Чужих у межи не видно — и ладно.']],
  pray: [['Служу у святилища. Люди приходят со своими бедами.']],
  lead: [['На мне вся деревня. Каждый идёт со своей нуждой.']],
  home: [['Дом, дети, огород — день и прошёл.']]
};
const voicePick = (a, S, arr, k = 0) => arr[Math.floor(hash01((a.id | 0) * 7919 + Math.floor(S.tick / 30) * 131 + k * 977) * arr.length)];
// the person's line about grief, read from their life chronicle (the last year and a half)
function voiceGrief(S, a, add) {
  const bio = a.bio || [];
  for (let i = bio.length - 1; i >= 0 && S.tick - bio[i][0] < 540; i--) {
    const [t, k, txt, ev] = bio[i], f = a.sex === 'f';
    if (k === 'spouseDied') {
      const m = /(муж|жена)\s+(\S+)/.exec(txt || '');
      add(82, 'grief', m ? `Как схоронил${f ? 'а' : ''} ${m[2]}, всё из рук валится. Дом пустой.` : 'Дом без хозяина пустой.', ev, 'недавно овдовел' + (f ? 'а' : ''));
      return;
    }
    if (k === 'childDied') {
      const son = /сын/.test(txt || '');
      add(84, 'grief', `Схоронили ${son ? 'сына' : 'дочку'}${/мор/.test(txt || '') ? ' — мор забрал' : /голод/.test(txt || '') ? ' — от голода' : ''}. На пустую люльку смотреть не могу.`, ev, `умер${son ? '' : 'ла'} ${son ? 'сын' : 'дочь'}`);
      return;
    }
    if (k === 'orphan') { add(72, 'grief', `Остал${f ? 'ась' : 'ся'} без отца и матери. Теперь сам${f ? 'а' : ''} за себя.`, ev, 'осиротел' + (f ? 'а' : '')); return; }
    if (k === 'marry' && S.tick - t < 360) { add(52, 'marry', voicePick(a, S, ['Свадьбу сыграли — теперь свой угол ставить.', 'Женаты недавно, а уже про детей думаем.']), ev, 'недавняя свадьба'); return; }
  }
}
function voiceDeals(S, a, add) {
  for (const d of S.deals || []) {
    if (!isRyad(d) || !dealParty(S, d, a.id)) continue;
    const v = ryadView(S, d), asker = ryadAsker(S, d), holder = ryadHolder(S, d), mine = asker && asker.id === a.id;
    const oth = mine ? holder : asker, other = mine ? v.holderName : v.askerName, otherI = oth ? nameCase(oth, 'instrumental') : null, what = String(v.what || '').split(':')[0], wit = v.witnesses && v.witnesses.length ? v.witnesses.join(' и ') : null;
    if (d.breach && !d.breach.done && S.tick - d.breach.t < 720) {
      if (d.breach.victim === a.id) add(80, 'word', `${v.breach.byName || 'Он'} нарушил ряд: ${what}. ${wit ? `Свидетели ${wit} помнят, о чём рядились. ` : ''}Пойду к старейшинам.`, d.breach.ev || d.ev, 'ряд нарушен против него');
      else if (d.breach.by === a.id) add(74, 'word', `Не сдержал${a.sex === 'f' ? 'а' : ''} я ряда с ${d.breach.victim != null && S._a.get(d.breach.victim) ? nameCase(S._a.get(d.breach.victim), 'instrumental') : 'соседом'}. Люди косо смотрят — и правы.`, d.breach.ev || d.ev, 'сам нарушил ряд');
      continue;
    }
    if (d.state === 'offer' && mine) add(54, 'deal', `Просил${a.sex === 'f' ? 'а' : ''} ${other || 'хозяина'} о ряде: ${what}. Жду, что скажет.`, d.ev, 'ждёт ответа на ряд');
    else if (d.state === 'open' || d.state === 'paying') add(46, 'deal', mine ? `Рядились мы с ${otherI || 'хозяином'}: ${what}. Слово дано при свидетелях — держу.` : `${other || 'Сосед'} у меня по ряду: ${what}. Посмотрим, как сдержит слово.`, d.ev, 'живёт по ряду');
  }
}
function voiceConcerns(S, a) {
  const out = [], add = (score, topic, text, ev, why) => { if (text) out.push({ score, topic, text, ev: ev || null, why: why || '' }); };
  const g = a.group != null ? S._g.get(a.group) : null, f = a.sex === 'f', season = seasonOf(S.tick, S.climate), yr = Math.floor(S.tick / 360);
  const n = g ? g.members.length : 0, L = g && S._a.get(g.leader), lead = L === a;
  // war and the march
  if (a.war) {
    const w = (S.wars || []).find(x => x.id === a.war), B = w && S._g.get(w.def);
    add(95, 'war', w && w.phase === 'march' ? `Идём на «${B ? B.name : 'соседей'}». Копьё наточено, а сердце не на месте.` : 'Возвращаемся из похода. Скорее бы домой.', w && w.ev, 'в походе');
  }
  if (g && g.sick) add(92, 'plague', voicePick(a, S, ['Мор ходит по дворам. Детей из дому не выпускаю.', 'Мор у нас. Каждое утро считаю, кто не встал.']), null, 'в деревне мор');
  if (g && g.thirst) add(90, 'thirst', 'Воды нет. Губы трескаются, а до воды полдня ходу.', null, 'в деревне нет воды');
  if (a.wealth < 0) add(season === 0 ? 88 : 80, 'hunger', season === 0 ? 'Живот подводит. До весны бы дотянуть.' : voicePick(a, S, ['Третий день на кореньях да ракушках.', 'Есть нечего. Последнее детям отдаю.']), null, 'голодает');
  else if (g && g.home && g.famY === yr) add(68, 'famine', 'Голодная зима у нас. Кто сыт — тот молчит, кто голоден — тот считает.', null, 'голодная зима в деревне');
  else if (g && g.home && (season === 3 || season === 0) && g.treasury < n * 2) add(lead ? 76 : 56, 'hunger', lead ? `Амбар почти пуст, а ртов ${n}. Придётся просить у соседей или резать скот.` : 'Запаса до весны мало. Считаю каждую меру.', null, 'мало еды до весны');
  if (g && (g.coldRun || 0) >= 2) add((season === 0 ? 50 : 36) + (lead ? 20 : 0), 'cold', voicePick(a, S, lead ? [season === 0 ? 'Дров до весны не хватит. Надо гнать людей в лес, хоть по пояс в снегу.' : 'Дров на зиму не хватит. Надо гнать людей в лес, пока снег не лёг.'] : a.job === 'wood' ? ['Рублю с утра до темна, а дров всё одно не хватает.'] : ['Дров не хватает, топим соломой. В избе дым, дети кашляют.', 'Очаг еле тлеет. Спим одетыми.', 'Лес вырубили, за дровами ходим всё дальше.'], 3), null, 'в деревне не хватает дров');
  // the blood feud
  if (a.feud && !a.feud.done) add(84, 'feud', `За ${a.feud.rel} ${a.feud.v} я не забыл${f ? 'а' : ''}. ${a.feud.personal ? a.feud.Lname : `«${a.feud.gname}»`} ещё ответ${a.feud.personal ? 'ит' : 'ят'}.`, a.feud.ev, 'ждёт мести');
  voiceGrief(S, a, add);
  voiceDeals(S, a, add);
  if (a.bond || a.debt) {
    const cr = a.cred != null ? S._a.get(a.cred) : null;
    if (a.bond) add(78, 'debt', `Всё, что сверх хлеба, уходит ${cr ? cr.name : 'заимодавцу'}. Когда же кончится эта кабала?`, null, 'в кабале');
    else add(52, 'debt', `Должен${f ? 'на' : ''} ${cr ? cr.name : 'соседу'} ${Math.round(a.debt)} ${pl(Math.round(a.debt), 'меру', 'меры', 'мер')}. Спать не даёт.`, null, 'в долгу');
  }
  // what they want for themselves
  for (const x of a.goals || []) {
    if (x.end) continue;
    if (x.k === 'power') add(58, 'goal', 'Придёт день — и мне держать слово на сходе.', x.ev, 'хочет власти');
    else if (x.k === 'match') add(58, 'goal', `Хочу выдать ${x.dName || 'дочь'} за сына вождя. Тогда и наш род поднимется.`, x.ev, 'задумал выгодную партию');
    else if (x.k === 'return') add(56, 'goal', 'Тянет меня назад, туда, откуда ушёл. Не тут моё место.', x.ev, 'хочет вернуться');
    else if (x.k === 'house') add(62, 'goal', 'Отцовский дом у нас отняли. Верну, чего бы ни стоило.', x.ev, 'хочет вернуть отцовский дом');
  }
  // the chief and how the village is ruled
  if (g && L && !lead) {
    const why = resWhy(S, a);
    if ((a.intr || 0) > 2) add(62, 'leader', `Пора бы «${g.name}» другого вождя. Я не ${f ? 'одна' : 'один'} так думаю.`, null, 'плетёт интриги против вождя');
    else if (why.length && (a.res || 0) > 0.35) add(52, 'leader', voiceGrudge(why[0][0], L, f), why[0][1], (f ? 'недовольна' : 'недоволен') + ' вождём');
  }
  if (g && g.lord) { const lord = S._g.get(g.lord); if (lord) add(lead ? 62 : 44, 'tribute', `Каждый год возим дань в «${lord.name}». Сколько можно?`, null, 'деревня платит дань'); }
  if (lead && g.site) { const K = BUILD_KINDS[g.site.kind]; add(45, 'build', `Достроим ${K ? K.word.replace(/ня$/, 'ню').replace(/а$/, 'у') : 'начатое'} — тогда заживём.`, null, 'деревня строится'); }
  // the people closest to them
  for (const [id, b] of Object.entries(a.bonds || {})) {
    const o = S._a.get(+id); if (!o) continue;
    if (b[0] === 'love') add(50, 'love', voicePick(a, S, [`${o.name} из головы не идёт.`, `Как ${o.name} мимо пройдёт — сердце в пятки.`], 1), b[5], 'влюблен' + (f ? 'а' : ''));
    else if (b[0] === 'enemy') add(57, 'enemy', `С ${nameCase(o, 'instrumental')} нам на одной земле тесно${b[3] ? `: ${b[3]}` : ''}.`, b[5], 'вражда');
    else if (b[0] === 'rival') add(40, 'enemy', `${o.name} всё норовит меня обойти.`, b[5], 'соперничество');
    else if (b[0] === 'mentor') add(34, 'mentor', `Учусь у ${nameCase(o, 'genitive')}. Руки у ${o.sex === 'f' ? 'неё' : 'него'} золотые.`, b[5], 'учится ремеслу');
  }
  if (a.preg) add(54, 'child', 'Жду ребёнка. Лишь бы зима была сытая.', null, 'ждёт ребёнка');
  if (g && g.home && !a.shel) add(a.shelter ? (season === 0 ? 66 : 48) : 64, 'roof', a.shelter ? 'Живём в шалаше. Ветер насквозь — до зимы бы избу.' : 'Своего угла нет. Где ночь застанет, там и сплю.', null, a.shelter ? 'живёт в шалаше' : 'без крыши');
  // signs, the old shore, the island's memory
  const om = (S.omens || []).filter(o => S.tick - o.t < 360).pop();
  if (om) add(47, 'omen', om.k === 'comet' ? `Видел${f ? 'а' : ''} хвостатую звезду над морем. Не к добру это.` : om.k === 'plague' ? 'Мор — это нам за грехи. Боги не просто так гневаются.' : 'Засуха — знак. Кто-то прогневил богов, а платим все.', om.ev, 'недавнее знамение');
  const hl = a.born !== 'child' && (S.homelands || []).find(h => h.id === a.homeland);
  const key = hl && (ORIGINS[hl.origin] || {}).shore, C = key && S.circle ? S.circle[key] : null;
  if (C && S.tick - C.t < 720 && CIRCLE[key] && CIRCLE[key][C.s]) add(42, 'circle', `С родины вести: ${CIRCLE[key][C.s]}.`, null, 'вести со старого берега');
  if (a.born !== 'child' && a.born !== 'out' && a.age > 45) add(36, 'memory', 'Я ещё помню, как наша лодка ткнулась в этот берег. Тут тогда один лес стоял.', null, 'из первых поселенцев');
  if (g && g.home && g.oldTales) for (const p of S.places || []) {
    const tl = p.old && g.oldTales[p.id];
    if (tl && OLD_TALE[tl.v]) { add(34, 'old', `Про ${p.name} у нас говорят: ${OLD_TALE[tl.v]}.`, p.ev, 'след Прежних рядом'); break; }
  }
  // the day's work: always there to say
  const work = VOICE_WORK[a.job] || VOICE_WORK.home, row = work[Math.min(work.length - 1, work.length === 4 ? season : 0)];
  add(10, 'work', voicePick(a, S, row, 2), null, 'дневная работа');
  // matters of equal weight take turns from person to person and month to month
  for (const c of out) if (c.score < 85) c.score += (hash01((a.id | 0) * 31 + c.topic.length * 7 + Math.floor(S.tick / 30) * 13 + c.score) - 0.5) * 14;
  out.sort((x, y) => y.score - x.score);
  return out;
}
// a grudge in the person's own words: «вождь забирает себе 32% общего урожая» → «Вождь Ромир треть урожая себе гребёт»
const VOICE_PART = p => p >= 45 ? 'половину' : p >= 30 ? 'треть' : p >= 20 ? 'четверть' : 'пятую часть';
function voiceGrudge(w, L, f) {
  const take = /(\d+)% общего урожая/.exec(w);
  if (take) return `Вождь ${L.name} ${VOICE_PART(+take[1])} урожая себе гребёт. Терпим, да долго ли?`;
  if (/своего поля нет/.test(w)) return `Своего поля нет, батрачу на чужом. Разве за этим мы сюда плыли?`;
  if (/с вождём вражда/.test(w)) return `С вождём у меня счёты: ${w.replace(/^с вождём вражда:\s*/, '')}. Такое не забывают.`;
  return `Не по правде у нас: ${w}. Терпим, да долго ли?`;
}
// what the person says: the i-th most pressing matter (a second click asks about the next one)
function voiceOf(S, who, i = 0) {
  const a = typeof who === 'object' ? who : S._a.get(who);
  if (!a) return null;
  const all = voiceConcerns(S, a);
  // the same matter is not said twice in a row in different words
  const seen = new Set(), list = all.filter(c => !seen.has(c.topic) && seen.add(c.topic));
  const c = list[((i % list.length) + list.length) % list.length];
  const g = a.group != null ? S._g.get(a.group) : null, ks = new Set(((g && g.sayings) || []).map(x => x.k));
  const sk = VOICE_SAYING[c.topic];
  const saying = sk && ks.has(sk) ? SAYINGS[sk].text : null;
  return { text: c.text, topic: c.topic, why: c.why, ev: c.ev, saying, i: ((i % list.length) + list.length) % list.length, n: list.length, topics: list.map(x => x.topic) };
}
