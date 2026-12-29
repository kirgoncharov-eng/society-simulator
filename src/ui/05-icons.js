/* ---------- Package 0: unified outline SVG icons for chronicle, focus, and cards ---------- */
// One dictionary of 16x16 thin outline SVGs and one selector function eventIcon(e).
// Matches UI_VISION.md (no emojis in chronicle; thin brass/semantic outline strokes).

const UI_ICON_BODY = {
  house: '<path d="M2.5 8L8 3l5.5 5M4 7v6h8V7M7 13v-3.5h2V13"/>',
  brawl: '<path d="M4 4l8 8M12 4L4 12M3.5 6.5l2-2M10.5 11.5l2-2"/>',
  road: '<path d="M5.4 2L2.4 14M10.6 2L13.6 14M8 3.1v2.1M8 7.1v2.1M8 11.2v2.1"/>',
  pilgrim: '<circle cx="8" cy="8" r="5.5" opacity=".75"/><path d="M8 3.6v8.8M3.6 8h8.8M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2" stroke-width="1.2"/>',
  war: '<path d="M3 13l9-9M10 3h3v3M13 13L4 4M3 6V3h3"/>',
  shield: '<path d="M8 2.2l5 2v4c0 3-2.1 5.1-5 6-2.9-.9-5-3-5-6v-4l5-2z"/>',
  tower: '<path d="M6 14l.8-8h2.4l.8 8M4.5 6h7M5.5 6V3.5h5V6M5 14h6"/>',
  rampart: '<path d="M2 12.5c2 0 2.5-5 4.5-5s2.5 5 4.5 5H14M6.5 7.5V4M9.5 7.5V4.5M4.5 8.5V5.5"/>',
  hillfort: '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="3" stroke-dasharray="2 1.8"/><path d="M8 2v2M8 12v2"/>',
  castle: '<path d="M2.5 13.5l2.5-4.5h6l2.5 4.5M5.5 9V4h5v5M5.5 4V2.5h1.5V4h2V2.5h1.5V4"/>',
  flame: '<path d="M8 2.2c2.5 2.4 4 4.7 4 7a4 4 0 1 1-8 0c0-1.6.9-3.2 2-4.6.3 1.2 1 1.8 1.5 2 .1-1.5.5-3.1.5-4.4z"/>',
  revolt: '<path d="M8 2.4l1.3 3.2 3.4.3-2.6 2.2.8 3.3L8 9.6l-2.9 1.8.8-3.3-2.6-2.2 3.4-.3z"/>',
  crown: '<path d="M2.5 11.5L4 5.5l4 3 4-3 1.5 6H2.5zM3 13.5h10"/>',
  law: '<path d="M4 2.5h8v11H4zM6 5.5h4M6 8h4M6 10.5h2.5"/>',
  scale: '<path d="M8 2.5v11M4 5.5h8M4 5.5L2.5 9.5h3L4 5.5zm8 0l-1.5 4h3L12 5.5zM5.5 13.5h5"/>',
  faith: '<path d="M8 2.2v11.6M4.2 6h7.6M5.5 13.8h5"/>',
  temple: '<path d="M3 13.5h10M4.5 13.5V8h7v5.5M3.5 8L8 3.5 12.5 8M8 2v1.5"/>',
  chapel: '<path d="M4 13.5h8M5 13.5V8.5L8 6l3 2.5v5M8 2.5V6M6.5 4h3"/>',
  monastery: '<path d="M3 13.5V6.5L8 3l5 3.5v7H3zM6.5 13.5V10h3v3.5M8 5.5v2.5M6.8 6.8h2.4"/>',
  coin: '<circle cx="8" cy="8" r="5.5"/><path d="M8 5v6M6.5 6.5c0-.8.7-1.2 1.5-1.2s1.5.4 1.5 1.2-.7 1.2-1.5 1.2-1.5.4-1.5 1.3.7 1.2 1.5 1.2 1.5-.4 1.5-1.2"/>',
  trade: '<path d="M3 6h9M9.5 3.5L12 6l-2.5 2.5M13 10H4M6.5 7.5L4 10l2.5 2.5"/>',
  ship: '<path d="M2.5 11.5h11l-1.5 2.2H4l-1.5-2.2zM8 11.5V3l4.2 5.5H8M8 4.5L4.5 9H8"/>',
  boat: '<path d="M2.5 10.5c1.5 2 3.5 2.5 5.5 2.5s4-.5 5.5-2.5H2.5zM8 10.5V4.5l3.2 4.2H8"/>',
  fish: '<path d="M2.8 8c2-2.6 5.2-3 8.4-1l2-1.5v5l-2-1.5c-3.2 2-6.4 1.6-8.4-1zM6 7.5h.01"/>',
  water: '<path d="M8 2.5s4.5 4.8 4.5 7.5a4.5 4.5 0 1 1-9 0C3.5 7.3 8 2.5 8 2.5z"/>',
  drought: '<circle cx="8" cy="8" r="2.8"/><path d="M8 2v1.6M8 12.4V14M2 8h1.6M12.4 8H14M3.8 3.8l1.1 1.1M11.1 11.1l1.1 1.1M12.2 3.8l-1.1 1.1M4.9 11.1l-1.1 1.1"/>',
  grain: '<path d="M8 13.5V3M8 5.5C6.2 5.2 5 4.2 5 3M8 8.2C6 8 4.6 6.8 4.6 5.5M8 10.8C6 10.6 4.8 9.5 4.8 8.2M8 5.5c1.8-.3 3-1.3 3-2.5M8 8.2c2-.2 3.4-1.4 3.4-2.7M8 10.8c2-.2 3.2-1.3 3.2-2.6"/>',
  forest: '<path d="M8 2.5L4.2 8h2.3L3.5 12h9l-3-4h2.3L8 2.5zM8 12v2"/>',
  orchard: '<path d="M8 14V8.5M8 8.5a3.7 3.7 0 1 0 0-5.8 3.7 3.7 0 0 0 0 5.8zM6.4 5h.01M9.6 6h.01"/>',
  herd: '<path d="M4 11V8.5c0-1.4 1.2-2.5 3-2.5h3c1.5 0 2.5 1 2.5 2.5V11M5 11v2.5M11 11v2.5M4 8.5L2.5 7.2M12.5 7.5l1.2-1"/>',
  anvil: '<path d="M3 7.5h10c0 2.2-1.8 3.2-3.5 3.2H6.5C4.5 10.7 3 9.5 3 7.5zM6 10.7L4.5 13.5h7L10 10.7M3 7.5L1.8 6.5h2.5"/>',
  cloth: '<path d="M4 3.5h8v9H4zM4 6.5h8M4 9.5h8M6.7 3.5v9M9.3 3.5v9"/>',
  salt: '<path d="M8 2.4l4.4 4.2-1.6 6.2H5.2L3.6 6.6 8 2.4zM5.6 7.4h4.8M6.5 10.2h3"/>',
  inn: '<path d="M3 4h10M4.5 4v9.5M4.5 6.5h6.5v4.5H4.5zM7 8.8h1.5"/>',
  chain: '<path d="M6.5 9.5l3-3M5.2 12.2a2.4 2.4 0 0 1 0-3.4l1.2-1.2a2.4 2.4 0 0 1 3.4 0M10.8 3.8a2.4 2.4 0 0 1 0 3.4L9.6 8.4a2.4 2.4 0 0 1-3.4 0"/>',
  heart: '<path d="M8 13.2S3 9.8 3 6.2a2.8 2.8 0 0 1 5-1.7 2.8 2.8 0 0 1 5 1.7c0 3.6-5 7-5 7z"/>',
  skull: '<circle cx="8" cy="7" r="4.2"/><path d="M6 10.8V13h4v-2.2M6.5 6.8h.01M9.5 6.8h.01"/>',
  eye: '<path d="M2 8s2.4-4 6-4 6 4 6 4-2.4 4-6 4-6-4-6-4z"/><circle cx="8" cy="8" r="1.8"/>',
  bridge: '<path d="M2 10h12M3.5 10V7.5M12.5 10V7.5M3.5 10c1.5-2.5 7.5-2.5 9 0M2 12.8c1.5-.8 3 .8 4.5 0s3 .8 4.5 0 2.5.6 3 0"/>',
  flag: '<path d="M4 14V2.5h8.2L10.4 5.5l1.8 3H4"/>',
  compass: '<circle cx="8" cy="8" r="5.5"/><path d="M10.3 5.7L9 9l-3.3 1.3L7 7l3.3-1.3z"/>',
  fork: '<path d="M5 3v4.5c0 1.5 1.2 2.5 3 2.5s3-1 3-2.5V3M8 10v3.5"/>',
  bolt: '<path d="M9.2 2L4.2 8.8H8L6.8 14l5-6.8H8L9.2 2z"/>'
};

const EVENT_TYPE_ICON = {
  house: 'house',
  brawl: 'brawl',
  theft: 'bolt',
  war: 'war',
  battle: 'war',
  raid: 'war',
  conflict: 'war',
  revenge: 'war',
  conquest: 'shield',
  border: 'shield',
  revolt: 'revolt',
  coup: 'crown',
  succession: 'crown',
  state: 'crown',
  regime: 'crown',
  gov: 'crown',
  milestone: 'crown',
  tyranny: 'crown',
  law: 'law',
  reform: 'law',
  case: 'scale',
  ransom: 'scale',
  faith: 'faith',
  schism: 'faith',
  trade: 'trade',
  route: 'road',
  market: 'coin',
  money: 'coin',
  tax: 'coin',
  debt: 'chain',
  boat: 'boat',
  emigr: 'boat',
  drown: 'water',
  well: 'water',
  thirst: 'drought',
  drought: 'drought',
  famine: 'grain',
  aid: 'grain',
  land: 'grain',
  forest: 'forest',
  herd: 'herd',
  livestock: 'herd',
  tech: 'anvil',
  marriage: 'heart',
  birth: 'heart',
  elope: 'heart',
  rite: 'heart',
  death: 'skull',
  plague: 'skull',
  plagueEnd: 'skull',
  abandon: 'skull',
  collapse: 'skull',
  exodus: 'flag',
  exile: 'flag',
  quit: 'flag',
  settle: 'flag',
  found: 'flag',
  colony: 'flag',
  merge: 'flag',
  alliance: 'shield',
  break: 'bolt',
  bridge: 'bridge',
  secret: 'eye',
  rumor: 'eye',
  scout: 'eye',
  myth: 'compass',
  culture: 'compass',
  era: 'compass',
  arc: 'compass',
  genesis: 'compass',
  fork: 'fork',
  shock: 'bolt'
};

function uiIcon(name, cls = 'ev-ico') {
  const body = UI_ICON_BODY[name] || UI_ICON_BODY.compass;
  return `<svg class="${cls}" viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`;
}

// One selector function for chronicle entries & focus cards.
// Packages 1–7 can add specialized event matchers in EVENT_ICON_RULES without editing panels.
const EVENT_ICON_RULES = [
  e => isRoadEvent(e) && {
    name: 'road',
    label: roadEventLabel(e),
    tone: e.type === 'theft' ? 'danger' : 'accent'
  }
];

function eventIcon(e) {
  if (!e) return { name: 'compass', svg: uiIcon('compass'), label: '', tone: '' };
  for (const rule of EVENT_ICON_RULES) {
    const hit = rule(e);
    if (hit) return { ...hit, svg: uiIcon(hit.name) };
  }
  const name = EVENT_TYPE_ICON[e.type] || 'compass';
  const danger = e.type === 'war' || e.type === 'battle' || e.type === 'raid' || e.type === 'revolt' || e.type === 'famine' || e.type === 'plague' || e.type === 'theft' || e.type === 'brawl' || e.type === 'drought' || e.type === 'shock';
  return { name, svg: uiIcon(name), label: TL[e.type] || '', tone: danger ? 'danger' : '' };
}

function eventBadgeHtml(e) {
  const info = eventIcon(e);
  const cls = info.tone === 'danger' ? ' is-danger' : info.tone === 'accent' ? ' is-accent' : '';
  return `<span class="ev-ico-badge${cls}" title="${esc(info.label || 'Событие')}">${info.svg}</span>`;
}
