// Ж4: a village seen from above, as it stands now and as the elder's plan would set it on the same ground.
// Left: the real houses, yards, buildings, fields and trails of the chosen village. Right: a sketch (not the engine yet)
// of the same number of yards on plots of one width along a street that bends with the land, a square with the well
// and the shrine, common buildings at the square and the ends of the street, trails ending where the street ends.
// Usage: node tools/village-sketch.mjs [seed=84190] [year=80] [--village=ID] [--out=docs/screenshots/zh4-sketch.svg]
//   --engine=PATH --panel   write only the left panel ("now") of that engine build as JSON (for a before → after)
//   --compose=A.json,B.json write the two panels side by side to --out
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const flag = name => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1];
if (flag('compose')) {
  const [A, B] = flag('compose').split(',').map(f => JSON.parse(readFileSync(f, 'utf8'))), out = flag('out');
  const head = (x, p) => `<text x="${x}" y="22" font-size="16" font-weight="600" fill="#2b2419">${p.title}</text><text x="${x}" y="40" font-size="11.5" fill="#5a4e3c">${p.sub}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="640" font-family="Helvetica, Arial, sans-serif" style="background:#f6f1e4">
${head(20, A)}${head(560, B)}
<g transform="translate(20,52)"><clipPath id="c1"><rect width="520" height="520"/></clipPath><g clip-path="url(#c1)">${A.body}</g><rect width="520" height="520" fill="none" stroke="#5a4e3c"/></g>
<g transform="translate(560,52)"><clipPath id="c2"><rect width="520" height="520"/></clipPath><g clip-path="url(#c2)">${B.body}</g><rect width="520" height="520" fill="none" stroke="#5a4e3c"/></g>
<text x="20" y="595" font-size="11.5" fill="#5a4e3c">Жёлтое — дом, светло-коричневое — клеть и хлев, синее — колодец, серое — кузня, бурое — тропы и дороги, бежевое — улица и площадь, полосы — поля.</text>
<text x="20" y="613" font-size="11.5" fill="#5a4e3c">Обе панели — настоящий движок, тот же остров и тот же год. Миры расходятся с первых лет, поэтому самая большая деревня в них разная.</text>
</svg>`;
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, svg); console.log('→', out); process.exit(0);
}
const SIM = require(flag('engine') ? resolve(flag('engine')) : '../dist/sim.cjs');
const nums = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number);
const SEED = nums[0] || 84190, YEAR = nums[1] || 80, OUT = flag('out') || `docs/screenshots/zh4-sketch-${SEED}.svg`;
const N = 50, CS = 20;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cellAt = (x, y) => Math.floor(y / CS) * N + Math.floor(x / CS);

const S = SIM.newWorld(SEED, {});
while (S.tick < YEAR * 360 + 200) SIM.step(S);
const live = S.groups.filter(g => !g.dead && g.home && g.houses.some(h => !h.ruined));
const g = flag('village') ? S._g.get(Number(flag('village'))) : live.sort((a, b) => b.houses.filter(h => !h.ruined).length - a.houses.filter(h => !h.ruined).length)[0];
const houses = g.houses.filter(h => !h.ruined);
const builds = g.builds.filter(b => b.state !== 'ruin');
const leader = S._a.get(g.leader);

// ---------- the window: the village and a margin ----------
const reach = Math.min(190, Math.max(70, ...houses.map(h => dist(h, g.home) + 25), ...builds.filter(b => b.kind !== 'bridge' && b.kind !== 'palisade').map(b => dist(b, g.home) + 20)));
const X0 = g.home.x - reach, Y0 = g.home.y - reach, SPAN = reach * 2, PX = 520 / SPAN;
const sx = x => ((x - X0) * PX).toFixed(1), sy = y => ((y - Y0) * PX).toFixed(1);
const pts = p => (Array.isArray(p) && typeof p[0] === 'number' ? p.reduce((o, v, i) => (i % 2 ? o[o.length - 1].y = v : o.push({ x: v }), o), []) : p);

const TER = { s: '#9cc7d8', w: '#7fb6d6', b: '#e8dcae', h: '#b9b08f', r: '#c9d69a', g: '#d5dcaa', f: '#c3cf98' };
function ground() {
  let out = '';
  for (let j = Math.max(0, Math.floor(Y0 / CS)); j <= Math.min(N - 1, Math.floor((Y0 + SPAN) / CS)); j++)
    for (let i = Math.max(0, Math.floor(X0 / CS)); i <= Math.min(N - 1, Math.floor((X0 + SPAN) / CS)); i++) {
      const c = j * N + i, t = S.ter[c], f = S.forest?.[c] ?? 0;
      let fill = TER[t] || '#d5dcaa';
      if (t !== 's' && t !== 'w' && f >= SIM.FOREST_STAGE.young) fill = f >= SIM.FOREST_STAGE.old ? '#7f9a63' : '#9db27a';
      out += `<rect x="${sx(i * CS)}" y="${sy(j * CS)}" width="${(CS * PX + 0.5).toFixed(1)}" height="${(CS * PX + 0.5).toFixed(1)}" fill="${fill}"/>`;
      if (S.bridge?.[c]) out += `<rect x="${sx(i * CS + 6)}" y="${sy(j * CS)}" width="${(8 * PX).toFixed(1)}" height="${(CS * PX).toFixed(1)}" fill="#8a6b45"/>`;
    }
  return out;
}
function rect(r, fill, stroke = '#3b3024', sw = 0.8) {
  const a = r.angle ?? 0, c = Math.cos(a), s = Math.sin(a), w = r.width / 2, d = r.depth / 2;
  const P = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => `${sx(r.x + u * c - v * s)},${sy(r.y + u * s + v * c)}`);
  return `<polygon points="${P.join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}
function line(P, color, width, extra = '') {
  P = pts(P); if (!P || P.length < 2) return '';
  return `<polyline points="${P.map(p => `${sx(p.x)},${sy(p.y)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="${(width * PX).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
}
const fieldsSvg = () => g.fields.map(f => {
  const st = f.strip || { angle: 0, width: 7, length: 17 };
  return [-1, 0, 1].map(k => rect({ x: f.x - Math.sin(st.angle) * k * 6, y: f.y + Math.cos(st.angle) * k * 6, width: 17, depth: 5, angle: st.angle }, k ? '#d9c27a' : '#cbb266', '#a08a4a', 0.3)).join('');
}).join('');
const BUILD_FILL = { well: '#4f7fa8', shrine: '#b5838d', temple: '#b5838d', granary: '#c08a3e', smithy: '#5a5a5a', pier: '#8a6b45', palisade: '#6b4f2f', bridge: '#8a6b45' };
const WORD = Object.fromEntries(Object.entries(SIM.BUILD_KINDS).map(([k, v]) => [k, v.word]));

// ---------- now ----------
function nowPanel() {
  let s = ground() + fieldsSvg();
  for (const t of S.trails || []) {
    if (t.trace) continue;
    const P = pts(t.pts); if (!P?.some(p => dist(p, g.home) < reach * 1.3)) continue;
    s += line(P, '#9c7b52', Math.max(2, t.width), 'opacity="0.85"');
  }
  // the streets and the square of the village's plan, as the maps draw them (Ж4)
  const pg = SIM.planGeometry(S, g);
  if (pg?.common) s += `<circle cx="${sx(pg.common.x)}" cy="${sy(pg.common.y)}" r="${(pg.common.radius * PX).toFixed(1)}" fill="#d6b98a" stroke="#b89466" stroke-width="1"/>`;
  for (const p of pg?.paths || []) if (p.kind !== 'yard') s += line(p.points, '#b89466', p.width + 1) + line(p.points, '#d6b98a', p.width - 0.5);
  for (const b of builds) {
    if (b.kind === 'palisade') { for (const { a, b: e } of b.segments || b.layout?.segments || []) s += line([a, e], '#6b4f2f', 2.5); continue; }
    if (b.kind === 'bridge') continue;
    const [w, d] = [b.footprint?.width ?? b.width ?? SIM.BUILD_KINDS[b.kind]?.fp[0] ?? 8, b.footprint?.depth ?? b.depth ?? SIM.BUILD_KINDS[b.kind]?.fp[1] ?? 8];
    s += rect({ x: b.x, y: b.y, width: w, depth: d, angle: b.angle }, BUILD_FILL[b.kind] || '#a89070');
  }
  for (const h of houses) {
    for (const o of SIM.yardLayout(h).out) s += rect(o, '#c8a97a', '#3b3024', 0.5);
    s += rect({ x: h.x, y: h.y, width: h.footprint?.width ?? 10, depth: h.footprint?.depth ?? 10, angle: h.angle }, '#e9c46a');
  }
  return s;
}

// ---------- the elder's plan on the same ground ----------
const dry = (x, y) => { const t = S.ter[cellAt(x, y)]; return x > 12 && y > 12 && x < 988 && y < 988 && t !== 's' && t !== 'w'; };
const field = (x, y) => g.fields.some(f => f.c === cellAt(x, y));
const riverNear = (x, y) => { for (let a = 0; a < 8; a++) { const t = S.ter[cellAt(x + Math.cos(a * Math.PI / 4) * 14, y + Math.sin(a * Math.PI / 4) * 14)]; if (t === 'w') return true; } return false; };
const okSpot = (x, y, wide) => [[0, 0], [wide, 0], [-wide, 0], [0, wide], [0, -wide]].every(([u, v]) => dry(x + u, y + v) && !riverNear(x + u, y + v));
const GAP = 5, SETBACK = 11, HALF = 3;
const square = { x: g.home.x, y: g.home.y, r: 14 };
// a street grows from the square both ways a step at a time, turning up to 12° a step toward the ground that keeps
// a row of plots dry on both sides, and stops at water, at fields or at the length the village needs
function grow(dir, need) {
  const P = [{ x: square.x + Math.cos(dir) * square.r, y: square.y + Math.sin(dir) * square.r }];
  let a = dir;
  while (P.length * 8 < need) {
    let best = null;
    for (const turn of [0, -0.1, 0.1, -0.2, 0.2]) {
      const b = a + turn, q = { x: P.at(-1).x + Math.cos(b) * 8, y: P.at(-1).y + Math.sin(b) * 8 };
      const room = [-1, 1].filter(side => okSpot(q.x - Math.sin(b) * side * SETBACK, q.y + Math.cos(b) * side * SETBACK, 6)).length;
      if (!okSpot(q.x, q.y, 3)) continue;
      const v = room * 10 - Math.abs(turn) * 8 - (S.ter[cellAt(q.x, q.y)] === 'h' ? 4 : 0);
      if (!best || v > best.v) best = { v, q, b };
    }
    if (!best || best.v < 10) break;
    P.push(best.q); a = best.b;
  }
  return P;
}
// the point and the heading at arc length t along a street
function at(P, t) {
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], len = dist(a, b);
    if (t <= len) { const ang = Math.atan2(b.y - a.y, b.x - a.x); return { x: a.x + Math.cos(ang) * t, y: a.y + Math.sin(ang) * t, ang }; }
    t -= len;
  }
  return null;
}
// a building of width w and depth d on the side of a street at arc length t: its middle, angle, door and the plot behind
function lot(P, t, side, w, d) {
  const f = at(P, t + w / 2), e = at(P, t + w + 2), s0 = at(P, Math.max(0, t - 2));
  if (!f || !e || !s0) return null;
  const nx = -Math.sin(f.ang) * side, ny = Math.cos(f.ang) * side, off = HALF + 3 + d / 2;
  const p = { x: f.x + nx * off, y: f.y + ny * off, angle: f.ang, side, nx, ny, t, w, d };
  const corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2 + 16], [-w / 2, d / 2 + 16], [0, d / 2 + 8]]
    .map(([u, v]) => ({ x: p.x + Math.cos(f.ang) * u + nx * v, y: p.y + Math.sin(f.ang) * u + ny * v }));
  return corners.every(q => dry(q.x, q.y) && !riverNear(q.x, q.y) && !field(q.x, q.y)) ? p : null;
}
function planPanel() {
  const dir = Math.atan2(g.plan.uy, g.plan.ux), widths = houses.map(h => h.footprint?.width ?? 10);
  const reachLen = Math.max(60, widths.reduce((a, b) => a + b + GAP, 0) / 4 + 30);
  const arms = [grow(dir, reachLen), grow(dir + Math.PI, reachLen)];
  // each side of each arm has a cursor from the square outward; the next yard takes the side whose cursor is nearest
  // the square, so the rows grow evenly and the gaps between houses are the same
  const fronts = [];
  const addArm = A => { for (const side of [1, -1]) fronts.push({ A, side, t: 4 }); };
  arms.forEach(addArm);
  const put = (w, d) => {
    for (let tries = 0; tries < 400; tries++) {
      const open = fronts.filter(f => !f.done);
      if (!open.length) return null;
      const f = open.reduce((m, x) => x.t < m.t ? x : m);
      const p = lot(f.A, f.t, f.side, w, d);
      if (p) { f.t += w + GAP; return p; }
      if (!at(f.A, f.t + w + 2)) f.done = true; else f.t += 3;
    }
    return null;
  };
  const lanes = [];
  const homes = [];
  for (const h of houses) {
    let p = put(h.footprint?.width ?? 10, h.footprint?.depth ?? 10);
    if (!p && lanes.length < 2) { for (const t of [dir + Math.PI / 2, dir - Math.PI / 2]) { const A = grow(t, reachLen * 0.7); lanes.push(A); addArm(A); } p = put(h.footprint?.width ?? 10, h.footprint?.depth ?? 10); }
    if (p) homes.push({ ...p, h });
  }
  const centre = builds.filter(b => ['well', 'shrine', 'temple', 'thing', 'chapel'].includes(b.kind) && dist(b, g.home) < 160);
  const commons = centre.map((b, i) => {
    const a = dir + Math.PI / 2 + i * Math.PI;
    return { b, x: square.x + Math.cos(a) * (i ? square.r - 6 : 0), y: square.y + Math.sin(a) * (i ? square.r - 6 : 0), angle: dir };
  });
  const far = builds.filter(b => !centre.includes(b) && !['palisade', 'bridge', 'pier', 'cemetery', 'fboat', 'saltern', 'charcoal', 'bloomery', 'kiln', 'mill', 'haybarn', 'shepherdHut', 'hives'].includes(b.kind) && dist(b, g.home) < 200);
  for (const b of far) { const K = SIM.BUILD_KINDS[b.kind]?.fp || [8, 8]; const p = put(Math.min(K[0], 16), Math.min(K[1], 12)); if (p) commons.push({ b, ...p }); }

  let s = ground() + fieldsSvg();
  const ways = [...arms, ...lanes].map(A => [square, ...A]);
  for (const t of S.trails || []) {
    if (t.trace) continue;
    const P = pts(t.pts); if (!P?.some(p => dist(p, g.home) < reach * 1.3)) continue;
    const near = p => ways.some(A => A.some(q => dist(q, p) < 34)) || dist(p, square) < 30;
    let run = [];
    for (const p of P) { if (near(p)) { s += line(run, '#9c7b52', Math.max(2, t.width), 'opacity="0.85"'); run = []; } else run.push(p); }
    s += line(run, '#9c7b52', Math.max(2, t.width), 'opacity="0.85"');
  }
  for (const A of ways) s += line(A, '#b89466', HALF * 2 + 1) + line(A, '#d6b98a', HALF * 2 - 0.5);
  s += `<circle cx="${sx(square.x)}" cy="${sy(square.y)}" r="${(square.r * PX).toFixed(1)}" fill="#d6b98a" stroke="#b89466" stroke-width="1"/>`;
  for (const p of [...homes, ...commons.filter(c => c.nx !== undefined)]) {
    const depth = p.d + 18;
    s += rect({ x: p.x + p.nx * (depth / 2 - p.d / 2 - 1), y: p.y + p.ny * (depth / 2 - p.d / 2 - 1), width: p.w + GAP - 1, depth, angle: p.angle }, 'none', '#8f8a62', 0.5).replace('stroke-width', 'stroke-dasharray="3 2" stroke-width');
  }
  for (const p of homes) {
    s += rect({ x: p.x + p.nx * (p.d / 2 + 7), y: p.y + p.ny * (p.d / 2 + 7), width: Math.min(9, p.w - 1), depth: 6, angle: p.angle }, '#c8a97a', '#3b3024', 0.5);
    s += rect({ x: p.x, y: p.y, width: p.w, depth: p.d, angle: p.angle }, '#e9c46a');
  }
  for (const c of commons) {
    const K = SIM.BUILD_KINDS[c.b.kind]?.fp || [8, 8];
    s += rect({ x: c.x, y: c.y, width: c.w ?? Math.min(K[0], 10), depth: c.d ?? Math.min(K[1], 10), angle: c.angle }, BUILD_FILL[c.b.kind] || '#a89070');
  }
  for (const b of builds.filter(b => ['pier', 'saltern', 'charcoal', 'bloomery', 'kiln', 'mill', 'haybarn', 'hives', 'cemetery'].includes(b.kind))) {
    const K = SIM.BUILD_KINDS[b.kind]?.fp || [8, 8];
    s += rect({ x: b.x, y: b.y, width: b.footprint?.width ?? K[0], depth: b.footprint?.depth ?? K[1], angle: b.angle }, BUILD_FILL[b.kind] || '#a89070');
  }
  const far2 = Math.round(Math.max(...homes.map(p => dist(p, g.home))));
  return { s, placed: homes.length, commons: commons.length, spread: far2 };
}

const now = nowPanel();
if (process.argv.includes('--panel')) {
  const n = houses.length, far = Math.round(Math.max(...houses.map(h => dist(h, g.home)))), lots = houses.filter(h => h.lot).length;
  writeFileSync(OUT, JSON.stringify({ title: `${SIM.MODEL.v}: «${g.name}», ${YEAR}-й год`, sub: `${n} дворов${lots ? `, на участках ${lots}` : ''}, дальний — в ${far} ед. от середины`, body: now }));
  console.log(`${SIM.MODEL.v} «${g.name}»: ${n} дворов, на участках ${lots}, дальний ${far} → ${OUT}`);
  process.exit(0);
}
const plan = planPanel();
const spread = Math.round(Math.max(...houses.map(h => dist(h, g.home))));
const W = 520, H = 520;
const label = (x, t, sub) => `<text x="${x}" y="22" font-size="16" font-weight="600" fill="#2b2419">${t}</text><text x="${x}" y="40" font-size="11.5" fill="#5a4e3c">${sub}</text>`;
const kinds = [...new Set(builds.map(b => WORD[b.kind] || b.kind))].join(', ');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2 + 60}" height="${H + 140}" font-family="Helvetica, Arial, sans-serif" style="background:#f6f1e4">
${label(20, `Сейчас: «${g.name}», ${YEAR}-й год`, `${houses.length} дворов, дальний — в ${spread} ед. от середины`)}
${label(W + 40, `Эскиз: по плану старосты ${leader ? leader.name : ''}`, `${plan.placed} дворов фасадом к улице, дальний — в ${plan.spread} ед.; ${plan.commons} общих построек у площади и в концах улицы`)}
<g transform="translate(20,52)"><clipPath id="c1"><rect width="${W}" height="${H}"/></clipPath><g clip-path="url(#c1)">${now}</g><rect width="${W}" height="${H}" fill="none" stroke="#5a4e3c"/></g>
<g transform="translate(${W + 40},52)"><clipPath id="c2"><rect width="${W}" height="${H}"/></clipPath><g clip-path="url(#c2)">${plan.s}</g><rect width="${W}" height="${H}" fill="none" stroke="#5a4e3c"/></g>
<text x="20" y="${H + 75}" font-size="11.5" fill="#5a4e3c">Жёлтое — дом, светло-коричневое — клеть и хлев, синее — колодец, серое — кузня, бурое — тропы и дороги, бежевое — улица и площадь, пунктир — участки, полосы — поля.</text>
<text x="20" y="${H + 93}" font-size="11.5" fill="#5a4e3c">Сид ${SEED}, модель ${SIM.MODEL.v}. Постройки деревни: ${kinds.length > 150 ? kinds.slice(0, kinds.lastIndexOf(',', 150)) + ' и другие' : kinds}.</text>
<text x="20" y="${H + 111}" font-size="11.5" fill="#5a4e3c">Справа эскиз, а не движок: те же земля, поля и тропы за деревней; дворы и общие постройки — на участках вдоль улицы; горн, печи и пристань — на прежних местах.</text>
</svg>`;
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, svg);
console.log(`«${g.name}» (id ${g.id}): ${houses.length} дворов, охват ${spread}; план: ${plan.placed}/${houses.length} дворов, дальний ${plan.spread}, общих построек ${plan.commons} → ${OUT}`);
