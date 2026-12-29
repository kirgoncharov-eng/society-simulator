/* ---------- КМ11.4 Память построек, берег в разные годы и 3D-подсказки ---------- */
// Pure view/rendering layer — reads S without mutating state.
// Uses Package 0 shared instanced pools (+0 WebGL draw calls).

function buildingLineIds3D(W0) {
  const set = new Set();
  const H = W0 && W0.hero;
  if (!H) return set;
  if (H.id != null) set.add(H.id);
  for (const x of H.line || []) {
    if (x && x.id != null) set.add(x.id);
  }
  return set;
}

function heroOwnBuildingWord3D(word) {
  const w = String(word || 'постройка').trim();
  if (/^свой /i.test(w)) return `Ваш ${w.slice(5)}`;
  if (/^своя /i.test(w)) return `Ваша ${w.slice(5)}`;
  if (/^своё /i.test(w)) return `Ваше ${w.slice(5)}`;
  if (/^(углежоги|качели)$/i.test(w)) return `Ваши ${w}`;
  if (/^(святилище|кладбище|место схода|городище|ристалище|(?:новое )?поле)$/i.test(w)) return `Ваше ${w}`;
  if (/^(часовня|молельня|яма|постройка|перестройка|починка|ткацкая)\b|(баня|землянка|изба|заимка|клеть|пивоварня|мастерская|ткацкая|коптильня|корчма|пристань|лодка|печь|кузня|солеварня|мельница|пасека|вышка|купель|дорога|ограда|лавка|площадка)$/i.test(w)) {
    return `Ваша ${w}`;
  }
  return `Ваш ${w}`;
}

function buildingOwnerTag3D(W0, b, gid) {
  if (!W0 || !b || !W0.hero || W0.hero.dead) return null;
  const hId = W0.hero.id;
  const line = buildingLineIds3D(W0);
  if (b.approvedBy === hId) return 'hero';
  if (b.approvedBy != null && line.has(b.approvedBy)) return 'line';
  if (b.owner?.type === 'family' && b.owner.id === hId) return 'hero';
  if (b.owner?.type === 'family' && b.owner.id != null && line.has(b.owner.id)) return 'line';
  const F = W0.hero.fall;
  if (F && Array.isArray(F.builds) && F.builds.includes(b.id)) return 'hero';
  if (gid != null && typeof SIM !== 'undefined' && typeof SIM.builtView === 'function') {
    const bv = SIM.builtView(W0, gid, b.id);
    if (bv && bv.mine) return 'hero';
  }
  return null;
}

function buildingAgeYears3D(W0, tickBuilt) {
  if (!W0 || tickBuilt == null) return 0;
  return Math.max(0, Math.floor(((W0.tick || 0) - tickBuilt) / 360));
}

function buildingAgeWords3D(ageY) {
  if (ageY <= 0) return 'поставлено в этом году';
  const w = typeof yearsW === 'function' ? yearsW(ageY) : `${ageY} л.`;
  return `стоит ${w}`;
}

function personNameAndVerb3D(W0, id) {
  if (id == null || !W0) return null;
  const p = (W0._a && W0._a.get(id)) || (typeof SIM !== 'undefined' && typeof SIM.personOf === 'function' ? SIM.personOf(W0, id) : null);
  if (!p || !p.name) return null;
  return { name: p.name, verb: p.sex === 'f' ? 'велела' : 'велел', alive: !!(W0._a && W0._a.get(id)) };
}

/* ---------- 1. «Один берег в разные годы» (First Landing & coastal village shores, +0 draw calls) ---------- */
function firstLandingOrigin3D(W0) {
  if (!W0 || !Array.isArray(W0.boats)) return null;
  return W0.boats.find(b => b && b.t === 0 && !b.out) || null;
}

function landingShoreEra3D(W0) {
  const yr = Math.floor(((W0 && W0.tick) || 0) / 360);
  if (yr < 5) return 0;
  if (yr < 15) return 1;
  if (yr < 30) return 2;
  return 3;
}

function shoreEvolutionSig3D(W0) {
  if (!W0) return '';
  const l0 = firstLandingOrigin3D(W0);
  const parts = [l0 ? `L${landingShoreEra3D(W0)}` : ''];
  for (const g of W0.groups || []) {
    if (!g || g.dead || !g.home || !g.landing) continue;
    const ageY = Math.max(0, ((W0.tick || 0) - (g.founded || 0)) / 360);
    const era = ageY < 5 ? 0 : ageY < 15 ? 1 : ageY < 30 ? 2 : 3;
    parts.push(`${g.id}:${era}`);
  }
  return parts.join(',');
}

function buildLandingShore3D(kit, W0, season, P, lod, nightGlow, bonfires) {
  if (!kit || !W0 || lod < 1) return;
  const T = kit.T;
  const { woodCyl, woodBox, stoneBox, stoneCyl, accentBox, glowBox } = kit.pools;
  const winter = season === 0;
  const agedWood = new T.Color(winter ? 0x7b7870 : 0x6f685c);
  const warmWood = new T.Color(winter ? 0x8d765a : 0x936e47);
  const stoneC = new T.Color(winter ? 0x9aa2a8 : 0x86847a);
  const mossStone = new T.Color(winter ? 0x7e8886 : 0x6c775c);

  // A. First Landing shore evolution across decades (Year 0 camp → path & woodpile → jetty → memorial cairn)
  const b0 = firstLandingOrigin3D(W0);
  if (b0) {
    const era = landingShoreEra3D(W0);
    const lx = b0.x1, lz = b0.y1;
    const ang = Math.atan2(b0.y1 - b0.y0, b0.x1 - b0.x0);
    const ux = Math.cos(ang), uz = Math.sin(ang); // pointing inland
    const px = -uz, pz = ux; // along shore

    const safeAdd = (x, z, fn) => {
      const y = gh(x, z);
      if (y < WATER_Y + 0.25) return;
      if (typeof isPointInsideBuilding3D === 'function' && isPointInsideBuilding3D(x, z, 1.4)) return;
      fn(y);
    };

    if (era === 0) {
      // Years 0-4: first beach camp firepit, salvaged crates & two mooring stakes
      safeAdd(lx + ux * 7.5 + px * 4.2, lz + uz * 7.5 + pz * 4.2, y => {
        stoneCyl.add(lx + ux * 7.5 + px * 4.2, y + 0.24, lz + uz * 7.5 + pz * 4.2, 2.3, 0.48, 2.3, 0.3, stoneC);
        if (nightGlow || winter) {
          fireAt3D(lx + ux * 7.5 + px * 4.2, y + 0.45, lz + uz * 7.5 + pz * 4.2, 0.95);
          kit.smokes.push([lx + ux * 7.5 + px * 4.2, y + 1.5, lz + uz * 7.5 + pz * 4.2, 0.52]);
          if (bonfires) bonfires.push([lx + ux * 7.5 + px * 4.2, y + 0.95, lz + uz * 7.5 + pz * 4.2, 0.55]);
        }
      });
      safeAdd(lx + ux * 5.2 - px * 5.8, lz + uz * 5.2 - pz * 5.8, y => {
        woodBox.add(lx + ux * 5.2 - px * 5.8, y + 0.62, lz + uz * 5.2 - pz * 5.8, 2.2, 1.25, 1.6, -ang + 0.2, warmWood);
        woodBox.add(lx + ux * 6.8 - px * 4.1, y + 0.48, lz + uz * 6.8 - pz * 4.1, 1.5, 0.95, 1.4, -ang - 0.4, P.plank);
      });
      for (const s of [-1, 1]) {
        const mx = lx - ux * 2.0 + px * s * 6.5, mz = lz - uz * 2.0 + pz * s * 6.5;
        const my = Math.max(WATER_Y + 0.1, gh(mx, mz));
        woodCyl.add(mx, my + 1.15, mz, 0.34, 2.4, 0.34, 0, warmWood);
      }
    } else if (era === 1) {
      // Years 5-14: mossy stone fire ring, drying rack & stacked shore timber
      safeAdd(lx + ux * 7.5 + px * 4.2, lz + uz * 7.5 + pz * 4.2, y => {
        stoneCyl.add(lx + ux * 7.5 + px * 4.2, y + 0.22, lz + uz * 7.5 + pz * 4.2, 2.4, 0.44, 2.4, 0.3, mossStone);
      });
      safeAdd(lx + ux * 6.0 - px * 6.4, lz + uz * 6.0 - pz * 6.4, y => {
        const rx = lx + ux * 6.0 - px * 6.4, rz = lz + uz * 6.0 - pz * 6.4;
        woodCyl.add(rx - px * 2.1, y + 1.65, rz - pz * 2.1, 0.26, 3.3, 0.26, 0, P.palisade);
        woodCyl.add(rx + px * 2.1, y + 1.65, rz + pz * 2.1, 0.26, 3.3, 0.26, 0, P.palisade);
        woodBox.add(rx, y + 3.1, rz, 4.8, 0.28, 0.32, -ang + Math.PI * 0.5, warmWood);
      });
      for (let i = 0; i < 3; i++) {
        const sx = lx + ux * (4.5 + i * 3.8), sz = lz + uz * (4.5 + i * 3.8);
        safeAdd(sx, sz, y => {
          stoneBox.add(sx, y + 0.14, sz, 2.1, 0.28, 1.5, -ang + (i % 2 ? 0.15 : -0.15), mossStone);
        });
      }
    } else {
      // Years 15+ (era 2 & 3): weathered timber slipway/jetty + bollards; era 3 adds mossy landing cairn & dusk lantern
      const deckCol = era >= 3 ? agedWood : warmWood;
      for (let i = 0; i < 4; i++) {
        const d = -6.5 + i * 3.6;
        const jx = lx + ux * d, jz = lz + uz * d;
        const jy = Math.max(WATER_Y + 0.72, gh(jx, jz) + 0.52);
        woodBox.add(jx, jy, jz, 3.5, 0.44, 4.4, -ang, deckCol);
        if (i === 0 || i === 3) {
          for (const s of [-1, 1]) {
            const bx = jx + px * s * 2.05, bz = jz + pz * s * 2.05;
            woodCyl.add(bx, jy - 0.35, bz, 0.38, 2.8, 0.38, 0, agedWood);
          }
        }
      }
      if (era >= 3) {
        // Memorial standing stone cairn on high bank marking the First Landing
        const cx = lx + ux * 11.2 + px * 5.2, cz = lz + uz * 11.2 + pz * 5.2;
        safeAdd(cx, cz, y => {
          stoneCyl.add(cx, y + 0.55, cz, 3.1, 1.1, 3.1, 0.2, mossStone);
          stoneBox.add(cx, y + 2.45, cz, 1.45, 3.4, 0.95, -ang + 0.3, stoneC, 0.04, -0.05);
          if (nightGlow) {
            const ltx = lx + ux * 5.5 - px * 3.4, ltz = lz + uz * 5.5 - pz * 3.4, lty = gh(ltx, ltz);
            if (lty >= WATER_Y + 0.35) {
              woodCyl.add(ltx, lty + 2.4, ltz, 0.28, 4.8, 0.28, 0, agedWood);
              fireAt3D(ltx, lty + 4.7, ltz, 0.62);
            }
          }
        });
      }
    }
  }

  // B. Coastal village shores (g.landing) aging with each village's decades
  for (const g of W0.groups || []) {
    if (!g || g.dead || !g.home || !g.landing) continue;
    const ageY = Math.max(0, ((W0.tick || 0) - (g.founded || 0)) / 360);
    const era = ageY < 5 ? 0 : ageY < 15 ? 1 : ageY < 30 ? 2 : 3;
    const lx = g.landing.x, lz = g.landing.y;
    // Skip if right on top of the first landing spot
    if (b0 && Math.hypot(lx - b0.x1, lz - b0.y1) < 18) continue;
    const dHome = Math.hypot(g.home.x - lx, g.home.y - lz) || 1;
    const ux = (g.home.x - lx) / dHome, uz = (g.home.y - lz) / dHome; // inland toward village
    const px = -uz, pz = ux;
    const ang = Math.atan2(uz, ux);
    const col = era >= 3 ? agedWood : warmWood;

    if (era === 0) {
      // Simple beached log skids & 2 mooring posts
      for (const s of [-1, 1]) {
        const mx = lx + px * s * 3.8, mz = lz + pz * s * 3.8;
        const my = Math.max(WATER_Y + 0.15, gh(mx, mz));
        woodCyl.add(mx, my + 0.95, mz, 0.30, 2.0, 0.30, 0, warmWood);
      }
    } else if (era === 1) {
      // Mooring posts + timber landing planks + shore drying frame
      for (let i = 0; i < 2; i++) {
        const jx = lx + ux * (-2.2 + i * 3.4), jz = lz + uz * (-2.2 + i * 3.4);
        const jy = Math.max(WATER_Y + 0.58, gh(jx, jz) + 0.38);
        woodBox.add(jx, jy, jz, 3.2, 0.36, 3.4, -ang, warmWood);
      }
      const rx = lx + ux * 5.8 + px * 4.8, rz = lz + uz * 5.8 + pz * 4.8, ry = gh(rx, rz);
      if (ry >= WATER_Y + 0.35 && (!isPointInsideBuilding3D || !isPointInsideBuilding3D(rx, rz, 1.5))) {
        woodCyl.add(rx - px * 1.6, ry + 1.45, rz - pz * 1.6, 0.22, 2.9, 0.22, 0, P.palisade);
        woodCyl.add(rx + px * 1.6, ry + 1.45, rz + pz * 1.6, 0.22, 2.9, 0.22, 0, P.palisade);
        woodBox.add(rx, ry + 2.75, rz, 3.7, 0.24, 0.26, -ang + Math.PI * 0.5, warmWood);
      }
    } else {
      // Era 2 & 3: full timber jetty with bollards; era 3 adds stone abutment & dusk harbor lantern
      for (let i = 0; i < 3; i++) {
        const jx = lx + ux * (-4.8 + i * 3.6), jz = lz + uz * (-4.8 + i * 3.6);
        const jy = Math.max(WATER_Y + 0.68, gh(jx, jz) + 0.45);
        woodBox.add(jx, jy, jz, 3.5, 0.42, 4.0, -ang, col);
        if (i === 0 || i === 2) {
          for (const s of [-1, 1]) {
            woodCyl.add(jx + px * s * 1.9, jy - 0.3, jz + pz * s * 1.9, 0.34, 2.6, 0.34, 0, agedWood);
          }
        }
      }
      if (era >= 3) {
        const ax = lx + ux * 4.8, az = lz + uz * 4.8, ay = gh(ax, az);
        if (ay >= WATER_Y + 0.25) {
          stoneBox.add(ax, ay + 0.42, az, 3.4, 0.85, 4.6, -ang, mossStone);
          if (nightGlow) {
            const bx = ax + px * 2.4, bz = az + pz * 2.4;
            woodCyl.add(bx, ay + 2.4, bz, 0.28, 4.6, 0.28, 0, agedWood);
            fireAt3D(bx, ay + 4.6, bz, 0.6);
          }
        }
      }
    }
  }
}

/* ---------- 2. 3D Hover Memory Tooltip (.v3tip) ---------- */
function buildHoverTipHtml3D(W0, hit) {
  if (!W0 || !hit) return '';
  const hero = typeof heroA === 'function' ? heroA() : null;
  const campOn = typeof heroOn === 'function' && heroOn();

  if (hit.kind === 'build') {
    const g = W0._g && W0._g.get(hit.gid);
    const b = g && (g.builds || []).find(x => x.id === hit.bid);
    if (!g || !b) return '';
    const word = typeof thingWord === 'function' ? thingWord(b.kind) : b.kind;
    const capW = word ? word[0].toUpperCase() + word.slice(1) : 'Постройка';
    const bv = campOn && typeof SIM !== 'undefined' && typeof SIM.builtView === 'function' ? SIM.builtView(W0, g.id, b.id) : null;
    const tag = campOn ? buildingOwnerTag3D(W0, b, g.id) : null;
    const yrB = Math.floor((b.built || 0) / 360);
    const ageY = buildingAgeYears3D(W0, b.built);
    const who = personNameAndVerb3D(W0, b.approvedBy);

    const title = tag === 'hero'
      ? `★ ${bv && bv.mine ? (bv.mine[0].toUpperCase() + bv.mine.slice(1)) : heroOwnBuildingWord3D(word)}`
      : tag === 'line' ? `★ ${capW} рода` : `${capW} · «${g.name}»`;
    if (bv && bv.mine && bv.line) {
      return `<b>${esc(title)}</b><span>${esc(bv.line)}</span>`;
    }
    const subParts = [];
    if (b.state === 'ruin') subParts.push('развалины');
    else if (b.state === 'burned') subParts.push('сгорела');
    else if ((b.wear || 0) > 0.72) subParts.push('обветшала');

    if (tag === 'hero' && b.approvedBy === hero?.id) {
      subParts.push(`по вашему приказу в ${yrB}-м году`);
    } else if (who) {
      subParts.push(`${who.verb} ${who.name} в ${yrB}-м году`);
    } else if (b.built != null) {
      subParts.push(`с ${yrB}-го года`);
    }
    if (b.state !== 'ruin' && b.state !== 'burned') subParts.push(buildingAgeWords3D(ageY));
    return `<b>${esc(title)}</b><span>${esc(subParts.join(' · '))}</span>`;
  }

  if (hit.kind === 'house') {
    const g = W0._g && W0._g.get(hit.gid);
    const hh = g && (g.houses || []).find(x => x.id === hit.hid);
    if (!g || !hh) return '';
    const isHeroHouse = campOn && hero && hero.house === hh.id && hero.group === g.id;
    const yrB = Math.floor((hh.built || 0) / 360);
    const ageY = buildingAgeYears3D(W0, hh.built);
    const own = hh.owner != null ? personNameAndVerb3D(W0, hh.owner) : null;
    const gen = hh.gen && hh.gen > 1 ? `${hh.gen}-й дом на дворе` : '';
    const title = isHeroHouse ? '⌂ Ваш двор' : own ? `Двор ${own.name}` : `Изба · «${g.name}»`;
    const isRuined = !!(hh.ruined || hh.ruin || hh.rot);
    const sub = isRuined
      ? ((hh.rotted || hh.rot) ? 'развалины старой избы' : 'погорелец')
      : [`с ${yrB}-го года`, buildingAgeWords3D(ageY), gen].filter(Boolean).join(' · ');
    return `<b>${esc(title)}</b><span>${esc(sub)}</span>`;
  }

  if (hit.kind === 'site') {
    const g = W0._g && W0._g.get(hit.gid);
    const st = g && g.site;
    if (!g || !st) return '';
    const word = typeof thingWord === 'function' ? thingWord(st.hk || st.kind) : st.kind;
    const pct = Math.min(100, Math.round(100 * (st.prog || 0) / Math.max(1, st.need || 1)));
    const byHero = campOn && hero && st.orderedBy === hero.id;
    const canHelp = campOn && hero && hero.group === g.id && st.kind !== 'field' && st.kind !== 'clear';
    return `<b>Строят ${esc(word)}</b><span>готово ${pct} из 100${byHero ? ' · по вашему приказу' : ''}${canHelp ? ' · нажмите, чтобы подсобить' : ''}</span>`;
  }

  if (hit.kind === 'fishSpot' && hit.spot) {
    const sp = hit.spot;
    const nm = (typeof RIVER_SPOT_CAP !== 'undefined' && RIVER_SPOT_CAP[sp.kind]) || sp.label || 'Рыбное место';
    const rich = typeof riverSpotRichnessWord === 'function' ? riverSpotRichnessWord(sp) : 'рыбное место';
    const closed = W0.frozen ? 'река подо льдом' : W0.weather?.kind === 'storm' ? 'буря на воде' : 'нажмите, чтобы порыбачить';
    return `<b>${esc(nm)} · рыбное место</b><span>${esc(rich)} · ${esc(closed)}</span>`;
  }

  if (hit.kind === 'place') {
    const p = (W0.places || []).find(x => x.id === hit.id);
    if (!p) return '';
    // КМ11.3: respect fog-of-war until the hero visits the place
    if (campOn && typeof SIM !== 'undefined' && typeof SIM.placeFound === 'function' && !SIM.placeFound(W0, p.id)) {
      const near = typeof SIM.findNear === 'function' ? SIM.findNear(W0, 999).find(z => z.key === 'p' + p.id) : null;
      const heard = near && near.heard ? `Слышали о «${near.heard}», но не бывали` : 'Что здесь — узнаешь, только придя';
      const distTxt = near && near.km != null ? ` · ${String(near.km).replace('.', ',')} км ${near.dir}` : '';
      return `<b>Место, где вы не бывали</b><span>${esc(heard + distTxt)}</span>`;
    }
    const kindTxt = { ring: 'Каменный круг Прежних', mound: 'Курган Прежних', ford: 'Старый брод Прежних', spring: 'Запертый родник Прежних' }[p.old] || 'Памятное место';
    const extra = [];
    if (p.seal) {
      const sm = { sealed: 'завален камнями', digging: 'камни разбирают', fresh: 'пресный ключ', bitter: 'горькая вода', salt: 'солёная вода' }[p.seal.st];
      if (sm) extra.push(sm);
    }
    if (p.defiled) extra.push('осквернено');
    else if (p.sacred) extra.push('святое место');
    return `<b>${esc(p.name || kindTxt)}</b><span>${esc([kindTxt, ...extra].join(' · '))}</span>`;
  }

  if (hit.kind === 'landing') {
    const yr = Math.floor((W0.tick || 0) / 360);
    const era = landingShoreEra3D(W0);
    const eraTxt = [
      'обломки первых лодок и кострище',
      'натоптанный сход от берега',
      'старые мостки на месте высадки',
      'памятный камень и старый причал'
    ][era];
    return `<b>Берег первой высадки</b><span>${yr > 0 ? `год ${yr} · ` : ''}${esc(eraTxt)}</span>`;
  }

  return '';
}

function updateHoverTip3D(html, clientX, clientY) {
  let el = $('v3tip');
  if (!html || !plate) {
    if (el) el.hidden = true;
    return;
  }
  const modalOpen = document.querySelector('.modal-back:not([hidden]), #campChoice:not([hidden]), #campDeath:not([hidden]), #dayScenePop:not([hidden])');
  if (modalOpen) {
    if (el) el.hidden = true;
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'v3tip';
    el.className = 'v3tip';
    plate.appendChild(el);
  }
  const r = plate.getBoundingClientRect();
  const lx = Math.max(110, Math.min(r.width - 110, clientX - r.left));
  const ly = Math.max(54, Math.min(r.height - 24, clientY - r.top - 18));
  if (el._html !== html) {
    el.innerHTML = html;
    el._html = html;
  }
  el.style.left = `${lx.toFixed(0)}px`;
  el.style.top = `${ly.toFixed(0)}px`;
  el.hidden = false;
}

function hideHoverTip3D() {
  const el = $('v3tip');
  if (el) el.hidden = true;
}

/* ---------- 3. 3D Landmark Plaques for Hero's Ordered & Dynasty Buildings ---------- */
function appendHeroLandmarkLabels3D(W0, w, h, placed3D, out, hit3D) {
  if (!W0 || !V3 || !V3.cam || !V3.ctl) return;
  if (typeof heroOn !== 'function' || !heroOn()) return;
  const dist = V3.cam.position.distanceTo(V3.ctl.target);
  if (dist > 340) return;

  const v = new THREE.Vector3();
  const shown = [];
  for (const g of W0.groups || []) {
    if (!g || g.dead || !g.home) continue;
    for (const b of g.builds || []) {
      if (!b || b.state === 'ruin' || b.state === 'burned') continue;
      const tag = buildingOwnerTag3D(W0, b, g.id);
      if (!tag) continue;
      const word = typeof thingWord === 'function' ? thingWord(b.kind) : b.kind;
      const capW = word ? word[0].toUpperCase() + word.slice(1) : 'Постройка';
      const yrB = Math.floor((b.built ?? b.started ?? 0) / 360);
      const yrTag = b.state === 'building' ? 'строится' : `г.${yrB}`;
      const label = tag === 'hero' ? `★ ${heroOwnBuildingWord3D(word)} · ${yrTag}` : `★ ${capW} рода · ${yrTag}`;
      shown.push({ g, b, label, tag });
    }
  }
  if (!shown.length) return;

  for (const item of shown.slice(0, 6)) {
    const by = gh(item.b.x, item.b.y) + 12.5;
    v.set(item.b.x, by, item.b.y).project(V3.cam);
    if (v.z > 1 || Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.02) continue;
    const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
    if (sy < 92 || sy > h - 78) continue;
    const bw = Math.max(96, item.label.length * 6.8 + 18), bh = 22;
    let chosen = null;
    for (const [ox, oy] of [[0, 0], [0, -26], [0, 26], [48, -16], [-48, -16], [0, -52], [0, 52], [72, 0], [-72, 0]]) {
      const px = sx + ox, py = sy + oy;
      if (py < 92 || py > h - 78 || px - bw * 0.5 < 8 || px + bw * 0.5 > w - 8) continue;
      const x1 = px - bw * 0.5, y1 = py - bh, x2 = px + bw * 0.5, y2 = py + 4;
      if (!hit3D(x1, y1, x2, y2, 4)) {
        chosen = { px, py, x1, y1, x2, y2 };
        break;
      }
    }
    if (!chosen) continue;
    placed3D.push({ x1: chosen.x1, y1: chosen.y1, x2: chosen.x2, y2: chosen.y2 });
    out.push(`<span class="l3bmem${item.tag === 'hero' ? ' is-hero' : ''}" data-bcard="${item.g.id}:${item.b.id}" style="left:${chosen.px.toFixed(0)}px;top:${chosen.py.toFixed(0)}px" title="Открыть карточку постройки">${esc(item.label)}</span>`);
  }
}

/* ---------- 4. Aged Palette Derivation for renderBuilding3D (+0 draw calls, never mutates P!) ---------- */
function agedBuildingPalette3D(kit, item, W0, P) {
  if (!kit || !item || !W0 || !P || item.built == null) return P;
  if (item.ruined || item.state === 'ruin' || item.state === 'burned') return P;
  const ageY = Math.max(0, ((W0.tick || 0) - item.built) / 360);
  if (ageY >= 3.5 && ageY < 12) return P;
  const T = kit.T;
  const out = { ...P };
  const tint = (col, targetHex, k) => {
    if (!col || typeof col.clone !== 'function') return col;
    return col.clone().lerp(new T.Color(targetHex), k);
  };
  if (ageY < 3.5) {
    // Fresh honey-pine timber
    const k = Math.max(0, 1 - ageY / 3.5) * 0.22;
    out.logWall = tint(P.logWall, 0xd8b27c, k);
    out.plank = tint(P.plank, 0xddb982, k);
    out.thatch = tint(P.thatch, 0xe8cc84, k * 0.7);
  } else {
    // Weathered silver-grey aged wood & mossy roof (12..45 years)
    const k = Math.min(1, (ageY - 12) / 33) * 0.34;
    out.logWall = tint(P.logWall, 0x67655e, k);
    out.plank = tint(P.plank, 0x6c685f, k);
    out.thatch = tint(P.thatch, 0x6e6f58, k * 0.85);
    out.shingle = tint(P.shingle, 0x5c6058, k * 0.75);
  }
  return out;
}
