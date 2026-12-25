/* ---------- И6: Библиотека акварельно-гравюрных SVG-виньеток и орнаментов летописи (Стиль В) ---------- */
// Self-contained procedural watercolor-ink SVG illustrations matching docs/assets/concept-v2/02, 05, 06
// and docs/UI_VISION.md (early-medieval northern log cabins, thatch roofs, wooden watermills, rivers, pines, kurgans).
// Zero external images, zero CDN dependencies, unique gradient IDs per render.

const CHRONICLE_ART = (() => {
  let _uid = 0;
  const gid = p => `ca_${p}_${++_uid}`;

  const INK = '#2c2218';
  const FRAME = '#5a4326';

  /* ----- Reusable miniature architectural & nature SVG builders ----- */
  function pineSvg(x, y, s, fill, snow) {
    const h = 34 * s, w = 13 * s;
    return `<g transform="translate(${x},${y})">
      <line x1="0" y1="0" x2="0" y2="${(6 * s).toFixed(1)}" stroke="#4a3420" stroke-width="${(2.2 * s).toFixed(1)}"/>
      <polygon points="0,${(-h).toFixed(1)} ${(-w * 0.72).toFixed(1)},${(-h * 0.56).toFixed(1)} ${(w * 0.72).toFixed(1)},${(-h * 0.56).toFixed(1)}" fill="${fill}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>
      <polygon points="0,${(-h * 0.72).toFixed(1)} ${(-w * 0.92).toFixed(1)},${(-h * 0.28).toFixed(1)} ${(w * 0.92).toFixed(1)},${(-h * 0.28).toFixed(1)}" fill="${fill}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>
      <polygon points="0,${(-h * 0.44).toFixed(1)} ${(-w).toFixed(1)},0 ${(w).toFixed(1)},0" fill="${fill}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>
      ${snow ? `<polygon points="0,${(-h).toFixed(1)} ${(-w * 0.46).toFixed(1)},${(-h * 0.70).toFixed(1)} ${(w * 0.46).toFixed(1)},${(-h * 0.70).toFixed(1)}" fill="#f2f5f7" opacity="0.92"/>
      <path d="M${(-w * 0.56).toFixed(1)},${(-h * 0.52).toFixed(1)} Q0,${(-h * 0.62).toFixed(1)} ${(w * 0.56).toFixed(1)},${(-h * 0.52).toFixed(1)}" fill="none" stroke="#f2f5f7" stroke-width="${(2.2 * s).toFixed(1)}" stroke-linecap="round"/>` : ''}
    </g>`;
  }

  function birchSvg(x, y, s, crownCol, accentCol) {
    return `<g transform="translate(${x},${y})">
      <path d="M0,2 Q${(1.5 * s).toFixed(1)},${(-12 * s).toFixed(1)} 0,${(-22 * s).toFixed(1)}" stroke="#e9e2d2" stroke-width="${(2.6 * s).toFixed(1)}" fill="none" stroke-linecap="round"/>
      <path d="M0,2 Q${(1.5 * s).toFixed(1)},${(-12 * s).toFixed(1)} 0,${(-22 * s).toFixed(1)}" stroke="${INK}" stroke-width="0.7" fill="none" stroke-dasharray="1.8 3.2"/>
      <ellipse cx="${(-4 * s).toFixed(1)}" cy="${(-25 * s).toFixed(1)}" rx="${(10 * s).toFixed(1)}" ry="${(8.5 * s).toFixed(1)}" fill="${crownCol}" stroke="${INK}" stroke-width="1"/>
      <ellipse cx="${(5 * s).toFixed(1)}" cy="${(-27 * s).toFixed(1)}" rx="${(9 * s).toFixed(1)}" ry="${(8 * s).toFixed(1)}" fill="${accentCol}" stroke="${INK}" stroke-width="1"/>
      <ellipse cx="0" cy="${(-32 * s).toFixed(1)}" rx="${(8.5 * s).toFixed(1)}" ry="${(7 * s).toFixed(1)}" fill="${crownCol}" stroke="${INK}" stroke-width="1"/>
    </g>`;
  }

  function cabinSvg(x, y, s, opts = {}) {
    const wall = opts.wall || '#9d764d';
    const roof = opts.roof || '#c9a65d';
    const snow = !!opts.snow;
    const glow = !!opts.glow;
    const smoke = !!opts.smoke;
    const winCol = glow ? '#ffcf6b' : '#584432';
    return `<g transform="translate(${x},${y}) scale(${s})">
      ${smoke ? `<path d="M16,-36 C19,-46 13,-54 20,-64 C26,-72 22,-78 29,-86" fill="none" stroke="#f5f0e6" stroke-width="4.5" opacity="0.62" stroke-linecap="round"/>
      <path d="M18,-38 C22,-48 16,-56 24,-66" fill="none" stroke="#ffffff" stroke-width="2.2" opacity="0.48" stroke-linecap="round"/>` : ''}
      <rect x="-26" y="-18" width="52" height="24" fill="${wall}" stroke="${INK}" stroke-width="1.35"/>
      <line x1="-26" y1="-12" x2="26" y2="-12" stroke="${INK}" stroke-width="0.65" opacity="0.45"/>
      <line x1="-26" y1="-6" x2="26" y2="-6" stroke="${INK}" stroke-width="0.65" opacity="0.45"/>
      <line x1="-26" y1="0" x2="26" y2="0" stroke="${INK}" stroke-width="0.65" opacity="0.45"/>
      <rect x="11" y="-36" width="7" height="12" fill="#7c6e60" stroke="${INK}" stroke-width="1.1"/>
      <polygon points="-32,-16 0,-38 32,-16" fill="${roof}" stroke="${INK}" stroke-width="1.45" stroke-linejoin="round"/>
      ${snow ? `<polygon points="-31,-17 0,-37 31,-17 24,-15 0,-28 -24,-15" fill="#f3f7fa" opacity="0.95"/>` : `<line x1="-18" y1="-22" x2="-12" y2="-16" stroke="${INK}" stroke-width="0.7" opacity="0.35"/><line x1="12" y1="-22" x2="18" y2="-16" stroke="${INK}" stroke-width="0.7" opacity="0.35"/>`}
      <rect x="-17" y="-11" width="10" height="9" rx="0.8" fill="${winCol}" stroke="${INK}" stroke-width="1.1"/>
      ${glow ? `<rect x="-19" y="-13" width="14" height="13" rx="3" fill="#ffb84d" opacity="0.34"/>` : ''}
      <line x1="-12" y1="-11" x2="-12" y2="-2" stroke="${INK}" stroke-width="0.9"/>
      <line x1="-17" y1="-6.5" x2="-7" y2="-6.5" stroke="${INK}" stroke-width="0.9"/>
      <rect x="6" y="-12" width="11" height="18" fill="#634529" stroke="${INK}" stroke-width="1.15"/>
      <circle cx="14.5" cy="-3" r="1" fill="#d9ad54"/>
    </g>`;
  }

  function frameOverlay(idBase) {
    return `<rect x="0.75" y="0.75" width="458.5" height="124.5" fill="none" stroke="${FRAME}" stroke-width="1.5"/>
      <rect x="3.5" y="3.5" width="453" height="119" fill="none" stroke="rgba(255,250,236,0.45)" stroke-width="0.8"/>`;
  }

  /* ----- 16 Hand-Crafted Style V Watercolor-Ink Chronicle Scenes (460x126) ----- */
  const SCENES = {
    season_winter() {
      const sky = gid('sw');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#89a3b8"/><stop offset="55%" stop-color="#c6d6e0"/><stop offset="100%" stop-color="#e5edf0"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <circle cx="382" cy="28" r="16" fill="#fff6df" opacity="0.78"/>
        <path d="M0,78 Q110,56 225,74 T460,64 L460,126 L0,126 Z" fill="#d4dfe6" stroke="#6c8090" stroke-width="1.1"/>
        <path d="M0,96 Q140,80 285,94 T460,88 L460,126 L0,126 Z" fill="#e9eff2" stroke="#7d909e" stroke-width="1.1"/>
        <path d="M295,126 Q326,102 365,98 Q405,94 460,104 L460,126 Z" fill="#99b6c7" opacity="0.75"/>
        ${pineSvg(38, 92, 1.05, '#466156', true)}${pineSvg(66, 86, 0.85, '#3b5349', true)}${pineSvg(92, 96, 0.72, '#4f6a5e', true)}
        ${pineSvg(398, 86, 0.95, '#3b5349', true)}${pineSvg(428, 92, 1.1, '#466156', true)}
        ${cabinSvg(185, 96, 1.05, { wall: '#7b5d40', roof: '#8c7d6b', snow: true, glow: true, smoke: true })}
        ${cabinSvg(274, 92, 0.82, { wall: '#866646', roof: '#988875', snow: true, glow: true, smoke: true })}
        <path d="M124,108 L156,108 M132,102 L132,112 M146,102 L146,112" stroke="#5b4632" stroke-width="1.4" stroke-linecap="round"/>
        <g fill="#ffffff" opacity="0.82"><circle cx="48" cy="26" r="1.6"/><circle cx="112" cy="18" r="1.4"/><circle cx="164" cy="34" r="1.8"/><circle cx="240" cy="20" r="1.5"/><circle cx="312" cy="38" r="1.7"/><circle cx="352" cy="18" r="1.3"/><circle cx="420" cy="32" r="1.6"/><circle cx="88" cy="52" r="1.3"/><circle cx="290" cy="54" r="1.5"/></g>
        ${frameOverlay(sky)}
      </svg>`;
    },

    season_spring() {
      const sky = gid('ssp');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8bb5cc"/><stop offset="60%" stop-color="#d2e4e4"/><stop offset="100%" stop-color="#f0ecdc"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <circle cx="96" cy="30" r="17" fill="#f7df99" opacity="0.82"/>
        <path d="M180,28 Q204,16 228,24 Q246,18 262,30 Q242,36 184,35 Z" fill="#faf7ee" opacity="0.72"/>
        <path d="M0,74 Q120,56 240,70 T460,62 L460,126 L0,126 Z" fill="#9fb77e" stroke="${INK}" stroke-width="1.15"/>
        <path d="M0,98 Q115,82 230,96 T460,90 L460,126 L0,126 Z" fill="#89a567" stroke="${INK}" stroke-width="1.15"/>
        <path d="M150,126 Q220,104 285,96 Q360,88 460,96 L460,118 Q365,108 292,114 Q240,118 210,126 Z" fill="#6f9fb0" stroke="${INK}" stroke-width="1"/>
        <path d="M236,112 Q285,104 345,104 M360,106 Q408,104 446,108" stroke="#e9f2f2" stroke-width="1.5" fill="none" opacity="0.75" stroke-linecap="round"/>
        <path d="M24,108 L128,108 M28,114 L124,114 M34,120 L118,120" stroke="#6c5234" stroke-width="2.2" opacity="0.58" stroke-linecap="round"/>
        ${birchSvg(66, 88, 0.95, '#89b065', '#a6c77c')}${birchSvg(98, 92, 0.82, '#7ba358', '#9ec274')}
        ${pineSvg(388, 86, 0.9, '#4c704c', false)}${birchSvg(420, 90, 0.92, '#8fb868', '#b0d182')}
        ${cabinSvg(215, 92, 0.96, { wall: '#9a734a', roof: '#c3a45e', smoke: true })}
        ${frameOverlay(sky)}
      </svg>`;
    },

    season_summer() {
      const sky = gid('ssu');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7caac6"/><stop offset="65%" stop-color="#cde0dc"/><stop offset="100%" stop-color="#eee5c9"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <circle cx="358" cy="28" r="19" fill="#f5cc68" opacity="0.88"/>
        <path d="M0,74 Q120,58 240,72 T460,64 L460,126 L0,126 Z" fill="#7f9f5d" stroke="${INK}" stroke-width="1.15"/>
        <path d="M0,96 Q150,82 290,94 T460,88 L460,126 L0,126 Z" fill="#97b065" stroke="${INK}" stroke-width="1.15"/>
        <path d="M312,126 Q356,102 460,96 L460,126 Z" fill="#5e8fa3" stroke="${INK}" stroke-width="1"/>
        <path d="M352,114 Q395,108 446,110" stroke="#f2efe4" stroke-width="1.8" fill="none" opacity="0.72" stroke-linecap="round"/>
        ${pineSvg(36, 90, 1.0, '#3e6340', false)}${pineSvg(64, 84, 0.85, '#4b7349', false)}${birchSvg(98, 92, 0.9, '#6e944e', '#8bb05d')}
        ${cabinSvg(194, 92, 1.0, { wall: '#9f764b', roof: '#d2b062', smoke: true })}
        ${cabinSvg(276, 94, 0.78, { wall: '#8f6942', roof: '#b99954' })}
        <path d="M126,112 Q165,104 205,112 T290,110" stroke="#d8be85" stroke-width="6" fill="none" opacity="0.72" stroke-linecap="round"/>
        ${frameOverlay(sky)}
      </svg>`;
    },

    season_autumn() {
      const sky = gid('sau');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c4b292"/><stop offset="55%" stop-color="#e5d5b3"/><stop offset="100%" stop-color="#f2e4c4"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <circle cx="366" cy="32" r="20" fill="#e6a749" opacity="0.82"/>
        <path d="M0,74 Q125,58 250,72 T460,64 L460,126 L0,126 Z" fill="#c7a963" stroke="${INK}" stroke-width="1.15"/>
        <path d="M0,96 Q140,84 285,96 T460,90 L460,126 L0,126 Z" fill="#d8b96a" stroke="${INK}" stroke-width="1.15"/>
        <path d="M170,126 Q230,104 300,98 Q380,92 460,100 L460,126 Z" fill="#6d92a3" stroke="${INK}" stroke-width="1.05"/>
        <path d="M225,115 Q290,106 365,108" stroke="#f4ecd8" stroke-width="1.6" fill="none" opacity="0.75" stroke-linecap="round"/>
        ${birchSvg(54, 90, 1.0, '#d68f36', '#e6b248')}${birchSvg(90, 92, 0.85, '#bd6430', '#d98a38')}
        ${pineSvg(404, 86, 0.92, '#4d6546', false)}${birchSvg(432, 92, 0.88, '#d48632', '#e4b04a')}
        ${cabinSvg(194, 92, 1.0, { wall: '#946d45', roof: '#cfa858', glow: true, smoke: true })}
        <path d="M294,42 q4,-4 8,0 q4,-4 8,0 M316,32 q3,-3 6,0 q3,-3 6,0 M274,36 q3,-3 6,0 q3,-3 6,0" fill="none" stroke="${INK}" stroke-width="1.1" opacity="0.65" stroke-linecap="round"/>
        ${frameOverlay(sky)}
      </svg>`;
    },

    flood() {
      const sky = gid('fl');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4e616b"/><stop offset="55%" stop-color="#8da0a6"/><stop offset="100%" stop-color="#c3ccca"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <path d="M0,58 Q115,46 230,58 T460,52 L460,126 L0,126 Z" fill="#7c8772" stroke="${INK}" stroke-width="1.1"/>
        <path d="M0,68 Q120,60 235,68 T460,64 L460,126 L0,126 Z" fill="#567c8c" stroke="${INK}" stroke-width="1.3"/>
        <rect x="64" y="64" width="112" height="22" fill="#7c5d3a" stroke="${INK}" stroke-width="1.4"/>
        <line x1="88" y1="64" x2="88" y2="86" stroke="${INK}" stroke-width="1.3"/><line x1="118" y1="64" x2="118" y2="86" stroke="${INK}" stroke-width="1.3"/><line x1="148" y1="64" x2="148" y2="86" stroke="${INK}" stroke-width="1.3"/>
        <path d="M276,66 L366,60 L372,82 L282,86 Z" fill="#7c5d3a" stroke="${INK}" stroke-width="1.4"/>
        <path d="M168,72 C192,66 226,64 256,74 C276,82 292,98 310,118 L142,118 C154,96 158,82 168,72 Z" fill="#dbe6e6" opacity="0.86"/>
        <path d="M180,82 L212,68 L224,78 L192,92 Z M234,88 L268,74 L276,84 L242,98 Z" fill="#8b633c" stroke="${INK}" stroke-width="1.4"/>
        <path d="M18,98 Q84,84 150,98 T290,94 T446,102" fill="none" stroke="#f5f0e6" stroke-width="2.6" opacity="0.88" stroke-linecap="round"/>
        <path d="M46,112 Q125,100 205,114 T365,108 T456,114" fill="none" stroke="#eef4f4" stroke-width="2.1" opacity="0.72" stroke-linecap="round"/>
        ${cabinSvg(404, 62, 0.52, { wall: '#876747', roof: '#a58c58' })}
        <g stroke="#dce5e8" stroke-width="1.3" opacity="0.62" stroke-linecap="round">
          <line x1="42" y1="8" x2="26" y2="46"/><line x1="104" y1="6" x2="88" y2="44"/><line x1="168" y1="10" x2="152" y2="48"/>
          <line x1="234" y1="8" x2="218" y2="46"/><line x1="302" y1="12" x2="286" y2="50"/><line x1="370" y1="6" x2="354" y2="44"/><line x1="426" y1="10" x2="410" y2="48"/>
        </g>
        ${frameOverlay(sky)}
      </svg>`;
    },

    blizzard() {
      const sky = gid('bl');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4e6274"/><stop offset="65%" stop-color="#8ca3b5"/><stop offset="100%" stop-color="#cedbe3"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <path d="M0,84 Q120,66 250,82 T460,74 L460,126 L0,126 Z" fill="#d5e0e8" stroke="#627788" stroke-width="1.2"/>
        <g transform="skewX(-12)">
          ${pineSvg(78, 96, 1.15, '#374e49', true)}${pineSvg(114, 90, 0.95, '#2f4440', true)}${pineSvg(146, 98, 0.85, '#3e5751', true)}
          ${pineSvg(372, 94, 1.05, '#2f4440', true)}${pineSvg(406, 98, 0.9, '#374e49', true)}
        </g>
        <polygon points="222,98 254,68 286,98" fill="#8b7352" stroke="${INK}" stroke-width="1.4"/>
        <polygon points="236,98 254,78 272,98" fill="#463322" stroke="${INK}" stroke-width="1.1"/>
        <circle cx="254" cy="96" r="6" fill="#ffad42" opacity="0.88"/>
        <circle cx="254" cy="96" r="14" fill="#ff9f36" opacity="0.28"/>
        <g stroke="#ffffff" stroke-width="1.6" opacity="0.72" stroke-linecap="round">
          <line x1="20" y1="22" x2="96" y2="34"/><line x1="120" y1="14" x2="218" y2="28"/><line x1="250" y1="24" x2="364" y2="38"/>
          <line x1="56" y1="54" x2="152" y2="66"/><line x1="290" y1="58" x2="418" y2="72"/><line x1="168" y1="42" x2="246" y2="52"/>
        </g>
        ${frameOverlay(sky)}
      </svg>`;
    },

    famine() {
      const sky = gid('fm');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8b8274"/><stop offset="65%" stop-color="#c4b9a3"/><stop offset="100%" stop-color="#dfd3b8"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <circle cx="368" cy="30" r="16" fill="#ead8b2" opacity="0.65"/>
        <path d="M0,76 Q130,64 260,76 T460,70 L460,126 L0,126 Z" fill="#a6936c" stroke="${INK}" stroke-width="1.2"/>
        <path d="M16,96 L186,92 M24,106 L174,102 M34,116 L160,114" stroke="#6c593c" stroke-width="1.6" opacity="0.65"/>
        ${cabinSvg(284, 92, 1.05, { wall: '#81674a', roof: '#988868' })}
        <rect x="288" y="80" width="14" height="19" fill="#2e2217"/>
        <path d="M84,96 L84,78 M112,95 L112,78 M140,94 L140,78 M76,84 L148,82 M76,90 L148,88" stroke="#5b462e" stroke-width="1.6"/>
        <path d="M108,78 q4,-6 8,-2 q3,-2 5,2 M136,78 q4,-5 7,-2" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M210,32 q5,-4 10,0 q5,-4 10,0 M240,22 q4,-3 8,0 q4,-3 8,0" fill="none" stroke="${INK}" stroke-width="1.2" opacity="0.72"/>
        ${frameOverlay(sky)}
      </svg>`;
    },

    plague() {
      const sky = gid('pl');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#354452"/><stop offset="60%" stop-color="#62737c"/><stop offset="100%" stop-color="#9ca9a8"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <path d="M366,18 A15,15 0 1,0 382,36 A12,12 0 1,1 366,18 Z" fill="#f3ebd2" opacity="0.88"/>
        <path d="M0,78 Q120,66 240,78 T460,72 L460,126 L0,126 Z" fill="#52605d" stroke="${INK}" stroke-width="1.15"/>
        ${pineSvg(54, 92, 0.95, '#2d3d39', false)}${pineSvg(84, 88, 0.8, '#263430', false)}${pineSvg(404, 92, 1.0, '#2d3d39', false)}
        ${cabinSvg(186, 94, 0.96, { wall: '#665442', roof: '#59584d' })}
        ${cabinSvg(276, 92, 0.85, { wall: '#5e4e3e', roof: '#525047', smoke: true })}
        <path d="M0,104 Q115,92 230,104 T460,98 L460,126 L0,126 Z" fill="#cad4d0" opacity="0.46"/>
        <path d="M0,114 Q140,104 280,114 T460,110 L460,126 L0,126 Z" fill="#e0e6e2" opacity="0.44"/>
        ${frameOverlay(sky)}
      </svg>`;
    },

    fire_raid() {
      const sky = gid('fr');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4e3533"/><stop offset="55%" stop-color="#9c5b43"/><stop offset="100%" stop-color="#d89d66"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <path d="M0,84 Q120,70 240,82 T460,76 L460,126 L0,126 Z" fill="#594a3b" stroke="${INK}" stroke-width="1.2"/>
        <path d="M162,98 L178,44 L200,62 L218,28 L236,62 L258,44 L274,98 Z" fill="#b83e2b" opacity="0.82"/>
        <path d="M182,98 L196,58 L212,72 L224,44 L238,72 L252,58 L262,98 Z" fill="#ec9f42" opacity="0.88"/>
        <path d="M202,98 L212,74 L224,84 L232,66 L242,98 Z" fill="#ffe18c" opacity="0.85"/>
        <g stroke="${INK}" stroke-width="1.3" fill="#6b4e32">
          <rect x="64" y="72" width="8" height="32"/><rect x="74" y="70" width="8" height="34"/><rect x="84" y="73" width="8" height="31"/><rect x="94" y="71" width="8" height="33"/>
          <rect x="336" y="72" width="8" height="32"/><rect x="346" y="70" width="8" height="34"/><rect x="356" y="73" width="8" height="31"/><rect x="366" y="71" width="8" height="33"/>
        </g>
        <path d="M138,108 L174,24 M180,108 L144,24 M284,108 L320,24 M326,108 L290,24" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
        <polygon points="170,24 192,34 176,44" fill="#a22e24" stroke="${INK}" stroke-width="1.2"/>
        <polygon points="316,24 338,34 322,44" fill="#a22e24" stroke="${INK}" stroke-width="1.2"/>
        <path d="M106,36 Q130,18 164,18 M274,34 Q306,16 346,20" fill="none" stroke="#3a322d" stroke-width="6" opacity="0.34" stroke-linecap="round"/>
        ${frameOverlay(sky)}
      </svg>`;
    },

    forest_wood() {
      const sky = gid('fw');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9cb9be"/><stop offset="60%" stop-color="#d4e0cf"/><stop offset="100%" stop-color="#ece2c4"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <path d="M0,78 Q120,64 240,76 T460,68 L460,126 L0,126 Z" fill="#7d965d" stroke="${INK}" stroke-width="1.15"/>
        <path d="M0,100 Q150,88 300,100 T460,94 L460,126 L0,126 Z" fill="#94a365" stroke="${INK}" stroke-width="1.1"/>
        ${pineSvg(44, 92, 1.15, '#3b5d3f', false)}${pineSvg(78, 86, 1.0, '#496d49', false)}${pineSvg(114, 94, 0.9, '#355439', false)}
        ${pineSvg(352, 88, 1.0, '#496d49', false)}${pineSvg(390, 92, 1.15, '#3b5d3f', false)}${pineSvg(424, 94, 0.9, '#355439', false)}
        <rect x="164" y="86" width="22" height="16" rx="2" fill="#8b6238" stroke="${INK}" stroke-width="1.3"/>
        <ellipse cx="175" cy="86" rx="11" ry="4" fill="#d9b984" stroke="${INK}" stroke-width="1.1"/>
        <line x1="176" y1="84" x2="194" y2="62" stroke="#6c4928" stroke-width="2.6" stroke-linecap="round"/>
        <polygon points="188,63 200,58 197,70 189,69" fill="#8d969c" stroke="${INK}" stroke-width="1.1"/>
        <g fill="#9e6d3d" stroke="${INK}" stroke-width="1.2">
          <rect x="228" y="92" width="58" height="10" rx="3"/><rect x="234" y="83" width="52" height="10" rx="3"/><rect x="242" y="74" width="40" height="10" rx="3"/>
        </g>
        <g fill="#e5c88e" stroke="${INK}" stroke-width="1">
          <circle cx="286" cy="97" r="4.5"/><circle cx="286" cy="88" r="4.5"/><circle cx="282" cy="79" r="4.5"/>
        </g>
        ${frameOverlay(sky)}
      </svg>`;
    },

    mill_build() {
      const sky = gid('mb');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c9bfa2"/><stop offset="60%" stop-color="#e7dbc0"/><stop offset="100%" stop-color="#f2e6cb"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <circle cx="90" cy="30" r="18" fill="#ecc062" opacity="0.78"/>
        <path d="M0,74 Q120,62 230,72 T460,64 L460,126 L0,126 Z" fill="#b4aa6d" stroke="${INK}" stroke-width="1.15"/>
        <path d="M0,96 Q150,86 300,96 T460,90 L460,126 L0,126 Z" fill="#6d95a6" stroke="${INK}" stroke-width="1.2"/>
        <path d="M30,108 Q120,100 215,108 M305,112 Q375,104 446,110" stroke="#f5efe2" stroke-width="1.8" fill="none" opacity="0.78" stroke-linecap="round"/>
        <path d="M68,98 Q112,78 156,98" fill="none" stroke="#7d5936" stroke-width="6" stroke-linecap="round"/>
        <path d="M68,94 Q112,74 156,94" fill="none" stroke="${INK}" stroke-width="1.2"/>
        ${cabinSvg(254, 86, 1.05, { wall: '#946b42', roof: '#c49d56', glow: true })}
        <g transform="translate(292,94)">
          <circle cx="0" cy="0" r="16" fill="none" stroke="#6c4928" stroke-width="3.4"/>
          <circle cx="0" cy="0" r="16" fill="none" stroke="${INK}" stroke-width="1"/>
          <circle cx="0" cy="0" r="3.5" fill="#6c4928" stroke="${INK}" stroke-width="1"/>
          <path d="M-16,0 L16,0 M0,-16 L0,16 M-11,-11 L11,11 M-11,11 L11,-11" stroke="#5d3f22" stroke-width="1.6"/>
        </g>
        <path d="M276,110 Q294,104 316,112" stroke="#f8f5ec" stroke-width="3.2" fill="none" opacity="0.9" stroke-linecap="round"/>
        ${birchSvg(392, 86, 0.92, '#d1923c', '#e4b352')}${pineSvg(426, 88, 0.9, '#486844', false)}
        ${frameOverlay(sky)}
      </svg>`;
    },

    council_law() {
      const sky = gid('cl');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c0b7a0"/><stop offset="65%" stop-color="#e3d8be"/><stop offset="100%" stop-color="#f2e7ce"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <path d="M0,78 Q120,64 230,74 T460,68 L460,126 L0,126 Z" fill="#9ea672" stroke="${INK}" stroke-width="1.15"/>
        <ellipse cx="230" cy="100" rx="110" ry="22" fill="#89925f" stroke="${INK}" stroke-width="1.2"/>
        <rect x="225" y="42" width="10" height="44" fill="#7c5b38" stroke="${INK}" stroke-width="1.3"/>
        <polygon points="235,44 274,52 235,62" fill="#b44234" stroke="${INK}" stroke-width="1.2"/>
        <g stroke="${INK}" stroke-width="1.1">
          <circle cx="164" cy="84" r="5" fill="#e5c7a2"/><path d="M156,104 L158,89 L170,89 L172,104 Z" fill="#6f8058"/>
          <circle cx="192" cy="80" r="5" fill="#e0be96"/><path d="M184,100 L186,85 L198,85 L200,100 Z" fill="#8e623d"/>
          <circle cx="268" cy="80" r="5" fill="#e4c49e"/><path d="M260,100 L262,85 L274,85 L276,100 Z" fill="#5e7688"/>
          <circle cx="296" cy="84" r="5" fill="#dfb991"/><path d="M288,104 L290,89 L302,89 L304,104 Z" fill="#9a5040"/>
        </g>
        <circle cx="230" cy="96" r="6" fill="#eb9b3a" opacity="0.88"/>
        ${cabinSvg(78, 86, 0.72, { wall: '#95704a', roof: '#c4a15a' })}${cabinSvg(386, 86, 0.72, { wall: '#8f6a44', roof: '#b89652' })}
        ${frameOverlay(sky)}
      </svg>`;
    },

    wedding_feast() {
      const sky = gid('wf');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5d5872"/><stop offset="55%" stop-color="#b6876d"/><stop offset="100%" stop-color="#ecc786"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <path d="M0,78 Q125,64 235,74 T460,68 L460,126 L0,126 Z" fill="#777d56" stroke="${INK}" stroke-width="1.15"/>
        <circle cx="230" cy="86" r="36" fill="#ffbf54" opacity="0.28"/>
        <path d="M214,98 L224,72 L230,82 L236,68 L246,98 Z" fill="#df6e2c" opacity="0.88"/>
        <path d="M220,98 L228,80 L234,86 L240,98 Z" fill="#ffe182" opacity="0.92"/>
        <path d="M98,64 Q164,82 230,66 Q296,82 362,64" fill="none" stroke="#5a4124" stroke-width="1.3"/>
        <g fill="#f3c65e" stroke="${INK}" stroke-width="0.9"><circle cx="132" cy="73" r="4"/><circle cx="176" cy="76" r="4"/><circle cx="284" cy="76" r="4"/><circle cx="328" cy="73" r="4"/></g>
        ${cabinSvg(94, 92, 0.9, { wall: '#8d6540', roof: '#b7914c', glow: true })}${cabinSvg(368, 92, 0.9, { wall: '#8d6540', roof: '#b7914c', glow: true })}
        <rect x="164" y="96" width="132" height="8" rx="1.5" fill="#7d5632" stroke="${INK}" stroke-width="1.2"/>
        ${frameOverlay(sky)}
      </svg>`;
    },

    sea_voyage() {
      const sky = gid('sv');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#87a6b8"/><stop offset="58%" stop-color="#cad8da"/><stop offset="100%" stop-color="#ebe4d1"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <path d="M0,74 Q82,52 150,74 L150,90 L0,90 Z" fill="#8e9c78" stroke="${INK}" stroke-width="1.15"/>
        <rect x="0" y="76" width="460" height="50" fill="#5b8498"/>
        <path d="M0,76 L460,76" stroke="${INK}" stroke-width="1.1"/>
        <path d="M24,96 Q90,88 158,96 T300,94 T440,98 M58,112 Q145,104 235,112 T415,110" stroke="#e9f0f0" stroke-width="1.8" fill="none" opacity="0.65" stroke-linecap="round"/>
        <g transform="translate(254,84)">
          <path d="M-46,-2 C-38,14 38,14 48,-2 C44,-6 40,-10 38,-12 L34,-2 L-34,-2 L-38,-12 C-42,-10 -44,-6 -46,-2 Z" fill="#7a5330" stroke="${INK}" stroke-width="1.4"/>
          <line x1="0" y1="-2" x2="0" y2="-52" stroke="#53371e" stroke-width="2.4"/>
          <path d="M-24,-44 Q0,-48 24,-44 Q32,-26 22,-12 Q0,-16 -22,-12 Q-14,-28 -24,-44 Z" fill="#f2e7cf" stroke="${INK}" stroke-width="1.3"/>
          <path d="M-12,-45 Q-4,-28 -10,-13 M8,-45 Q16,-28 10,-13" stroke="#a63c2e" stroke-width="5" opacity="0.82" fill="none"/>
        </g>
        <path d="M352,32 q5,-4 10,0 q5,-4 10,0 M384,42 q4,-3 8,0 q4,-3 8,0" fill="none" stroke="${INK}" stroke-width="1.1" opacity="0.65"/>
        ${frameOverlay(sky)}
      </svg>`;
    },

    omen_ancient() {
      const sky = gid('om');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2c3d54"/><stop offset="55%" stop-color="#5d7282"/><stop offset="100%" stop-color="#b8b7a2"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <path d="M108,24 L178,16 L172,22 Z" fill="#f7df96" opacity="0.72"/>
        <circle cx="177" cy="18" r="3.5" fill="#fff6d4"/>
        <g fill="#f6ebd0" opacity="0.82"><circle cx="62" cy="22" r="1.2"/><circle cx="242" cy="18" r="1.4"/><circle cx="318" cy="28" r="1.1"/><circle cx="388" cy="20" r="1.5"/><circle cx="422" cy="36" r="1.1"/></g>
        <path d="M0,84 Q120,66 230,78 T460,74 L460,126 L0,126 Z" fill="#6f7c62" stroke="${INK}" stroke-width="1.2"/>
        <ellipse cx="230" cy="96" rx="88" ry="20" fill="#617052" stroke="${INK}" stroke-width="1.2"/>
        <g fill="#959388" stroke="${INK}" stroke-width="1.45" stroke-linejoin="round">
          <polygon points="172,88 180,44 198,40 202,88"/><polygon points="214,90 220,30 242,28 248,90"/><polygon points="262,88 268,48 284,46 288,88"/>
        </g>
        <path d="M226,48 L236,48 M231,42 L231,64 M225,56 L237,56" stroke="#d8b566" stroke-width="1.3" opacity="0.78" stroke-linecap="round"/>
        ${pineSvg(64, 94, 0.9, '#314438', false)}${pineSvg(394, 94, 0.95, '#314438', false)}
        ${frameOverlay(sky)}
      </svg>`;
    },

    court_trade() {
      const sky = gid('ct');
      return `<svg viewBox="0 0 460 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c9c0a8"/><stop offset="65%" stop-color="#e8dec6"/><stop offset="100%" stop-color="#f5ecd6"/></linearGradient></defs>
        <rect width="460" height="126" fill="url(#${sky})"/>
        <path d="M0,80 Q130,68 260,78 T460,72 L460,126 L0,126 Z" fill="#b7ad7c" stroke="${INK}" stroke-width="1.15"/>
        ${cabinSvg(114, 88, 0.88, { wall: '#946e47', roof: '#c49f58' })}
        ${cabinSvg(352, 88, 0.88, { wall: '#8f6942', roof: '#b5904e' })}
        <g transform="translate(230,78)">
          <line x1="0" y1="-34" x2="0" y2="24" stroke="#6c4d26" stroke-width="3" stroke-linecap="round"/>
          <line x1="-22" y1="24" x2="22" y2="24" stroke="#6c4d26" stroke-width="3" stroke-linecap="round"/>
          <line x1="-32" y1="-26" x2="32" y2="-26" stroke="#8a6228" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M-32,-26 L-42,-4 L-22,-4 Z M32,-26 L22,-4 L42,-4 Z" fill="none" stroke="${INK}" stroke-width="1.1"/>
          <path d="M-44,-4 Q-32,8 -20,-4 Z M20,-4 Q32,8 44,-4 Z" fill="#d4a448" stroke="${INK}" stroke-width="1.2"/>
        </g>
        <ellipse cx="174" cy="100" rx="11" ry="13" fill="#cdb586" stroke="${INK}" stroke-width="1.2"/>
        <ellipse cx="286" cy="100" rx="11" ry="13" fill="#cdb586" stroke="${INK}" stroke-width="1.2"/>
        ${frameOverlay(sky)}
      </svg>`;
    }
  };

  function seasonKey(w) {
    const s = w && typeof SIM !== 'undefined' && typeof SIM.seasonOf === 'function'
      ? SIM.seasonOf(w.tick, w.climate)
      : Math.floor(((w?.tick || 0) % 360) / 90);
    return ['season_winter', 'season_spring', 'season_summer', 'season_autumn'][s] || 'season_summer';
  }

  function sceneForEvent(e, w) {
    const t = String(e?.type || '').toLowerCase();
    const txt = `${e?.text || ''} ${e?.why || ''}`.toLowerCase();
    if (/flood|павод|разлив|запруд/.test(t + ' ' + txt)) return SCENES.flood();
    if (/storm|frost|cold|метел|мороз|вьюг/.test(t + ' ' + txt)) return SCENES.blizzard();
    if (/famine|drought|thirst|голод|засух|неурож/.test(t + ' ' + txt)) return SCENES.famine();
    if (/plague|sick|мор|хвор|болезн/.test(t + ' ' + txt)) return SCENES.plague();
    if (/war|battle|raid|conquest|revolt|coup|revenge|feud|пожар|набег|сеч|переворот|сожг/.test(t + ' ' + txt)) return SCENES.fire_raid();
    if (/wood|forest|лес|рубк|брёвн|бревн/.test(t + ' ' + txt)) return SCENES.forest_wood();
    if (/mill|bridge|build|house|мельн|мост|строй|изб|амбар/.test(t + ' ' + txt)) return SCENES.mill_build();
    if (/wed|rite|feast|свад|пир|посидел|обряд/.test(t + ' ' + txt)) return SCENES.wedding_feast();
    if (/boat|sea|ship|pier|fleet|лодк|мор|пристан|замор|высадк/.test(t + ' ' + txt)) return SCENES.sea_voyage();
    if (/omen|sacred|shrine|kurgan|myth|faith|знамен|курган|прежн|святил|комет|вер/.test(t + ' ' + txt)) return SCENES.omen_ancient();
    if (/law|council|elect|veche|совет|вече|закон|сход|обыч/.test(t + ' ' + txt)) return SCENES.council_law();
    if (/trade|debt|court|deal|ryad|торг|долг|суд|ряд|спор|сделк/.test(t + ' ' + txt)) return SCENES.court_trade();
    return SCENES[seasonKey(w || S)]();
  }

  function sceneForChoice(x, w) {
    if (!x) return SCENES[seasonKey(w || S)]();
    const k = String(x.k || '');
    const txt = `${x.title || ''} ${(x.why || []).join(' ')}`.toLowerCase();
    if (k === 'season') return SCENES[seasonKey(w || S)]();
    if (k === 'war' || k === 'threat' || k === 'feud' || k === 'retainer') return SCENES.fire_raid();
    if (k === 'oath') return SCENES.council_law();
    if (k === 'brink') return x.what === 'sick' ? SCENES.plague() : /лёд/i.test(x.title) ? SCENES.blizzard() : SCENES.flood(); // 58-danger
    if (k === 'will' && x.what === 'bye' && x.how !== 'quit') return SCENES[{ sea: 'sea_voyage', wood: 'forest_wood', cast: 'council_law' }[x.how]](); // 58-farewell
    if (k === 'will') return SCENES[{ brawl: 'wedding_feast', wood: 'forest_wood', rise: 'council_law', cast: 'council_law', crown: 'council_law', law: 'council_law', march: 'fire_raid', faith: 'omen_ancient' }[x.what] || seasonKey(w || S)](); // 58-will
    if (k === 'wed') return SCENES.wedding_feast();
    if (k === 'faith') return SCENES.omen_ancient();
    if (k === 'court' || k === 'pledge' || k === 'ryadIn') return SCENES.court_trade();
    if (k === 'place' || k === 'hands' || k === 'boss') return SCENES.mill_build();
    if (k === 'hered' || k === 'exile' || k === 'band') return SCENES.council_law();
    if (/метел|мороз|вьюг|зим/.test(txt)) return SCENES.blizzard();
    if (/павод|разлив|запруд|вод/.test(txt)) return SCENES.flood();
    if (/лес|брёвн|бревн|охот|звер/.test(txt)) return SCENES.forest_wood();
    if (/мельн|строй|изб|постой/.test(txt)) return SCENES.mill_build();
    if (/голод|хлеб|зерн|засух/.test(txt)) return SCENES.famine();
    if (/мор|хвор|болезн/.test(txt)) return SCENES.plague();
    if (/лодк|море|берег|пристан/.test(txt)) return SCENES.sea_voyage();
    return SCENES[seasonKey(w || S)]();
  }

  function sceneForSeason(w) {
    return SCENES[seasonKey(w || S)]();
  }

  /* ----- Botanical corner filigree SVG (02-dialogue-mill.jpg & 06-dynasty-succession.jpg) ----- */
  const CORNER_SVG = `<svg viewBox="0 0 44 44" aria-hidden="true">
    <path d="M3,41 L3,9 C3,5 5,3 9,3 L41,3" fill="none" stroke="#9e7438" stroke-width="1.35" opacity="0.72"/>
    <path d="M7,36 C8,22 14,12 28,8 C22,14 14,22 11,31" fill="none" stroke="#8a6228" stroke-width="1.05" opacity="0.68" stroke-linecap="round"/>
    <path d="M13,17 C9,14 9,9 14,9 C16,12 16,15 13,17 Z M22,12 C21,8 25,6 28,9 C26,12 24,13 22,12 Z M11,26 C7,25 6,21 9,19 C12,21 12,24 11,26 Z" fill="#b48942" opacity="0.45" stroke="#8a6228" stroke-width="0.8"/>
    <circle cx="7" cy="7" r="2.2" fill="#b48234" opacity="0.75"/>
  </svg>`;

  function cornersHtml() {
    return `<span class="cm-crn tl" aria-hidden="true">${CORNER_SVG}</span>
      <span class="cm-crn tr" aria-hidden="true">${CORNER_SVG}</span>
      <span class="cm-crn bl" aria-hidden="true">${CORNER_SVG}</span>
      <span class="cm-crn br" aria-hidden="true">${CORNER_SVG}</span>`;
  }

  function laurelWreathSvg() {
    return `<svg class="cm-laurel" viewBox="0 0 180 112" aria-hidden="true">
      <g fill="none" stroke="#9e722b" stroke-width="2" stroke-linecap="round">
        <path d="M48,96 C22,78 20,38 48,14"/>
        <path d="M132,96 C158,78 160,38 132,14"/>
      </g>
      <g fill="#c99b49" stroke="#7d581d" stroke-width="0.9">
        <ellipse cx="32" cy="76" rx="8" ry="3.8" transform="rotate(-32 32 76)"/>
        <ellipse cx="26" cy="58" rx="8.5" ry="4" transform="rotate(-12 26 58)"/>
        <ellipse cx="28" cy="40" rx="8" ry="3.8" transform="rotate(14 28 40)"/>
        <ellipse cx="38" cy="24" rx="7.5" ry="3.5" transform="rotate(36 38 24)"/>
        <ellipse cx="44" cy="84" rx="7" ry="3.5" transform="rotate(-48 44 84)"/>
        <ellipse cx="148" cy="76" rx="8" ry="3.8" transform="rotate(32 148 76)"/>
        <ellipse cx="154" cy="58" rx="8.5" ry="4" transform="rotate(12 154 58)"/>
        <ellipse cx="152" cy="40" rx="8" ry="3.8" transform="rotate(-14 152 40)"/>
        <ellipse cx="142" cy="24" rx="7.5" ry="3.5" transform="rotate(-36 142 24)"/>
        <ellipse cx="136" cy="84" rx="7" ry="3.5" transform="rotate(48 136 84)"/>
      </g>
    </svg>`;
  }

  return {
    SCENES,
    sceneForEvent,
    sceneForChoice,
    sceneForSeason,
    cornersHtml,
    laurelWreathSvg
  };
})();
